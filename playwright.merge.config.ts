import { defineConfig } from '@playwright/test';
import { REDACTION_REPORTER, reportReporters } from './src/reporters/reporters';

/** Config for `playwright merge-reports`: builds the published reports from the shards' blob reports. */
export default defineConfig({
  testDir: './tests',
  reporter: [REDACTION_REPORTER, ...reportReporters()],
});
