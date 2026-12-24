import { request } from '@playwright/test';
import { AuthClient } from './api/auth.client';
import { bearer } from './api/base.client';
import { staleSuiteRecords, sweepTestCases, STALE_AFTER_MS } from './api/cleanup';
import { TestCasesClient } from './api/test-cases.client';
import { env } from './utils/env';
import { Logger } from './utils/logger';

/**
 * Runs once before all tests. Removes suite records (`E2E-<run stamp>-…`) whose run started more
 * than 24 hours ago: leftovers of crashed or cancelled runs. Records without the prefix, and records
 * of recent runs that may still be in progress, are never touched. Skipped in read-only environments.
 */
export default async function globalSetup(): Promise<void> {
  const logger = new Logger({ test: 'global setup' });
  logger.info('run', `run ${env.runId} started`, {
    environment: env.name,
    baseURL: env.baseURL,
    runPrefix: env.runPrefix,
    readOnly: env.readOnly,
  });
  if (env.readOnly) return;
  const context = await request.newContext({ baseURL: env.baseURL });
  try {
    const { token } = await new AuthClient(context, logger).login(env.testUser);
    const client = new TestCasesClient(context, logger, bearer(token));
    const { removed, failures } = await sweepTestCases(client, staleSuiteRecords(new Date(), STALE_AFTER_MS));
    logger.info('run', `stale sweep removed ${removed.length} test case(s)`, { removed: removed.map((record) => record.title) });
    if (failures.length > 0) logger.warn('run', `stale sweep could not remove ${failures.length} test case(s)`, { failures });
  } finally {
    await context.dispose();
  }
}
