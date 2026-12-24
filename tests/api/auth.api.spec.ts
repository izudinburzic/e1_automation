import { test, expect } from '../../src/fixtures';
import { bearer } from '../../src/api/base.client';
import { buildUnregisteredCredentials } from '../../src/data/factories/credentials.factory';
import { env } from '../../src/utils/env';
import { decodeJwt, sandboxClaims } from '../../src/utils/jwt';
import { formatStats, measure, summarize } from '../../src/utils/metrics';

const GENERIC_LOGIN_ERROR = /is not authorized or wrong email\/password combination$/;
const ACCESS_TOKEN_LIFETIME_S = 3600;

test.describe('Login API', () => {
  test('should return a token when credentials are valid', { tag: ['@smoke', '@critical', '@auth'] }, async ({ authClient, testUser }) => {
    const response = await authClient.loginRaw(testUser);

    expect(response.status()).toBe(200);
    const body = (await response.json()) as { success: unknown; token: string; refreshToken: string };
    expect(body).toMatchObject({ success: true, token: expect.any(String), refreshToken: expect.any(String) });

    await test.step('the access token is an HS256 JWT for this user, valid for one hour', () => {
      const claims = sandboxClaims(body.token);
      expect(decodeJwt(body.token).header).toMatchObject({ alg: 'HS256', typ: 'JWT' });
      expect(claims.email.toLowerCase()).toBe(testUser.email.toLowerCase());
      expect(claims.exp - claims.iat).toBe(ACCESS_TOKEN_LIFETIME_S);
      expect(body.refreshToken.length).toBeGreaterThan(0);
    });
  });

  test(
    'should reject a wrong password with a generic error',
    { tag: ['@regression', '@auth'] },
    async ({ authClient, testUser, faker }) => {
      const response = await authClient.loginRaw({ email: testUser.email, password: faker.internet.password({ length: 16 }) });

      expect(response.ok(), 'login must fail').toBe(false);
      expect(response.status()).toBe(400);
      const body = (await response.json()) as Record<string, unknown>;
      expect(body).not.toHaveProperty('token');
      expect(body.email).toMatch(GENERIC_LOGIN_ERROR);
    },
  );

  test(
    'should return the same generic error for an unregistered email',
    { tag: ['@regression', '@auth'] },
    async ({ authClient, faker, uniqueKey }) => {
      const unregistered = buildUnregisteredCredentials(faker, uniqueKey);
      const response = await authClient.loginRaw(unregistered);

      expect(response.status(), 'status must not differ from the wrong-password case').toBe(400);
      expect(((await response.json()) as Record<string, unknown>).email).toMatch(GENERIC_LOGIN_ERROR);
    },
  );

  test.describe('Malformed requests', () => {
    test('should reject a request with no credentials', { tag: ['@regression', '@auth'] }, async ({ authClient }) => {
      const response = await authClient.loginRaw({});

      expect(response.status()).toBe(401);
      expect(await response.text()).not.toContain('token');
    });

    test('should reject a request without an email as a client error', { tag: ['@regression', '@auth'] }, async ({ authClient, faker }) => {
      const response = await authClient.loginRaw({ password: faker.internet.password({ length: 16 }) });

      expect(response.status(), 'a missing field is a client error (4xx), not a server crash').toBeGreaterThanOrEqual(400);
      expect(response.status(), 'a missing field is a client error (4xx), not a server crash').toBeLessThan(500);
    });
  });

  test.describe('Token refresh', () => {
    test(
      'should issue a new working token for a valid refresh token',
      { tag: ['@regression', '@auth'] },
      async ({ authClient, freshTokens, testCasesClientWith }) => {
        const response = await authClient.refreshRaw({ refreshToken: freshTokens.refreshToken });

        expect(response.status()).toBe(200);
        const body = (await response.json()) as { token: string; refreshToken: string };
        expect(body).toMatchObject({ success: true, token: expect.any(String), refreshToken: expect.any(String) });
        expect(body.token, 'a new access token should be issued').not.toBe(freshTokens.token);

        const listResponse = await testCasesClientWith(bearer(body.token)).listRaw();
        expect(listResponse.status(), 'the new token should be accepted').toBe(200);
      },
    );

    for (const [variant, body] of [
      ['an invalid refresh token', { refreshToken: 'invalid-refresh-token' }],
      ['no refresh token', {}],
    ] as const) {
      test(`should reject ${variant} with 401`, { tag: ['@regression', '@auth'] }, async ({ authClient }) => {
        const response = await authClient.refreshRaw(body);

        expect(response.status(), 'a bad refresh token is a client error, not a server crash').toBe(401);
      });
    }
  });

  test(
    'should keep login response times within the limit',
    { tag: ['@regression', '@performance'] },
    async ({ authClient, testUser }, testInfo) => {
      const durations: number[] = [];
      for (let sample = 0; sample < env.perf.samples; sample++) {
        const { result, ms } = await measure(() => authClient.loginRaw(testUser));
        expect(result.status(), `sample ${sample + 1} should succeed`).toBe(200);
        durations.push(ms);
      }

      const stats = summarize(durations);
      await testInfo.attach('api-metrics', { body: formatStats({ 'POST /api/candidate/login': stats }), contentType: 'text/markdown' });
      expect(stats.p95, `p95 of ${stats.samples} logins (${JSON.stringify(stats)})`).toBeLessThan(env.perf.apiP95Ms);
    },
  );
});
