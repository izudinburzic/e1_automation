/** Storage state file written by `auth.setup.ts` for the shared candidate user. */
export const AUTH_FILE = 'playwright/.auth/user.json';

/** Directory of the run logs (git-ignored). */
export const LOGS_DIR = 'logs';

/** Generated output removed by `npm run clean` before every run. */
export const GENERATED_DIRS: readonly string[] = ['reports', 'test-results', 'blob-report', LOGS_DIR];
