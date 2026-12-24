import { type TestCaseRecord, type TestCasesClient } from './test-cases.client';

/** Prefix of every record the suite creates. */
export const SUITE_PREFIX = 'E2E-';

/** Records older than this, by their run stamp, are left over from crashed runs. */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** Outcome of a sweep. */
export interface SweepResult {
  removed: TestCaseRecord[];
  failures: string[];
}

/** Returns the run start time from a suite title (`E2E-<YYYYMMDDHHmm>-…`), or `undefined` for other titles. */
export function runStartOf(title: string): Date | undefined {
  const match = /^E2E-(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})-/.exec(title);
  if (!match) return undefined;
  const [, year, month, day, hour, minute] = match.map(Number) as [number, number, number, number, number, number];
  return new Date(Date.UTC(year, month - 1, day, hour, minute));
}

/** Matches records created by the run with this prefix. */
export function createdBy(prefix: string): (record: TestCaseRecord) => boolean {
  return (record) => record.title.startsWith(prefix);
}

/** Matches suite records whose run started more than `maxAgeMs` before `now`. Records without the suite prefix never match. */
export function staleSuiteRecords(now: Date, maxAgeMs = STALE_AFTER_MS): (record: TestCaseRecord) => boolean {
  return (record) => {
    const started = runStartOf(record.title);
    return started !== undefined && now.getTime() - started.getTime() > maxAgeMs;
  };
}

/**
 * Deletes every test case the filter matches and reports what was removed. Failed deletions are
 * collected, not thrown, so one failure does not stop the rest of the sweep. Used by global setup,
 * global teardown and TC-DATA-01.
 */
export async function sweepTestCases(client: TestCasesClient, matches: (record: TestCaseRecord) => boolean): Promise<SweepResult> {
  const result: SweepResult = { removed: [], failures: [] };
  for (const record of (await client.list()).filter(matches)) {
    try {
      await client.delete(record.id);
      result.removed.push(record);
    } catch (cause) {
      result.failures.push(`${record.id} "${record.title}": ${String(cause)}`);
    }
  }
  return result;
}
