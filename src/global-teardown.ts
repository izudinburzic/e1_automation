import { request } from '@playwright/test';
import { AuthClient } from './api/auth.client';
import { bearer } from './api/base.client';
import { createdBy, sweepTestCases } from './api/cleanup';
import { TestCasesClient } from './api/test-cases.client';
import { env } from './utils/env';
import { Logger } from './utils/logger';

/**
 * Runs once after all tests. Deletes any record this run created that fixture teardown missed, and
 * logs the count. Anything found means a fixture leaks data: on CI this fails the run.
 */
export default async function globalTeardown(): Promise<void> {
  const logger = new Logger({ test: 'global teardown' });
  if (env.readOnly) return;
  const context = await request.newContext({ baseURL: env.baseURL });
  try {
    const { token } = await new AuthClient(context, logger).login(env.testUser);
    const client = new TestCasesClient(context, logger, bearer(token));
    const { removed, failures } = await sweepTestCases(client, createdBy(env.runPrefix));
    const leftovers = removed.length + failures.length;
    const event = `run ${env.runId} left ${leftovers} test case(s) behind`;
    if (leftovers === 0) {
      logger.info('run', event);
      return;
    }
    logger.warn('run', event, { removed: removed.map((record) => record.title), failures });
    if (env.isCI) {
      throw new Error(
        `${event} (removed ${removed.length}, could not remove ${failures.length}); a fixture is not cleaning up. See logs/run-${env.runId}.jsonl.`,
      );
    }
  } finally {
    await context.dispose();
  }
}
