import { test, expect } from '../../src/fixtures';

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
});
