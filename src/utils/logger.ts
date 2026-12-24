import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { env, type LogLevel } from './env';
import { LOGS_DIR } from './paths';
import { redact, redactSecrets } from './redact';

/** Source of a log entry. */
export type LogChannel = 'api' | 'network' | 'browser' | 'run';

/** One line of the run log. */
export interface LogEntry {
  time: string;
  level: LogLevel;
  channel: LogChannel;
  event: string;
  test?: string;
  project?: string;
  data?: unknown;
}

/** Where a logger's entries come from: the test title path and project, when there is one. */
export interface LogContext {
  test?: string;
  project?: string;
}

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

/** Path of this run's log file. */
export const RUN_LOG_FILE = join(LOGS_DIR, `run-${env.runId}.jsonl`);

let logDirReady = false;

/** Appends one entry to the run log, creating the directory on first use. */
function appendToRunLog(entry: LogEntry): void {
  if (!logDirReady) {
    mkdirSync(LOGS_DIR, { recursive: true });
    logDirReady = true;
  }
  appendFileSync(RUN_LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
}

/**
 * Structured logger, the only one in the project. Every entry is redacted (tokens, passwords,
 * account email, REDACT_VALUES), appended as one JSON line to `logs/run-<RUN_ID>.jsonl`, and kept in
 * memory so fixtures can attach a test's entries to its result. Entries below LOG_LEVEL are dropped.
 * This is the one utility with a side effect: it writes the run log file.
 */
export class Logger {
  private readonly entries: LogEntry[] = [];

  constructor(private readonly context: LogContext = {}) {}

  /** Logs request and response bodies and other detail. */
  debug(channel: LogChannel, event: string, data?: unknown): void {
    this.write('debug', channel, event, data);
  }

  /** Logs normal activity, such as a request and its status. */
  info(channel: LogChannel, event: string, data?: unknown): void {
    this.write('info', channel, event, data);
  }

  /** Logs 4xx responses and network anomalies. */
  warn(channel: LogChannel, event: string, data?: unknown): void {
    this.write('warn', channel, event, data);
  }

  /** Logs 5xx responses, failed requests and page errors. */
  error(channel: LogChannel, event: string, data?: unknown): void {
    this.write('error', channel, event, data);
  }

  /** Returns the entries logged so far on the given channels. */
  entriesFor(...channels: LogChannel[]): LogEntry[] {
    return this.entries.filter((entry) => channels.includes(entry.channel));
  }

  /** Returns the entries on the given channels as JSON lines, for a report attachment. */
  toJsonl(...channels: LogChannel[]): string {
    return this.entriesFor(...channels)
      .map((entry) => JSON.stringify(entry))
      .join('\n');
  }

  private write(level: LogLevel, channel: LogChannel, event: string, data?: unknown): void {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[env.logLevel]) return;
    const sensitive = env.sensitiveValues;
    const entry: LogEntry = {
      time: new Date().toISOString(),
      level,
      channel,
      event: redact(event, sensitive),
      ...this.context,
      ...(data === undefined ? {} : { data: redactSecrets(data, sensitive) }),
    };
    this.entries.push(entry);
    appendToRunLog(entry);
  }
}
