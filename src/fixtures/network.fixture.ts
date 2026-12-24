import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BrowserContext, type Page, type Request, type Route } from '@playwright/test';
import { STATIC_CACHE_DIR } from '../utils/paths';
import { LOGIN_PATH } from '../api/auth.client';
import { env } from '../utils/env';
import { type Logger } from '../utils/logger';
import { findAnomalies, formatAnomalies, summarizeNetwork, type NetworkAnomaly, type NetworkEntry } from '../utils/network-analysis';
import { apiTest } from './api.fixture';

/**
 * Records every request a page makes (timing, status, size, failure), logs each response and
 * browser error, and analyses the recording for anomalies.
 */
export class NetworkMonitor {
  private readonly entries: NetworkEntry[] = [];
  private readonly pending = new Set<Promise<void>>();
  private readonly loadOf = new WeakMap<Request, number>();
  private readonly sentPaths: string[] = [];
  private pageLoad = 0;

  constructor(
    private readonly page: Page,
    private readonly logger: Logger,
  ) {}

  /** Starts listening to the page's requests, console errors and uncaught errors. */
  start(): void {
    this.page.on('framenavigated', (frame) => {
      if (frame === this.page.mainFrame()) this.pageLoad += 1;
    });
    this.page.on('request', (request) => {
      this.loadOf.set(request, this.pageLoad);
      this.sentPaths.push(new URL(request.url()).pathname);
    });
    this.page.on('requestfinished', (request) => {
      this.track(this.recordFinished(request));
    });
    this.page.on('requestfailed', (request) => {
      this.recordFailed(request);
    });
    this.page.on('console', (message) => {
      if (message.type() === 'error')
        this.logger.error('browser', 'console error', { text: message.text(), location: message.location().url });
    });
    this.page.on('pageerror', (error) => {
      this.logger.error('browser', 'uncaught page error', { message: error.message });
    });
  }

  /** Number of requests sent to the path so far, finished or not. */
  sentCount(path: string): number {
    return this.sentPaths.filter((sent) => sent === path).length;
  }

  /** Waits until every finished request has been recorded. */
  async settle(): Promise<void> {
    await Promise.all([...this.pending]);
  }

  /** Requests recorded so far, after waiting for pending ones. */
  async recorded(): Promise<NetworkEntry[]> {
    await this.settle();
    return [...this.entries];
  }

  /** Anomalies in the requests recorded so far, with the environment's thresholds. */
  async anomalies(): Promise<NetworkAnomaly[]> {
    return findAnomalies(await this.recorded(), { thresholds: env.perf });
  }

  private track(work: Promise<void>): void {
    this.pending.add(work);
    void work.finally(() => this.pending.delete(work));
  }

  private async recordFinished(request: Request): Promise<void> {
    const timing = request.timing();
    const response = await request.response().catch(() => null);
    const sizes = await request.sizes().catch(() => undefined);
    const entry: NetworkEntry = {
      method: request.method(),
      url: request.url(),
      resourceType: request.resourceType(),
      pageLoad: this.loadOf.get(request),
      status: response?.status(),
      durationMs: timing.responseEnd >= 0 ? Math.round(timing.responseEnd) : undefined,
      sizeBytes: sizes?.responseBodySize,
    };
    this.entries.push(entry);
    this.log(entry);
  }

  private recordFailed(request: Request): void {
    const timing = request.timing();
    const entry: NetworkEntry = {
      method: request.method(),
      url: request.url(),
      resourceType: request.resourceType(),
      pageLoad: this.loadOf.get(request),
      durationMs: timing.responseEnd >= 0 ? Math.round(timing.responseEnd) : undefined,
      failure: request.failure()?.errorText ?? 'unknown',
    };
    this.entries.push(entry);
    this.log(entry);
  }

  private log(entry: NetworkEntry): void {
    const path = new URL(entry.url).pathname;
    const event = `${entry.method} ${path} → ${entry.status ?? `failed (${entry.failure ?? 'unknown'})`}${entry.durationMs === undefined ? '' : ` (${entry.durationMs} ms)`}`;
    const data = { ...entry, url: path };
    if (entry.failure !== undefined && /ABORT/i.test(entry.failure)) this.logger.debug('network', event, data);
    else if (entry.failure !== undefined || (entry.status ?? 0) >= 500) this.logger.error('network', event, data);
    else if ((entry.status ?? 0) >= 400) this.logger.warn('network', event, data);
    else if (path.startsWith('/api/') || entry.resourceType === 'document') this.logger.info('network', event, data);
    else this.logger.debug('network', event, data);
  }
}

/** Network observation fixtures. */
export interface NetworkFixtures {
  /**
   * Option: abort the app's socket.io (real-time) requests. On by default: in Firefox its long polling
   * stalls page data for 10–26 s (DEF-12), and Login and Test Cases do not use real-time features.
   * Performance specs turn it off to measure the real behaviour.
   */
  blockRealtime: boolean;
  loginRequests: Request[];
  networkMonitor: NetworkMonitor;
}

/** URL pattern of the app's real-time channel. */
export const REALTIME_URL = '**/socket.io/**';

/** Worker-level options. */
export interface NetworkWorkerFixtures {
  /**
   * Option: serve scripts, styles, fonts and images from a cache shared by all workers after their first download,
   * like a returning user's browser cache. On by default: every test starts with an empty browser cache
   * and the app's uncompressed 2.2 MB bundle (DEF-14) would otherwise be downloaded on every page load.
   * Performance specs turn it off to measure a cold load.
   */
  cacheStaticAssets: boolean;
  staticAssetCache: StaticAssetCache;
}

/** A cached static response. */
interface CachedAsset {
  status: number;
  headers: Record<string, string>;
  body: Buffer;
}

/**
 * Static-asset cache shared by every worker of a run: kept in memory and on disk under
 * `.cache/static-assets`. `npm run clean` removes it before every run, and static assets do not change
 * during a run, so a cached file is never out of date.
 */
export class StaticAssetCache {
  private readonly memory = new Map<string, CachedAsset>();

  constructor(private readonly dir: string) {
    mkdirSync(dir, { recursive: true });
  }

  /** Returns the cached response for the URL, from memory or disk. */
  get(url: string): CachedAsset | undefined {
    const inMemory = this.memory.get(url);
    if (inMemory) return inMemory;
    const file = this.fileFor(url);
    if (!existsSync(`${file}.json`) || !existsSync(`${file}.bin`)) return undefined;
    const meta = JSON.parse(readFileSync(`${file}.json`, 'utf8')) as Omit<CachedAsset, 'body'>;
    const asset = { ...meta, body: readFileSync(`${file}.bin`) };
    this.memory.set(url, asset);
    return asset;
  }

  /** Stores a response; the files are written under temporary names and renamed, so readers never see half a file. */
  set(url: string, asset: CachedAsset): void {
    this.memory.set(url, asset);
    const file = this.fileFor(url);
    const suffix = `.${process.pid}.tmp`;
    writeFileSync(`${file}.bin${suffix}`, asset.body);
    writeFileSync(`${file}.json${suffix}`, JSON.stringify({ status: asset.status, headers: asset.headers }));
    renameSync(`${file}.bin${suffix}`, `${file}.bin`);
    renameSync(`${file}.json${suffix}`, `${file}.json`);
  }

  private fileFor(url: string): string {
    return join(this.dir, createHash('sha1').update(url).digest('hex'));
  }
}

const CACHEABLE_TYPES = new Set(['script', 'stylesheet', 'font', 'image']);

/**
 * Prepares a browser context for a functional test: blocks the real-time channel and serves static
 * assets from the shared cache, as the options say. When the cache cannot fetch an asset, the request
 * goes to the network as if there were no cache, so the page and the network monitor see the real outcome.
 */
export async function prepareContext(
  context: BrowserContext,
  options: { blockRealtime: boolean; cacheStaticAssets: boolean; cache: StaticAssetCache },
): Promise<void> {
  if (options.blockRealtime) await context.route(REALTIME_URL, (route) => route.abort('aborted'));
  if (!options.cacheStaticAssets) return;
  await context.route('**/*', async (route: Route) => {
    const request = route.request();
    if (request.method() !== 'GET' || !CACHEABLE_TYPES.has(request.resourceType())) return route.fallback();
    const cached = options.cache.get(request.url());
    try {
      if (cached) {
        await route.fulfill(cached);
        return;
      }
      const response = await route.fetch();
      const headers = Object.fromEntries(
        Object.entries(response.headers()).filter(([name]) => !['content-encoding', 'content-length'].includes(name)),
      );
      const entry = { status: response.status(), headers, body: await response.body() };
      if (response.ok()) options.cache.set(request.url(), entry);
      await route.fulfill(entry);
      return;
    } catch (cause) {
      if (/disposed|closed|Target page, context or browser/i.test(String(cause))) return undefined;
      return route.continue().catch(() => undefined);
    }
  });
}

const monitors = new WeakMap<Page, NetworkMonitor>();

/**
 * Blocks the real-time channel unless a spec turns `blockRealtime` off. Attaches a network monitor to every page a test uses. At the end of the test it attaches the
 * `network-log` (every response and browser error) and the `network-summary`, and adds each
 * anomaly as a `network-anomaly` annotation. Annotations never fail a test; performance specs
 * assert on `networkMonitor.anomalies()` themselves.
 */
export const networkTest = apiTest.extend<NetworkFixtures, NetworkWorkerFixtures>({
  blockRealtime: [true, { option: true }],
  cacheStaticAssets: [true, { option: true, scope: 'worker' }],
  staticAssetCache: [
    async ({}, use) => {
      await use(new StaticAssetCache(STATIC_CACHE_DIR));
    },
    { scope: 'worker' },
  ],

  context: async ({ context, blockRealtime, cacheStaticAssets, staticAssetCache }, use) => {
    await prepareContext(context, { blockRealtime, cacheStaticAssets, cache: staticAssetCache });
    await use(context);
  },

  page: async ({ page, logger }, use, testInfo) => {
    const monitor = new NetworkMonitor(page, logger);
    monitors.set(page, monitor);
    monitor.start();
    await use(page);
    const entries = await monitor.recorded();
    if (entries.length === 0) return;
    await testInfo.attach('network-log', { body: logger.toJsonl('network', 'browser'), contentType: 'text/plain' });
    await testInfo.attach('network-summary', { body: summarizeNetwork(entries), contentType: 'text/markdown' });
    const anomalies = findAnomalies(entries, { thresholds: env.perf });
    for (const anomaly of anomalies) {
      testInfo.annotations.push({ type: 'network-anomaly', description: formatAnomalies([anomaly]) });
      logger.warn('network', `anomaly: ${anomaly.type}`, anomaly);
    }
  },

  networkMonitor: async ({ page }, use) => {
    const monitor = monitors.get(page);
    if (!monitor) throw new Error('The network monitor is not attached to the page.');
    await use(monitor);
  },

  loginRequests: async ({ page }, use, testInfo) => {
    const requests: Request[] = [];
    const onRequest = (request: Request): void => {
      if (new URL(request.url()).pathname === LOGIN_PATH) requests.push(request);
    };
    page.on('request', onRequest);
    await use(requests);
    page.off('request', onRequest);
    if (requests.length > 0) {
      const summary = requests.map((request) => `${request.method()} ${request.url()}`).join('\n');
      await testInfo.attach('login-requests', { body: summary, contentType: 'text/plain' });
    }
  },
});
