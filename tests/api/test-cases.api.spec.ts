import { test, expect } from '../../src/fixtures';
import { defined } from '../../src/utils/defined';
import { bearer } from '../../src/api/base.client';
import { buildTestCase, buildTestSteps, textOfLength } from '../../src/data/factories/test-case.factory';
import limits from '../../src/data/static/test-case-limits.json';
import { toTestCase, toTestCasePayload, type TestCasePayload, type TestCaseRecord } from '../../src/api/test-cases.client';
import { env } from '../../src/utils/env';
import { forgeJwt, decodeJwt, sandboxClaims, tamperJwt } from '../../src/utils/jwt';
import { formatStats, measure, summarize, type DurationStats } from '../../src/utils/metrics';
import { type SessionTokens } from '../../src/utils/storage-state';

/** A request that must answer within this time, in ms; the gateway otherwise waits 30 s. */
const PROMPT_RESPONSE_MS = 5_000;
const UNKNOWN_ID = 999_999_999;

interface ValidationCase {
  name: string;
  change: (payload: TestCasePayload) => Partial<TestCasePayload>;
  error: Record<string, unknown>;
}

const VALIDATION_CASES: ValidationCase[] = [
  { name: 'an empty title', change: () => ({ title: '' }), error: { title: 'Title is required' } },
  { name: 'an empty expected result', change: () => ({ expected_result: '' }), error: { expected_result: 'Expected result is required' } },
  { name: 'no test steps', change: () => ({ test_steps: [] }), error: { test_steps: 'There must be at least one test step' } },
  { name: 'a whitespace-only title', change: () => ({ title: '   ' }), error: { title: 'Title is required' } },
  {
    name: 'a whitespace-only expected result',
    change: () => ({ expected_result: '   ' }),
    error: { expected_result: 'Expected result is required' },
  },
  {
    name: 'only whitespace-only steps',
    change: () => ({ test_steps: [{ id: 1, value: '   ' }] }),
    error: { test_steps: 'There must be at least one test step' },
  },
  {
    name: `a title of ${limits.title + 1} characters`,
    change: (payload) => ({ title: textOfLength(`${payload.title} `, limits.title + 1) }),
    error: { title: `Title can not have more than ${limits.title} character (${limits.title + 1})` },
  },
  {
    name: `a description of ${limits.description + 1} characters`,
    change: () => ({ description: textOfLength('', limits.description + 1, 'd') }),
    error: { description: `Description can not have more than ${limits.description} character (${limits.description + 1})` },
  },
  {
    name: `an expected result of ${limits.expectedResult + 1} characters`,
    change: () => ({ expected_result: textOfLength('', limits.expectedResult + 1, 'e') }),
    error: { expected_result: `Expected result can not have more than ${limits.expectedResult} characters (${limits.expectedResult + 1})` },
  },
  {
    name: `a step of ${limits.step + 1} characters`,
    change: () => ({ test_steps: [{ id: 1, value: textOfLength('', limits.step + 1, 's') }] }),
    error: { stepErrors: [{ id: 1, error: `Test step can not have more than ${limits.step} characters (${limits.step + 1})` }] },
  },
];

const INVALID_AUTHORIZATIONS = [
  'no token',
  'a malformed token',
  'a token with a changed payload',
  'a token with a changed expiry',
  'an unsigned token (alg none)',
  'a valid token without the Bearer prefix',
  'the refresh token as access token',
] as const;

/** Builds an Authorization value a protected endpoint must reject, from a real session. */
function invalidAuthorization(variant: (typeof INVALID_AUTHORIZATIONS)[number], tokens: SessionTokens): string | undefined {
  const claims = sandboxClaims(tokens.token);
  switch (variant) {
    case 'no token':
      return undefined;
    case 'a malformed token':
      return bearer('abc.def.ghi');
    case 'a token with a changed payload':
      return bearer(tamperJwt(tokens.token, { id: claims.id + 1 }));
    case 'a token with a changed expiry':
      return bearer(tamperJwt(tokens.token, { exp: claims.exp + 3600 }));
    case 'an unsigned token (alg none)':
      return bearer(forgeJwt(decodeJwt(tokens.token).payload, { header: { alg: 'none', typ: 'JWT' }, signature: '' }));
    case 'a valid token without the Bearer prefix':
      return tokens.token;
    case 'the refresh token as access token':
      return bearer(tokens.refreshToken);
  }
}

test.describe('Test Cases API', () => {
  test(
    'should create, list, get, and delete a test case',
    { tag: ['@smoke', '@critical', '@testcase'] },
    async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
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

      await test.step('list and get return every field with step order preserved', async () => {
        const listed = (await testCasesClient.list()).find((item) => item.id === created.id);
        expect(listed && toTestCase(listed)).toEqual(testCase);
        expect(toTestCase(await testCasesClient.get(created.id))).toEqual(testCase);
      });

      await test.step('delete removes it', async () => {
        const response = await testCasesClient.deleteRaw(created.id);
        expect(response.status()).toBe(200);
        expect(await response.json()).toEqual({ success: 'Test case successfully removed' });
        expect((await testCasesClient.getRaw(created.id)).status()).toBe(404);
      });
    },
  );

  test.describe('Field validation', () => {
    for (const { name, change, error } of VALIDATION_CASES) {
      test(
        `should reject a test case with ${name}`,
        { tag: ['@regression', '@testcase'] },
        async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
          const valid = toTestCasePayload(buildTestCase(faker, uniqueKey));
          const payload = { ...valid, ...change(valid) };
          testCaseCleanup.track(payload.title);
          testCaseCleanup.track(valid.title);

          const response = await testCasesClient.createRaw(payload);

          expect(response.status()).toBe(400);
          expect(await response.json()).toEqual(error);
          const saved = (await testCasesClient.list()).filter(
            (item) => item.title === payload.title || item.expected_result === payload.expected_result,
          );
          expect(saved, 'nothing should be saved').toHaveLength(0);
        },
      );
    }

    test(
      `should accept a title of exactly ${limits.title} characters`,
      { tag: ['@regression', '@testcase'] },
      async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
        const base = buildTestCase(faker, uniqueKey);
        const testCase = { ...base, title: textOfLength(`${base.title} `, limits.title) };
        testCaseCleanup.track(testCase.title);

        const response = await testCasesClient.createRaw(toTestCasePayload(testCase));

        expect(response.status()).toBe(200);
        expect((await testCasesClient.list()).map((item) => item.title)).toContain(testCase.title);
      },
    );
  });

  test.describe('Authentication', () => {
    for (const variant of INVALID_AUTHORIZATIONS) {
      test(
        `should reject list and create requests with ${variant}`,
        { tag: ['@critical', '@testcase'] },
        async ({ authTokens, testCasesClientWith, testCasesClient, testCaseCleanup, faker, uniqueKey }) => {
          const client = testCasesClientWith(invalidAuthorization(variant, authTokens));
          const testCase = buildTestCase(faker, uniqueKey);
          testCaseCleanup.track(testCase.title);

          expect((await client.listRaw()).status(), 'list').toBe(401);
          expect((await client.createRaw(toTestCasePayload(testCase))).status(), 'create').toBe(401);
          expect(
            (await testCasesClient.list()).map((item) => item.title),
            'nothing should be saved',
          ).not.toContain(testCase.title);
        },
      );
    }
  });

  test.describe('Update', () => {
    test(
      'should save the changes sent in the body the app uses',
      { tag: ['@regression', '@testcase'] },
      async ({ seedTestCases, testCasesClient, faker, uniqueKey }) => {
        const [seeded] = await seedTestCases([buildTestCase(faker, uniqueKey, { steps: buildTestSteps(faker, 2) })]);
        const record = defined(seeded, 'the seeded test case');
        const changes = { title: buildTestCase(faker, uniqueKey).title, automated: !record.automated, steps: buildTestSteps(faker, 2) };

        const updated = await testCasesClient.update(record, changes);

        expect(toTestCase(updated)).toMatchObject(changes);
        expect(updated.description, 'unchanged fields should be kept').toBe(record.description);
      },
    );

    test(
      'should answer promptly when steps are sent with new ids',
      { tag: ['@regression', '@testcase'] },
      async ({ seedTestCases, testCasesClient, faker, uniqueKey }) => {
        const testCase = buildTestCase(faker, uniqueKey);
        const [seeded] = await seedTestCases([testCase]);
        const record = defined(seeded, 'the seeded test case');
        const payload = toTestCasePayload({ ...testCase, title: buildTestCase(faker, uniqueKey).title });

        const response = await testCasesClient.updateRaw(record.id, payload, { timeout: PROMPT_RESPONSE_MS });

        expect(response.status(), 'the update should succeed or be rejected, not fail in the gateway').toBeLessThan(500);
      },
    );
  });

  test.describe('Unknown and invalid ids', () => {
    test(
      'should return 404 for an id that does not exist',
      { tag: ['@regression', '@testcase'] },
      async ({ testCasesClient, faker, uniqueKey }) => {
        const payload = toTestCasePayload(buildTestCase(faker, uniqueKey));

        const get = await testCasesClient.getRaw(UNKNOWN_ID);
        expect(get.status()).toBe(404);
        expect(await get.json()).toEqual({ error: 'Test case not found' });

        for (const response of [await testCasesClient.updateRaw(UNKNOWN_ID, payload), await testCasesClient.deleteRaw(UNKNOWN_ID)]) {
          expect(response.status()).toBe(404);
          expect(await response.json()).toEqual({ error: 'Test case does not exist' });
        }
      },
    );

    test(
      "should not return another candidate's test case",
      { tag: ['@regression', '@testcase'] },
      async ({ seedTestCases, testCasesClient, faker, uniqueKey }) => {
        const [seeded] = await seedTestCases([buildTestCase(faker, uniqueKey)]);
        const record = defined(seeded, 'the seeded test case');
        const ownIds = new Set((await testCasesClient.list()).map((item) => item.id));
        const foreignId = Array.from({ length: 200 }, (_, offset) => record.id - 1 - offset).find((id) => id > 0 && !ownIds.has(id));
        expect(foreignId, "an id outside the candidate's own list should exist").toBeDefined();

        const response = await testCasesClient.getRaw(foreignId ?? UNKNOWN_ID);

        expect(response.status()).toBe(404);
        expect(await response.json()).toEqual({ error: 'Test case not found' });
      },
    );

    for (const id of ['abc', '1.5']) {
      test(`should reject the non-numeric id "${id}" promptly`, { tag: ['@regression', '@testcase'] }, async ({ testCasesClient }) => {
        const response = await testCasesClient.getRaw(id, { timeout: PROMPT_RESPONSE_MS });

        expect([400, 404], 'an invalid id is a client error').toContain(response.status());
      });
    }
  });

  test(
    'should keep create, list, get and delete response times within the limit',
    { tag: ['@regression', '@performance'] },
    async ({ testCasesClient, testCaseCleanup, faker, uniqueKey }, testInfo) => {
      const durations: Record<string, number[]> = { create: [], list: [], get: [], delete: [] };
      for (let sample = 0; sample < env.perf.samples; sample++) {
        const testCase = buildTestCase(faker, `${uniqueKey}-perf${sample}`);
        testCaseCleanup.track(testCase.title);

        const created = await measure(() => testCasesClient.createRaw(toTestCasePayload(testCase)));
        expect(created.result.status(), `create ${sample + 1}`).toBe(200);
        durations.create?.push(created.ms);
        const record = defined(
          ((await created.result.json()) as TestCaseRecord[]).find((item) => item.title === testCase.title),
          `"${testCase.title}" in the create response`,
        );

        const listed = await measure(() => testCasesClient.listRaw());
        expect(listed.result.status(), `list ${sample + 1}`).toBe(200);
        durations.list?.push(listed.ms);

        const fetched = await measure(() => testCasesClient.getRaw(record.id));
        expect(fetched.result.status(), `get ${sample + 1}`).toBe(200);
        durations.get?.push(fetched.ms);

        const deleted = await measure(() => testCasesClient.deleteRaw(record.id));
        expect(deleted.result.status(), `delete ${sample + 1}`).toBe(200);
        durations.delete?.push(deleted.ms);
      }

      const stats: Record<string, DurationStats> = Object.fromEntries(
        Object.entries(durations).map(([name, values]) => [name, summarize(values)]),
      );
      await testInfo.attach('api-metrics', { body: formatStats(stats), contentType: 'text/markdown' });
      for (const [name, summary] of Object.entries(stats)) {
        expect.soft(summary.p95, `${name} p95 (${JSON.stringify(summary)})`).toBeLessThan(env.perf.apiP95Ms);
      }
    },
  );
});
