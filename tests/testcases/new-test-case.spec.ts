import { test, expect } from '../../src/fixtures';
import { buildTestCase, buildTestSteps, textOfLength } from '../../src/data/factories/test-case.factory';
import injection from '../../src/data/static/injection-payloads.json';
import limits from '../../src/data/static/test-case-limits.json';
import { toTestCase } from '../../src/api/test-cases.client';

const NEW_TEST_CASE_URL = /\/new-testcase$/;

test.describe('New Test Case', () => {
  test.beforeEach(async ({ testCasesPage, newTestCasePage }) => {
    await testCasesPage.goto();
    await testCasesPage.openNewTestCase();
    await newTestCasePage.waitForLoaded();
  });

  test(
    'should save a test case with required fields and show it in the list',
    { tag: ['@smoke', '@critical', '@testcase'] },
    async ({ newTestCasePage, existingTestCase, testCaseCleanup, faker, uniqueKey }) => {
      const testCase = buildTestCase(faker, uniqueKey, { description: '' });
      testCaseCleanup.track(testCase.title);

      const list = await test.step('fill Title, Expected Result and one step, then submit', () => newTestCasePage.createTestCase(testCase));

      await list.waitForLoaded();

      await expect(list.testCaseCard(testCase.title), 'new test case should appear in the list').toBeVisible();
      await expect(list.testCaseCard(existingTestCase.title), 'previously created test case should still be listed').toBeVisible();
    },
  );

  test(
    'should show errors and save nothing when required fields are empty',
    { tag: ['@regression', '@testcase'] },
    async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey, page }) => {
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
    },
  );

  test(
    'should save steps in order with Automated on and no Description',
    { tag: ['@regression', '@testcase'] },
    async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey }) => {
      const testCase = buildTestCase(faker, uniqueKey, { description: '', steps: buildTestSteps(faker, 3), automated: true });
      testCaseCleanup.track(testCase.title);

      await expect(newTestCasePage.form.automated.input, 'Automated should be off by default').not.toBeChecked();

      const list = await test.step('fill the form with three steps and Automated on, then submit', () =>
        newTestCasePage.createTestCase(testCase));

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
    },
  );

  test(
    'should show placeholders, ignore Enter on an invalid form, and save nothing on back',
    { tag: ['@regression', '@testcase'] },
    async ({ newTestCasePage, testCaseCleanup, faker, uniqueKey, page }) => {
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
    },
  );

  test.describe('Length limits and blank values', () => {
    test(
      'should show a limit message for every over-length field and save nothing',
      { tag: ['@regression', '@testcase'] },
      async ({ newTestCasePage, testCaseCleanup, testCasesClient, faker, uniqueKey, page }) => {
        const base = buildTestCase(faker, uniqueKey);
        const tooLong = {
          title: textOfLength(`${base.title} `, limits.title + 1),
          description: textOfLength('', limits.description + 1, 'd'),
          expectedResult: textOfLength('', limits.expectedResult + 1, 'e'),
          steps: [textOfLength('', limits.step + 1, 's')],
        };
        testCaseCleanup.track(tooLong.title);
        const { form } = newTestCasePage;

        await newTestCasePage.submitPartial(tooLong);

        await expect.soft(form.titleError).toHaveText(`Title can not have more than ${limits.title} character (${limits.title + 1})`);
        await expect
          .soft(form.descriptionError)
          .toHaveText(`Description can not have more than ${limits.description} character (${limits.description + 1})`);
        await expect
          .soft(form.expectedResultError)
          .toHaveText(`Expected result can not have more than ${limits.expectedResult} characters (${limits.expectedResult + 1})`);
        await expect
          .soft(form.testStepsField)
          .toContainText(`Test step can not have more than ${limits.step} characters (${limits.step + 1})`);
        await expect(page, 'form should stay open').toHaveURL(NEW_TEST_CASE_URL);
        expect(
          (await testCasesClient.list()).map((record) => record.title),
          'nothing should be saved',
        ).not.toContain(tooLong.title);
      },
    );

    test(
      'should treat whitespace-only required fields as empty',
      { tag: ['@regression', '@testcase'] },
      async ({ newTestCasePage, page }) => {
        const { form } = newTestCasePage;

        await newTestCasePage.submitPartial({ title: '   ', expectedResult: '   ', steps: ['   '] });

        await expect.soft(form.titleError).toHaveText('Title is required');
        await expect.soft(form.expectedResultError).toHaveText('Expected result is required');
        await expect.soft(form.testStepsError).toHaveText('There must be at least one test step');
        await expect(page, 'form should stay open').toHaveURL(NEW_TEST_CASE_URL);
      },
    );
  });

  test(
    'should save HTML and script input as plain text',
    { tag: ['@regression', '@testcase'] },
    async ({ newTestCasePage, testCaseCleanup, testCasesClient, dialogs, injectedMarkup, faker, uniqueKey }) => {
      const base = buildTestCase(faker, uniqueKey);
      const testCase = {
        ...base,
        title: `${base.title} ${injection.testCase.titleSuffix}`,
        description: injection.testCase.description,
        steps: [injection.testCase.step],
      };
      testCaseCleanup.track(testCase.title);

      const list = await test.step('create the test case through the UI', () => newTestCasePage.createTestCase(testCase));

      await list.waitForLoaded();

      await test.step('the list shows the values as text', async () => {
        await expect(list.testCaseCard(testCase.title)).toBeVisible();
        await expect(list.testCaseCard(testCase.title)).toContainText(injection.testCase.description);
        await expect(injectedMarkup.elements, 'no element should be created from the payload').toHaveCount(0);
      });

      await test.step('the backend stores the values exactly as typed', async () => {
        const record = (await testCasesClient.list()).find((item) => item.title === testCase.title);
        expect(record && toTestCase(record)).toEqual(testCase);
      });

      await test.step('the edit form shows the values as text', async () => {
        const saved = await list.openTestCase(testCase.title);
        await saved.waitForLoaded();
        await expect(saved.form.titleInput).toHaveValue(testCase.title);
        await expect(saved.form.descriptionInput).toHaveValue(injection.testCase.description);
        await expect(saved.form.stepInput(0)).toHaveValue(injection.testCase.step);
        await expect(injectedMarkup.elements).toHaveCount(0);
      });

      expect(dialogs, 'no script should run').toEqual([]);
    },
  );
});
