import { test, expect } from '../../src/fixtures';
import { buildUnregisteredCredentials } from '../../src/data/factories/credentials.factory';

const GENERIC_LOGIN_ERROR = /is not authorized or wrong email\/password combination$/;

test.describe('Login API', () => {
  test('should return a token when credentials are valid', { tag: ['@smoke', '@critical', '@auth'] }, async ({ authClient, testUser }) => {
    const response = await authClient.loginRaw(testUser);

    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({
      token: expect.any(String),
      refreshToken: expect.any(String),
    });
  });

  test('should reject a wrong password with a generic error', { tag: ['@regression', '@auth'] }, async ({ authClient, testUser, faker }) => {
    const response = await authClient.loginRaw({ email: testUser.email, password: faker.internet.password({ length: 16 }) });

    expect(response.ok(), 'login must fail').toBe(false);
    expect(response.status()).toBe(400);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty('token');
    expect(body.email).toMatch(GENERIC_LOGIN_ERROR);
  });

  test('should return the same generic error for an unregistered email', { tag: ['@regression', '@auth'] }, async ({ authClient, faker, uniqueKey }) => {
    const unregistered = buildUnregisteredCredentials(faker, uniqueKey);
    const response = await authClient.loginRaw(unregistered);

    expect(response.status(), 'status must not differ from the wrong-password case').toBe(400);
    expect(((await response.json()) as Record<string, unknown>).email).toMatch(GENERIC_LOGIN_ERROR);
  });

  test('should reject a request with no credentials', { tag: ['@regression', '@auth'] }, async ({ authClient }) => {
    const response = await authClient.loginRaw({});

    expect(response.status()).toBe(401);
    expect(await response.json()).not.toHaveProperty('token');
  });

  test('should reject a request without an email as a client error', { tag: ['@regression', '@auth'] }, async ({ authClient, faker }) => {
    const response = await authClient.loginRaw({ password: faker.internet.password({ length: 16 }) });

    expect(response.status(), 'a missing field is a client error (4xx), not a server crash').toBeGreaterThanOrEqual(400);
    expect(response.status(), 'a missing field is a client error (4xx), not a server crash').toBeLessThan(500);
  });
});
