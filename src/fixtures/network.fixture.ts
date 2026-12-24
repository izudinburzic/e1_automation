import { type Page, type Request } from '@playwright/test';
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
    this.page.on('request', (request) => this.loadOf.set(request, this.pageLoad));
    this.page.on('requestfinished', (request) => this.track(this.recordFinished(request)));
    this.page.on('requestfailed', (request) => this.recordFailed(request));
    this.page.on('console', (message) => {
      if (message.type() === 'error') this.logger.error('browser', 'console error', { text: message.text(), location: message.location().url });
    });
    this.page.on('pageerror', (error) => this.logger.error('browser', 'uncaught page error', { message: error.message }));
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
    if (entry.failure !== undefined || (entry.status ?? 0) >= 500) this.logger.error('network', event, data);
    else if ((entry.status ?? 0) >= 400) this.logger.warn('network', event, data);
    else if (path.startsWith('/api/') || entry.resourceType === 'document') this.logger.info('network', event, data);
    else this.logger.debug('network', event, data);
  }
}

/** Network observation fixtures. */
export interface NetworkFixtures {
  loginRequests: Request[];
  networkMonitor: NetworkMonitor;
}

const monitors = new WeakMap<Page, NetworkMonitor>();

/**
 * Attaches a network monitor to every page a test uses. At the end of the test it attaches the
 * `network-log` (every response and browser error) and the `network-summary`, and adds each
 * anomaly as a `network-anomaly` annotation. Annotations never fail a test; performance specs
 * assert on `networkMonitor.anomalies()` themselves.
 */
export const networkTest = apiTest.extend<NetworkFixtures>({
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
