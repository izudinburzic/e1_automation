import { type APIRequestContext, type APIResponse } from '@playwright/test';
import { type Logger } from '../utils/logger';

/** HTTP methods the clients use. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** Options for one request. */
export interface RequestOptions {
  data?: unknown;
  headers?: Record<string, string>;
  /** Request timeout in ms. Defaults to the context's timeout. */
  timeout?: number;
}

/** Longest body text kept in a log entry, in characters. */
const MAX_LOGGED_BODY = 2048;

/** Returns the `Authorization` header value for a bearer token. */
export function bearer(token: string): string {
  return `Bearer ${token}`;
}

/** Parses JSON text, or returns the text cut to the log limit when it is not JSON. */
function loggableBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text.length > MAX_LOGGED_BODY ? `${text.slice(0, MAX_LOGGED_BODY)}… (${text.length} chars)` : text;
  }
}

/** Cuts a parsed body to the log limit, keeping it as JSON when it is small enough. */
function limitBody(body: unknown): unknown {
  if (body === undefined) return undefined;
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return text.length > MAX_LOGGED_BODY ? `${text.slice(0, MAX_LOGGED_BODY)}… (${text.length} chars)` : body;
}

/**
 * Base class of every API client. Sends requests through Playwright's `APIRequestContext` and logs
 * each one: method, path, status, duration, and the request and response bodies (redacted by the
 * logger, cut to 2 KB). 4xx responses are logged as warnings, 5xx and network errors as errors.
 */
export abstract class BaseClient {
  constructor(
    protected readonly request: APIRequestContext,
    protected readonly logger: Logger,
    private readonly authorization?: string,
  ) {}

  /** Sends a request and returns the raw response. Throws, with method and path, when no response arrives. */
  protected async send(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<APIResponse> {
    const headers = { ...(this.authorization === undefined ? {} : { Authorization: this.authorization }), ...options.headers };
    const start = performance.now();
    let response: APIResponse;
    try {
      response = await this.request.fetch(path, { method, headers, data: options.data, timeout: options.timeout });
    } catch (cause) {
      const durationMs = Math.round(performance.now() - start);
      this.logger.error('api', `${method} ${path} got no response`, {
        method,
        path,
        durationMs,
        requestBody: limitBody(options.data),
        error: String(cause),
      });
      throw new Error(`${method} ${path} got no response within ${durationMs} ms`, { cause });
    }
    const durationMs = Math.round(performance.now() - start);
    const status = response.status();
    const entry = {
      method,
      path,
      status,
      durationMs,
      requestBody: limitBody(options.data),
      responseBody: loggableBody(await response.text()),
    };
    const event = `${method} ${path} → ${status} (${durationMs} ms)`;
    if (status >= 500) this.logger.error('api', event, entry);
    else if (status >= 400) this.logger.warn('api', event, entry);
    else this.logger.info('api', event, entry);
    return response;
  }

  /** Throws with action, status and body when a setup or teardown call failed. */
  protected async ensureOk(response: APIResponse, action: string): Promise<void> {
    if (!response.ok()) {
      throw new Error(`${action} failed: ${response.status()} ${(await response.text()).slice(0, 500)}`);
    }
  }
}
