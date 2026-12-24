import { test, expect } from '../../src/fixtures';
import { createdBy, SUITE_PREFIX, sweepTestCases } from '../../src/api/cleanup';
import { buildTestCase } from '../../src/data/factories/test-case.factory';

test.describe('Data cleanup', () => {
  test(
    "should sweep only this suite's records with the given prefix",
    { tag: ['@regression', '@testcase'] },
    async ({ testCasesClient, seedTestCases, faker, uniqueKey }) => {
      const prefix = `${uniqueKey}-sweep`;

      const othersBefore = await test.step('note the records the suite does not own', async () =>
        (await testCasesClient.list()).filter((record) => !record.title.startsWith(SUITE_PREFIX)).map((record) => record.id));

      await test.step('seed 2 records with a sweep prefix', () =>
        seedTestCases([buildTestCase(faker, prefix), buildTestCase(faker, prefix)]));

      const result = await test.step('sweep the prefix', () => sweepTestCases(testCasesClient, createdBy(prefix)));

      expect(result.failures, 'every delete should succeed').toEqual([]);
      expect(result.removed, 'both seeded records should be removed').toHaveLength(2);
      const after = await testCasesClient.list();
      expect(
        after.filter((record) => record.title.startsWith(prefix)),
        'no record with the prefix should remain',
      ).toHaveLength(0);
      expect(
        after.map((record) => record.id),
        'records the suite does not own should be untouched',
      ).toEqual(expect.arrayContaining(othersBefore));
    },
  );
});
