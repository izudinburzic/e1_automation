import { test, expect } from '../../src/fixtures';
import { defined } from '../../src/utils/defined';
import { buildTestCase, buildTestSteps } from '../../src/data/factories/test-case.factory';
import { toTestCase } from '../../src/api/test-cases.client';

const TEST_CASES_URL = /\/testcases$/;

test.describe('Test Case List (hybrid)', () => {
  test(
    'should list every test case the API returns',
    { tag: ['@critical', '@testcase'] },
    async ({ seedTestCases, testCasesClient, testCasesPage, faker, uniqueKey }) => {
      const seeded = [
        buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 1), automated: false }),
        buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 2), automated: true, description: '' }),
        buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 3), automated: true }),
      ];

      await test.step('seed 3 test cases through the API', () => seedTestCases(seeded));

      await testCasesPage.gotoAndWaitForData();

      await test.step('each seeded test case has one card with its details', async () => {
        for (const testCase of seeded) {
          const card = testCasesPage.testCaseCard(testCase.title);
          await expect(card, `"${testCase.title}" should be listed once`).toHaveCount(1);
          await expect.soft(card).toContainText(testCase.expectedResult);
          await expect.soft(card).toContainText(new RegExp(`Automated:\\s*${testCase.automated ? 'Yes' : 'No'}`));
          await expect.soft(card).toContainText(new RegExp(`Steps:\\s*${testCase.steps.length}`));
        }
      });

      await test.step('the list shows exactly the test cases the API returns', async () => {
        await expect(async () => {
          const apiTitles = (await testCasesClient.list()).map((record) => record.title).sort();
          await testCasesPage.reopenFromMenu();
          const listedTitles = (await testCasesPage.testCaseCardTitles.allTextContents()).map((title) => title.trim()).sort();
          expect(listedTitles).toEqual(apiTitles);
        }, 'the account is shared, so the comparison is retried if another test changed it meanwhile').toPass({ timeout: 20_000 });
      });
    },
  );

  test(
    'should save every field of a test case created in the UI',
    { tag: ['@smoke', '@testcase'] },
    async ({ testCasesPage, testCaseCleanup, testCasesClient, faker, uniqueKey }) => {
      const testCase = buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 3), automated: true });
      testCaseCleanup.track(testCase.title);

      await test.step('create the test case through the UI', async () => {
        await testCasesPage.goto();
        const form = await testCasesPage.openNewTestCase();
        await form.waitForLoaded();
        const list = await form.createTestCase(testCase);
        await list.waitForLoaded();
      });

      await test.step('the backend has every field, with the steps in order', async () => {
        const record = (await testCasesClient.list()).find((item) => item.title === testCase.title);
        expect(record, 'the API should return the new test case').toBeDefined();
        expect(record && toTestCase(record)).toEqual(testCase);
      });
    },
  );

  test(
    'should update a test case seeded through the API',
    { tag: ['@regression', '@testcase'] },
    async ({ seedTestCases, testCasesPage, testCasesClient, faker, uniqueKey, page }) => {
      const [seeded] = await test.step('seed a test case through the API', () =>
        seedTestCases([buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 2) })]));

      const record = defined(seeded, 'the seeded test case');
      const changes = {
        title: buildTestCase(faker, uniqueKey).title,
        expectedResult: faker.lorem.sentence(),
        steps: [faker.lorem.sentence(), record.test_steps[1]?.value ?? ''],
      };

      await test.step('edit it in the UI', async () => {
        await testCasesPage.goto();
        const editPage = await testCasesPage.openTestCase(record.title);
        await editPage.waitForLoaded();
        await editPage.updateTestCase(changes);
      });

      await expect(testCasesPage.notification('Test case updated successfully')).toBeVisible();
      await expect(page).toHaveURL(TEST_CASES_URL);
      await expect(testCasesPage.testCaseCard(changes.title), 'the list should show the new title').toBeVisible();

      await test.step('the backend has the changes', async () => {
        const updated = toTestCase(await testCasesClient.get(record.id));
        expect(updated).toMatchObject({ title: changes.title, expectedResult: changes.expectedResult, steps: changes.steps });
      });
    },
  );

  test(
    'should delete a test case seeded through the API',
    { tag: ['@regression', '@testcase'] },
    async ({ seedTestCases, testCasesPage, testCasesClient, faker, uniqueKey, page }) => {
      const [seeded] = await test.step('seed a test case through the API', () => seedTestCases([buildTestCase(faker, uniqueKey)]));

      const record = defined(seeded, 'the seeded test case');

      await test.step('delete it in the UI', async () => {
        await testCasesPage.goto();
        const editPage = await testCasesPage.openTestCase(record.title);
        await editPage.waitForLoaded();
        const dialog = await editPage.openRemoveDialog();
        await expect(dialog.title).toHaveText('Remove this test case?');
        await dialog.confirm();
      });

      await expect(page).toHaveURL(TEST_CASES_URL);
      await expect(testCasesPage.testCaseCard(record.title), 'the card should disappear').toHaveCount(0);
      const response = await testCasesClient.getRaw(record.id);
      expect(response.status(), 'the backend should no longer have it').toBe(404);
    },
  );
});
