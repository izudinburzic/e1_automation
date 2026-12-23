import { config } from 'dotenv';

config({ quiet: true });

/** Email and password pair used to sign in. */
export interface Credentials {
  email: string;
  password: string;
}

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

process.env.RUN_ID ??= String(Date.now());

/**
 * Typed, validated access to environment variables. This is the only module that reads `process.env`.
 * Credentials are resolved lazily so tests that do not need them can run without them.
 */
export const env = {
  isCI: optional('CI') !== undefined,
  evidence: optional('EVIDENCE') !== undefined,
  publicReport: optional('PUBLIC_REPORT') !== undefined,
  baseURL: optional('BASE_URL') ?? 'https://qa-sandbox.ni.htec.rs',
  runId: required('RUN_ID'),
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
