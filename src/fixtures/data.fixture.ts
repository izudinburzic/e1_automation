import { test as base } from '@playwright/test';
import { Faker, en } from '@faker-js/faker';
import { env, type Credentials } from '../utils/env';
import { hashString } from '../utils/hash';
import { Logger } from '../utils/logger';

/** Fixtures that provide seeded, reproducible test data and the per-test logger. */
export interface DataFixtures {
  faker: Faker;
  uniqueKey: string;
  testUser: Credentials;
  logger: Logger;
}

/**
 * Seeded faker (per test, overridable with TEST_SEED), a unique key per run, project and worker
 * (`E2E-<run stamp>-<run id>-<project>-w<worker>`), the shared candidate credentials, and the logger
 * whose API entries are attached to the test as `api-log`.
 */
export const dataTest = base.extend<DataFixtures>({
  faker: async ({}, use, testInfo) => {
    const seed = env.testSeed ?? hashString(testInfo.titlePath.join(' > '));
    const faker = new Faker({ locale: [en] });
    faker.seed(seed);
    await testInfo.attach('faker-seed', { body: String(seed), contentType: 'text/plain' });
    await use(faker);
  },

  uniqueKey: async ({}, use, testInfo) => {
    await use(`${env.runPrefix}-${testInfo.project.name}-w${testInfo.workerIndex}`);
  },

  testUser: async ({}, use) => {
    await use(env.testUser);
  },

  logger: async ({}, use, testInfo) => {
    const logger = new Logger({ test: testInfo.titlePath.join(' > '), project: testInfo.project.name });
    await use(logger);
    const apiLog = logger.toJsonl('api');
    if (apiLog.length > 0) {
      await testInfo.attach('api-log', { body: apiLog, contentType: 'text/plain' });
    }
  },
});
