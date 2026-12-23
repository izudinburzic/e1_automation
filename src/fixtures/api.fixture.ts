import { buildTestCase, type TestCase } from '../data/factories/test-case.factory';
import { AuthClient } from '../api/auth.client';
import { TestCasesClient } from '../api/test-cases.client';
import { dataTest } from './data.fixture';

/** Registers test case titles created through the UI so teardown can remove them. */
export interface TestCaseCleanup {
  track(title: string): void;
}

/** Fixtures that talk to the backend for setup and teardown. */
export interface ApiFixtures {
  authClient: AuthClient;
  anonymousTestCasesClient: TestCasesClient;
  testCasesClient: TestCasesClient;
  testCaseCleanup: TestCaseCleanup;
  existingTestCase: TestCase;
}

/**
 * API clients authenticated as the shared candidate, plus data fixtures that clean up after themselves.
 */
export const apiTest = dataTest.extend<ApiFixtures>({
  authClient: async ({ request }, use) => {
    await use(new AuthClient(request));
  },

  anonymousTestCasesClient: async ({ request }, use) => {
    await use(new TestCasesClient(request));
  },

  testCasesClient: async ({ request, authClient, testUser }, use) => {
    const token = await authClient.login(testUser);
    await use(new TestCasesClient(request, token));
  },

  testCaseCleanup: async ({ testCasesClient }, use, testInfo) => {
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

  existingTestCase: async ({ faker, uniqueKey, testCasesClient }, use, testInfo) => {
    const testCase = buildTestCase(faker, `${uniqueKey}-pre`);
    await testInfo.attach('existing-test-case', { body: JSON.stringify(testCase, null, 2), contentType: 'application/json' });
    const { id } = await testCasesClient.create(testCase);
    await use(testCase);
    await testCasesClient.delete(id);
  },
});
