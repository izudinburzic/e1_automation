import { test, expect } from '../../src/fixtures';
import { buildTestCase } from '../../src/data/factories/test-case.factory';

const NEW_TEST_CASE_URL = /\/new-testcase$/;

test.describe('New Test Case', () => {
  test.beforeEach(async ({ testCasesPage, newTestCasePage }) => {
    await testCasesPage.goto();
    await testCasesPage.openNewTestCase();
    await newTestCasePage.waitForLoaded();
  });

  test('should save a test case with required fields and show it in the list', { tag: ['@smoke', '@critical', '@testcase'] }, async ({ newTestCasePage, existingTestCase, testCaseCleanup, faker, uniqueKey }) => {
    const testCase = buildTestCase(faker, uniqueKey, { description: '' });
    testCaseCleanup.track(testCase.title);

    const list = await test.step('fill Title, Expected Result and one step, then submit', () => newTestCasePage.createTestCase(testCase));
    await list.waitForLoaded();

    await expect(list.testCaseCard(testCase.title), 'new test case should appear in the list').toBeVisible();
    await expect(list.testCaseCard(existingTestCase.title), 'previously created test case should still be listed').toBeVisible();
  });

  test('should show errors and save nothing when required fields are empty', { tag: ['@regression', '@testcase'] }, async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey, page }) => {
    const testCase = buildTestCase(faker, uniqueKey);
    testCaseCleanup.track(testCase.title);
    const { form } = newTestCasePage;

    await test.step('submit with all fields empty', async () => {
      await form.submit();
      await expect.soft(form.titleError).toBeVisible();
      await expect.soft(form.expectedResultError).toBeVisible();
      await expect.soft(form.testStepsError).toBeVisible();
    });

    await test.step('submit with only Title', async () => {
      await newTestCasePage.submitPartial({ title: testCase.title });
      await expect.soft(form.titleError).toBeHidden();
      await expect.soft(form.expectedResultError).toBeVisible();
      await expect.soft(form.testStepsError).toBeVisible();
    });

    await test.step('submit with only Expected Result', async () => {
      await newTestCasePage.submitPartial({ title: '', expectedResult: testCase.expectedResult });
      await expect.soft(form.titleError).toBeVisible();
      await expect.soft(form.expectedResultError).toBeHidden();
      await expect.soft(form.testStepsError).toBeVisible();
    });

    await test.step('submit with Title and Expected Result but an empty step', async () => {
      await newTestCasePage.submitPartial({ title: testCase.title, steps: [''] });
      await expect.soft(form.titleError).toBeHidden();
      await expect.soft(form.expectedResultError).toBeHidden();
      await expect.soft(form.testStepsError).toBeVisible();
    });

    await expect(page, 'form should stay open').toHaveURL(NEW_TEST_CASE_URL);

    const list = await newTestCasePage.goBack();
    await list.waitForLoaded();
    await expect(list.testCaseCard(testCase.title), 'no test case should be saved').toHaveCount(0);
  });
});
