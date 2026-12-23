import { test as base } from '@playwright/test';
import { Faker, en } from '@faker-js/faker';
import { env, type Credentials } from '../utils/env';
import { hashString } from '../utils/hash';

/** Fixtures that provide seeded, reproducible test data. */
export interface DataFixtures {
  faker: Faker;
  uniqueKey: string;
  testUser: Credentials;
  lockoutUser: Credentials | undefined;
  lockoutThreshold: number;
}

/**
 * Seeded faker (per test, overridable with TEST_SEED), a per-run/worker unique key, and candidate
 * credentials from the environment (shared user, plus the optional dedicated lockout user).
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
    await use(`${env.runId}-w${testInfo.workerIndex}`);
  },

  testUser: async ({}, use) => {
    await use(env.testUser);
  },

  lockoutUser: async ({}, use) => {
    await use(env.lockoutUser);
  },

  lockoutThreshold: async ({}, use) => {
    await use(env.lockoutThreshold);
  },
});
