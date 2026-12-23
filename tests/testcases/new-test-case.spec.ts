import { test, expect } from '../../src/fixtures';
import { buildTestCase, buildTestSteps } from '../../src/data/factories/test-case.factory';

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

  test('should save steps in order with Automated on and no Description', { tag: ['@regression', '@testcase'] }, async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey }) => {
    const testCase = buildTestCase(faker, uniqueKey, { description: '', steps: buildTestSteps(faker, 3), automated: true });
    testCaseCleanup.track(testCase.title);

    await expect(newTestCasePage.form.automated.input, 'Automated should be off by default').not.toBeChecked();

    const list = await test.step('fill the form with three steps and Automated on, then submit', () => newTestCasePage.createTestCase(testCase));
    await list.waitForLoaded();

    const saved = await test.step('open the saved test case', () => list.openTestCase(testCase.title));
    await saved.waitForLoaded();

    await expect(saved.form.titleInput).toHaveValue(testCase.title);
    await expect(saved.form.stepInputs).toHaveCount(testCase.steps.length);
    for (const [index, step] of testCase.steps.entries()) {
      await expect.soft(saved.form.stepInput(index), `step ${index + 1} should keep its position`).toHaveValue(step);
    }
    await expect.soft(saved.form.descriptionInput).toHaveValue('');
    await expect.soft(saved.form.automated.input).toBeChecked();
  });

  test('should show placeholders, ignore Enter on an invalid form, and save nothing on back', { tag: ['@regression', '@testcase'] }, async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey, page }) => {
    const testCase = buildTestCase(faker, uniqueKey);
    testCaseCleanup.track(testCase.title);
    const { form } = newTestCasePage;

    await test.step('placeholders are shown', async () => {
      await expect.soft(form.titleInput).toHaveAttribute('placeholder', 'Title');
      await expect.soft(form.descriptionInput).toHaveAttribute('placeholder', 'Description');
      await expect.soft(form.expectedResultInput).toHaveAttribute('placeholder', 'Expected Result');
      await expect.soft(form.stepInput(0)).toHaveAttribute('placeholder', 'Test step');
    });

    await test.step('Enter does not submit an incomplete form', async () => {
      await form.fill({ title: testCase.title });
      await newTestCasePage.pressEnterInTitle();
      await newTestCasePage.pressEnterInFirstStep();
      await expect(page).toHaveURL(NEW_TEST_CASE_URL);
    });

    const list = await test.step('fill all required fields and use the back arrow', async () => {
      await form.fill({ expectedResult: testCase.expectedResult, steps: testCase.steps });
      return newTestCasePage.goBack();
    });
    await list.waitForLoaded();
    await expect(list.testCaseCard(testCase.title), 'nothing should be saved').toHaveCount(0);
  });
});
