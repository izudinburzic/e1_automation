import { type ReporterDescription } from '@playwright/test';
import { env } from '../utils/env';

/** Redaction reporter; it must come first so every later reporter receives redacted results. */
export const REDACTION_REPORTER: ReporterDescription = ['./src/reporters/redaction.reporter.ts'];

/** The published reports: HTML, JUnit and Allure. Used by a normal run and when merging shards. */
export function reportReporters(): ReporterDescription[] {
  return [
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    [
      'allure-playwright',
      {
        resultsDir: 'reports/allure-results',
        detail: !env.publicReport,
        environmentInfo: { environment: env.name, baseURL: env.baseURL, runId: env.runId },
      },
    ],
  ];
}

/**
 * Reporters of a run. A shard of a sharded CI run (BLOB_REPORT) writes only a blob report, which a
 * final job merges with `playwright.merge.config.ts`; every other run writes the reports directly.
 */
export function runReporters(): ReporterDescription[] {
  const consoleReporter: ReporterDescription = [env.isCI ? 'github' : 'list'];
  if (env.blobReport) return [REDACTION_REPORTER, ['blob', { outputDir: 'blob-report' }], consoleReporter];
  return [REDACTION_REPORTER, consoleReporter, ...reportReporters()];
}
