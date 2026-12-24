import { type PerfThresholds } from './env';

/** One request a page made, as recorded by the network monitor. */
export interface NetworkEntry {
  method: string;
  url: string;
  resourceType: string;
  /** HTTP status, or `undefined` when the request failed before a response. */
  status?: number;
  /** Time from request start to the end of the response, in ms; `undefined` when unknown. */
  durationMs?: number;
  /** Response body size in bytes; `undefined` when unknown. */
  sizeBytes?: number;
  /** Browser error text for a failed request. */
  failure?: string;
  /** Which page load (main-frame navigation, including SPA route changes) the request belongs to. */
  pageLoad?: number;
}

/** Kind of network problem. */
export type AnomalyType = 'error-status' | 'failed' | 'slow' | 'duplicate' | 'large';

/** A network problem found in a page load. */
export interface NetworkAnomaly {
  type: AnomalyType;
  request: string;
  detail: string;
}

/** Rules that decide what counts as an anomaly. */
export interface AnalysisOptions {
  thresholds: Pick<PerfThresholds, 'slowRequestMs' | 'largeResponseBytes'>;
  /** Only requests whose path matches are checked for duplicates. Default: `/api/`. */
  duplicateScope?: RegExp;
  /** Requests that are long by design (long polling), excluded from the slow check. */
  longPolling?: RegExp;
  /** Failure texts of requests the browser cancelled on purpose (navigation, aborts). */
  cancelled?: RegExp;
}

const DEFAULT_DUPLICATE_SCOPE = /^\/api\//;
const DEFAULT_LONG_POLLING = /^\/socket\.io\//;
const DEFAULT_CANCELLED = /ERR_ABORTED|NS_BINDING_ABORTED|NS_ERROR_ABORT|cancelled|aborted/i;

/** Returns `METHOD /path?query` for an entry, without the origin. */
export function requestKey(entry: Pick<NetworkEntry, 'method' | 'url'>): string {
  const url = new URL(entry.url);
  return `${entry.method} ${url.pathname}${url.search}`;
}

/** Returns `METHOD /path` for an entry, without the origin or query. */
function endpointKey(entry: Pick<NetworkEntry, 'method' | 'url'>): string {
  return `${entry.method} ${new URL(entry.url).pathname}`;
}

/**
 * Finds anomalies in recorded requests: 4xx/5xx responses, failed requests (except deliberate
 * cancellations), requests slower than `slowRequestMs` (except long polling), the same API request
 * sent more than once in one page load, and responses larger than `largeResponseBytes`.
 */
export function findAnomalies(entries: readonly NetworkEntry[], options: AnalysisOptions): NetworkAnomaly[] {
  const duplicateScope = options.duplicateScope ?? DEFAULT_DUPLICATE_SCOPE;
  const longPolling = options.longPolling ?? DEFAULT_LONG_POLLING;
  const cancelled = options.cancelled ?? DEFAULT_CANCELLED;
  const anomalies: NetworkAnomaly[] = [];
  const counts = new Map<string, number>();

  for (const entry of entries) {
    const key = requestKey(entry);
    const path = new URL(entry.url).pathname;
    if (entry.status !== undefined && entry.status >= 400) {
      anomalies.push({ type: 'error-status', request: key, detail: `status ${entry.status}` });
    }
    if (entry.failure !== undefined && !cancelled.test(entry.failure)) {
      anomalies.push({ type: 'failed', request: key, detail: entry.failure });
    }
    if (entry.durationMs !== undefined && entry.durationMs > options.thresholds.slowRequestMs && !longPolling.test(path)) {
      anomalies.push({ type: 'slow', request: key, detail: `${Math.round(entry.durationMs)} ms > ${options.thresholds.slowRequestMs} ms` });
    }
    if (entry.sizeBytes !== undefined && entry.sizeBytes > options.thresholds.largeResponseBytes) {
      anomalies.push({ type: 'large', request: key, detail: `${entry.sizeBytes} bytes > ${options.thresholds.largeResponseBytes} bytes` });
    }
    if (duplicateScope.test(path)) {
      const loadKey = `${entry.pageLoad ?? 0}|${key}`;
      counts.set(loadKey, (counts.get(loadKey) ?? 0) + 1);
    }
  }

  for (const [loadKey, count] of counts) {
    const [load, key = loadKey] = loadKey.split(/\|(.*)/s);
    if (count > 1) anomalies.push({ type: 'duplicate', request: key, detail: `sent ${count} times in page load ${load ?? '0'}` });
  }
  return anomalies;
}

/** Formats a per-endpoint summary (count, statuses, max duration, total size) as a Markdown table. */
export function summarizeNetwork(entries: readonly NetworkEntry[]): string {
  const rows = new Map<string, { count: number; statuses: Set<string>; maxMs: number; bytes: number }>();
  for (const entry of entries) {
    const key = endpointKey(entry);
    const row = rows.get(key) ?? { count: 0, statuses: new Set<string>(), maxMs: 0, bytes: 0 };
    row.count += 1;
    row.statuses.add(entry.status !== undefined ? String(entry.status) : `failed (${entry.failure ?? 'unknown'})`);
    row.maxMs = Math.max(row.maxMs, entry.durationMs ?? 0);
    row.bytes += entry.sizeBytes ?? 0;
    rows.set(key, row);
  }
  const lines = ['| Request | Count | Status | Max duration | Total size |', '|---|---|---|---|---|'];
  for (const [key, row] of [...rows].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`| ${key} | ${row.count} | ${[...row.statuses].join(', ')} | ${Math.round(row.maxMs)} ms | ${row.bytes} B |`);
  }
  return lines.join('\n');
}

/** Formats anomalies as one line each, for annotations and attachments. */
export function formatAnomalies(anomalies: readonly NetworkAnomaly[]): string {
  return anomalies.map((anomaly) => `${anomaly.type}: ${anomaly.request} (${anomaly.detail})`).join('\n');
}
