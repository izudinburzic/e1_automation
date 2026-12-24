/** Storage state file written by `auth.setup.ts` for the shared candidate user. */
export const AUTH_FILE = 'playwright/.auth/user.json';

/** Directory of the run logs (git-ignored). */
export const LOGS_DIR = 'logs';

/** Static assets (scripts, styles, fonts, images) downloaded once per run and shared by all workers. */
export const STATIC_CACHE_DIR = '.cache/static-assets';

/** Generated output removed by `npm run clean` before every run. */
export const GENERATED_DIRS: readonly string[] = ['reports', 'test-results', 'blob-report', 'all-blob-reports', LOGS_DIR, '.cache'];
