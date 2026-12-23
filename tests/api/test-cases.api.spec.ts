import { test, expect } from '../../src/fixtures';
import { buildTestCase } from '../../src/data/factories/test-case.factory';
import { toTestCasePayload, type TestCaseRecord } from '../../src/api/test-cases.client';

test.describe('Test Cases API', () => {
  test('should create, list, and delete a test case', { tag: ['@smoke', '@critical', '@testcase'] }, async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
    const testCase = buildTestCase(faker, uniqueKey);
    testCaseCleanup.track(testCase.title);

    const created = await test.step('create the test case', async () => {
      const response = await testCasesClient.createRaw(toTestCasePayload(testCase));
      expect(response.status()).toBe(200);
      const records = (await response.json()) as TestCaseRecord[];
      const record = records.find((item) => item.title === testCase.title);
      expect(record, 'create response should include the new test case').toBeDefined();
      return record as TestCaseRecord;
    });

    await test.step('list returns it with every field', async () => {
      const listed = (await testCasesClient.list()).find((item) => item.id === created.id);
      expect(listed).toMatchObject({
        title: testCase.title,
        description: testCase.description,
        expected_result: testCase.expectedResult,
        automated: testCase.automated,
      });
      expect(listed?.test_steps.map((step) => step.value)).toEqual(testCase.steps);
    });

    await test.step('delete removes it', async () => {
      await testCasesClient.delete(created.id);
      const response = await testCasesClient.getRaw(created.id);
      expect(response.status()).toBe(404);
    });
  });

  test('should reject a test case without a title', { tag: ['@regression', '@testcase'] }, async ({ testCasesClient, faker, uniqueKey }) => {
    const payload = { ...toTestCasePayload(buildTestCase(faker, uniqueKey)), title: '' };

    const response = await testCasesClient.createRaw(payload);

    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ title: 'Title is required' });
    expect((await testCasesClient.list()).filter((item) => item.expected_result === payload.expected_result), 'nothing should be saved').toHaveLength(0);
  });
});
