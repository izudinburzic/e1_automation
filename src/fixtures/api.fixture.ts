import { buildTestCase, type TestCase } from '../data/factories/test-case.factory';
import { AuthClient } from '../api/auth.client';
import { bearer } from '../api/base.client';
import { TestCasesClient, type TestCaseRecord } from '../api/test-cases.client';
import { env } from '../utils/env';
import { Logger } from '../utils/logger';
import { type SessionTokens } from '../utils/storage-state';
import { dataTest } from './data.fixture';

/** Registers test case titles created through the UI so teardown can remove them. */
export interface TestCaseCleanup {
  track(title: string): void;
}

/** Creates test cases through the API; everything it creates is deleted in teardown. */
export type SeedTestCases = (testCases: TestCase[]) => Promise<TestCaseRecord[]>;

/** Test-scoped API fixtures. */
export interface ApiFixtures {
  authClient: AuthClient;
  anonymousTestCasesClient: TestCasesClient;
  testCasesClient: TestCasesClient;
  testCasesClientWith: (authorization?: string) => TestCasesClient;
  freshTokens: SessionTokens;
  testCaseCleanup: TestCaseCleanup;
  seedTestCases: SeedTestCases;
  existingTestCase: TestCase;
}

/** Worker-scoped API fixtures. */
export interface ApiWorkerFixtures {
  authTokens: SessionTokens;
}

const READ_ONLY_REASON = 'read-only environment';

/**
 * API clients that log every call, a bearer token from one API login per worker, and data fixtures
 * that clean up after themselves. Fixtures that create data skip the test in a read-only environment.
 */
export const apiTest = dataTest.extend<ApiFixtures, ApiWorkerFixtures>({
  authTokens: [
    async ({ playwright }, use, workerInfo) => {
      const request = await playwright.request.newContext({ baseURL: env.baseURL });
      const logger = new Logger({ test: `worker ${workerInfo.workerIndex} login`, project: workerInfo.project.name });
      const tokens = await new AuthClient(request, logger).login(env.testUser);
      await use(tokens);
      await request.dispose();
    },
    { scope: 'worker' },
  ],

  authClient: async ({ request, logger }, use) => {
    await use(new AuthClient(request, logger));
  },

  anonymousTestCasesClient: async ({ request, logger }, use) => {
    await use(new TestCasesClient(request, logger));
  },

  testCasesClient: async ({ request, logger, authTokens }, use) => {
    await use(new TestCasesClient(request, logger, bearer(authTokens.token)));
  },

  testCasesClientWith: async ({ request, logger }, use) => {
    await use((authorization) => new TestCasesClient(request, logger, authorization));
  },

  freshTokens: async ({ authClient, testUser }, use) => {
    await use(await authClient.login(testUser));
  },

  testCaseCleanup: async ({ testCasesClient }, use, testInfo) => {
    testInfo.skip(env.readOnly, READ_ONLY_REASON);
    const titles = new Set<string>();
    await use({ track: (title) => void titles.add(title) });
    const failures: string[] = [];
    for (const title of titles) {
      try {
        await testCasesClient.deleteByTitle(title);
      } catch (cause) {
        failures.push(`${title}: ${String(cause)}`);
      }
    }
    if (failures.length > 0) {
      await testInfo.attach('cleanup-failures', { body: failures.join('\n'), contentType: 'text/plain' });
      throw new Error(`Failed to clean up ${failures.length} test case(s); see the cleanup-failures attachment.`);
    }
  },

  seedTestCases: async ({ testCasesClient }, use, testInfo) => {
    testInfo.skip(env.readOnly, READ_ONLY_REASON);
    const created: TestCaseRecord[] = [];
    await use(async (testCases) => {
      const records: TestCaseRecord[] = [];
      for (const testCase of testCases) {
        const record = await testCasesClient.create(testCase);
        created.push(record);
        records.push(record);
      }
      await testInfo.attach('seeded-test-cases', { body: JSON.stringify(testCases, null, 2), contentType: 'application/json' });
      return records;
    });
    for (const record of created) {
      const response = await testCasesClient.deleteRaw(record.id);
      if (!response.ok() && response.status() !== 404) {
        throw new Error(`Failed to delete seeded test case ${record.id}: ${response.status()} ${await response.text()}`);
      }
    }
  },

  existingTestCase: async ({ faker, uniqueKey, seedTestCases }, use) => {
    const testCase = buildTestCase(faker, `${uniqueKey}-pre`);
    await seedTestCases([testCase]);
    await use(testCase);
  },
});
