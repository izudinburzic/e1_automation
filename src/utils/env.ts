import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { config, parse } from 'dotenv';

/** Email and password pair used to sign in. */
export interface Credentials {
  email: string;
  password: string;
}

/** Performance thresholds of an environment. */
export interface PerfThresholds {
  /** Sequential samples taken by API performance tests. */
  samples: number;
  /** Maximum allowed 95th percentile of an API call, in ms. */
  apiP95Ms: number;
  /** A browser request slower than this is a network anomaly, in ms. */
  slowRequestMs: number;
  /** A response larger than this is a network anomaly, in bytes. */
  largeResponseBytes: number;
  /** How long performance specs wait for a page's data, in ms, so a stall is measured rather than timed out. */
  dataWaitMs: number;
}

/** Settings of one environment, from `config/environments/<name>.json`. */
export interface EnvironmentConfig {
  name: string;
  baseURL: string;
  /** When true, tests that create data are skipped. */
  readOnly: boolean;
  perf: PerfThresholds;
}

/** Minimum log level written to the run log. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVELS: readonly LogLevel[] = ['debug', 'info', 'warn', 'error'];

/** Returns the trimmed variable value, or `undefined` when it is unset or blank. */
function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Returns the variable value or throws a descriptive error when it is missing. */
function required(name: string): string {
  const value = optional(name);
  if (value === undefined) {
    throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env and set it.`);
  }
  return value;
}

/** Parses an optional non-negative integer variable. */
function optionalInt(name: string): number | undefined {
  const raw = optional(name);
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Environment variable ${name} must be a non-negative integer, got "${raw}".`);
  }
  return parsed;
}

/** Parses LOG_LEVEL, defaulting to `info`. */
function logLevel(): LogLevel {
  const raw = optional('LOG_LEVEL') ?? 'info';
  const level = LOG_LEVELS.find((candidate) => candidate === raw);
  if (!level) throw new Error(`LOG_LEVEL must be one of ${LOG_LEVELS.join(', ')}, got "${raw}".`);
  return level;
}

/** Returns true when the value is a positive number. */
function isPositive(value: unknown): value is number {
  return typeof value === 'number' && value > 0;
}

/** Reads and validates `config/environments/<name>.json`. */
function loadEnvironmentConfig(name: string): EnvironmentConfig {
  const file = join(__dirname, '..', '..', 'config', 'environments', `${name}.json`);
  if (!existsSync(file)) {
    throw new Error(`Unknown TEST_ENV "${name}": ${file} does not exist.`);
  }
  const parsed = JSON.parse(readFileSync(file, 'utf8')) as Partial<EnvironmentConfig>;
  const perf = parsed.perf;
  const valid =
    typeof parsed.baseURL === 'string' &&
    typeof parsed.readOnly === 'boolean' &&
    perf !== undefined &&
    [perf.samples, perf.apiP95Ms, perf.slowRequestMs, perf.largeResponseBytes, perf.dataWaitMs].every(isPositive);
  if (!valid) {
    throw new Error(
      `${file} must define baseURL, readOnly and positive perf.samples, apiP95Ms, slowRequestMs, largeResponseBytes, dataWaitMs.`,
    );
  }
  return { name, baseURL: parsed.baseURL as string, readOnly: parsed.readOnly as boolean, perf: perf };
}

/** Formats a time as `YYYYMMDDHHmm` (UTC), the run stamp used in test data prefixes. */
function runStamp(epochMs: number): string {
  return new Date(epochMs).toISOString().replace(/\D/g, '').slice(0, 12);
}

/** TEST_ENV from the process, else from .env, else `dev`. */
function selectedEnvironment(): string {
  const fromFile = existsSync('.env') ? parse(readFileSync('.env', 'utf8')).TEST_ENV?.trim() : undefined;
  return optional('TEST_ENV') ?? (fromFile ? fromFile : 'dev');
}

const testEnv = selectedEnvironment();
config({ path: [`.env.${testEnv}`, '.env'], quiet: true });

process.env.RUN_STARTED_AT ??= String(Date.now());
process.env.RUN_ID ??= process.env.RUN_STARTED_AT;

const environment = loadEnvironmentConfig(testEnv);
const runStartedAt = Number(required('RUN_STARTED_AT'));
const runId = required('RUN_ID');

/**
 * Typed, validated access to environment variables and the selected environment's config. This is
 * the only module that reads `process.env`. It loads `.env.<TEST_ENV>` first, then `.env`.
 * RUN_ID and RUN_STARTED_AT are set once by the main process, so every worker shares them.
 * Credentials are resolved lazily so tests that do not need them can run without them.
 */
export const env = {
  isCI: optional('CI') !== undefined,
  evidence: optional('EVIDENCE') !== undefined,
  publicReport: optional('PUBLIC_REPORT') !== undefined,
  /** Set by CI shards: write a blob report for merging instead of the final reports. */
  blobReport: optional('BLOB_REPORT') !== undefined,
  name: environment.name,
  baseURL: optional('BASE_URL') ?? environment.baseURL,
  readOnly: environment.readOnly,
  perf: environment.perf,
  logLevel: logLevel(),
  runId,
  /** Prefix of every record this run creates: `E2E-<YYYYMMDDHHmm>-<RUN_ID>`. */
  runPrefix: `E2E-${runStamp(runStartedAt)}-${runId}`,
  testSeed: optionalInt('TEST_SEED'),

  /** Shared candidate account; throws when not configured. */
  get testUser(): Credentials {
    return { email: required('TEST_USER_EMAIL'), password: required('TEST_USER_PASSWORD') };
  },

  /**
   * Values that must never appear in a published report: the account email and password, plus any
   * extra comma-separated values in REDACT_VALUES (for example the account holder's name).
   */
  get sensitiveValues(): string[] {
    const names = ['TEST_USER_EMAIL', 'TEST_USER_PASSWORD'];
    const extra = (optional('REDACT_VALUES') ?? '').split(',').map((value) => value.trim());
    return [...names.map(optional), ...extra].filter((value): value is string => value !== undefined && value.length > 0);
  },
};
