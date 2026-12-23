import { test, expect } from '../../src/fixtures';
import { buildTestCase, buildTestSteps } from '../../src/data/factories/test-case.factory';
import { toTestCasePayload, type TestCasePayload, type TestCaseRecord } from '../../src/api/test-cases.client';

interface RequiredFieldCase {
  field: string;
  override: Partial<TestCasePayload>;
  error: Record<string, string>;
}

const REQUIRED_FIELD_CASES: RequiredFieldCase[] = [
  { field: 'title', override: { title: '' }, error: { title: 'Title is required' } },
  { field: 'expected_result', override: { expected_result: '' }, error: { expected_result: 'Expected result is required' } },
  { field: 'test_steps', override: { test_steps: [] }, error: { test_steps: 'There must be at least one test step' } },
];

test.describe('Test Cases API', () => {
  test('should create, list, and delete a test case', { tag: ['@smoke', '@critical', '@testcase'] }, async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
    const testCase = buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 3), automated: true });
    testCaseCleanup.track(testCase.title);

    const created = await test.step('create the test case', async () => {
      const response = await testCasesClient.createRaw(toTestCasePayload(testCase));
      expect(response.status()).toBe(200);
      const records = (await response.json()) as TestCaseRecord[];
      const record = records.find((item) => item.title === testCase.title);
      expect(record, 'create response should include the new test case').toBeDefined();
      return record as TestCaseRecord;
    });

    await test.step('list returns it with every field and step order preserved', async () => {
      const listed = (await testCasesClient.list()).find((item) => item.id === created.id);
      expect(listed).toMatchObject({
        title: testCase.title,
        description: testCase.description,
        expected_result: testCase.expectedResult,
        automated: true,
      });
      expect(listed?.test_steps.map((step) => step.value)).toEqual(testCase.steps);
    });

    await test.step('delete removes it', async () => {
      await testCasesClient.delete(created.id);
      const response = await testCasesClient.getRaw(created.id);
      expect(response.status()).toBe(404);
    });
  });

  for (const { field, override, error } of REQUIRED_FIELD_CASES) {
    test(`should reject a test case without ${field}`, { tag: ['@regression', '@testcase'] }, async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
      const payload = { ...toTestCasePayload(buildTestCase(faker, uniqueKey)), ...override };
      if (payload.title !== '') testCaseCleanup.track(payload.title);

      const response = await testCasesClient.createRaw(payload);

      expect(response.status()).toBe(400);
      expect(await response.json()).toEqual(error);
      expect((await testCasesClient.list()).map((item) => item.title), 'nothing should be saved').not.toContain(payload.title);
    });
  }

  test('should reject list and create requests without a token', { tag: ['@regression', '@testcase'] }, async ({ anonymousTestCasesClient, faker, uniqueKey }) => {
    const listResponse = await anonymousTestCasesClient.listRaw();
    expect(listResponse.status()).toBe(401);

    const createResponse = await anonymousTestCasesClient.createRaw(toTestCasePayload(buildTestCase(faker, uniqueKey)));
    expect(createResponse.status()).toBe(401);
  });
});
