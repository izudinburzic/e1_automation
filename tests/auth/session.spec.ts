import { test, expect } from '../../src/fixtures';
import { defined } from '../../src/utils/defined';
import { LOGIN_PATH, REFRESH_PATH } from '../../src/api/auth.client';
import { bearer } from '../../src/api/base.client';
import injection from '../../src/data/static/injection-payloads.json';
import { decodeJwt, sandboxClaims, secondsUntilExpiry, tamperJwt } from '../../src/utils/jwt';
import { hasAuthToken, readSessionTokens } from '../../src/utils/storage-state';

const LOGIN_URL = /\/login$/;
const TEST_CASES_URL = /\/testcases$/;
const ACCESS_TOKEN_LIFETIME_S = 3600;

test.describe('Session', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test(
    'should store a bearer token after login that the API accepts',
    { tag: ['@critical', '@auth'] },
    async ({ loginPage, testUser, context, baseURL, testCasesClientWith }) => {
      await loginPage.goto();

      const dashboard = await test.step('log in through the UI', () => loginPage.login(testUser.email, testUser.password));

      await dashboard.waitForLoaded();

      const tokens = await test.step('read the tokens the app stored', async () =>
        defined(readSessionTokens(await context.storageState(), baseURL ?? ''), 'access and refresh tokens in localStorage'));

      await test.step('the access token is a valid HS256 JWT for this user', () => {
        const claims = sandboxClaims(tokens.token);
        expect(decodeJwt(tokens.token).header).toMatchObject({ alg: 'HS256', typ: 'JWT' });
        expect(claims.email.toLowerCase(), 'token should belong to the logged-in user').toBe(testUser.email.toLowerCase());
        expect(claims.exp - claims.iat, 'token lifetime').toBe(ACCESS_TOKEN_LIFETIME_S);
        expect(secondsUntilExpiry(tokens.token), 'token should not be expired').toBeGreaterThan(0);
        expect(tokens.refreshToken.length, 'refresh token should be present').toBeGreaterThan(0);
      });

      await test.step('the API accepts the stored token', async () => {
        const response = await testCasesClientWith(bearer(tokens.token)).listRaw();
        expect(response.status()).toBe(200);
      });
    },
  );

  test.describe('Logout', () => {
    test.beforeEach(async ({ plantSession, freshTokens, testCasesPage }) => {
      await plantSession(freshTokens);
      await testCasesPage.goto();
      await testCasesPage.waitForLoaded();
    });

    test(
      'should end the session and protect the app after logout is confirmed',
      { tag: ['@regression', '@auth'] },
      async ({ testCasesPage, newTestCasePage, context, page }) => {
        await test.step('the dialog asks for confirmation', async () => {
          const dialog = await testCasesPage.openLogoutDialog();
          await expect(dialog.title).toHaveText('Logout?');
          await expect(dialog.message).toHaveText('Are you sure you want to log out?');
          await dialog.confirm();
        });

        await expect(page).toHaveURL(LOGIN_URL);
        expect(hasAuthToken(await context.storageState()), 'tokens should be removed').toBe(false);

        await test.step('protected routes redirect to login', async () => {
          await testCasesPage.goto();
          await expect(page).toHaveURL(LOGIN_URL);
          await newTestCasePage.goto();
          await expect(page).toHaveURL(LOGIN_URL);
        });
      },
    );

    test(
      'should keep the session when logout is cancelled',
      { tag: ['@regression', '@auth'] },
      async ({ testCasesPage, context, page }) => {
        const dialog = await testCasesPage.openLogoutDialog();
        await dialog.cancel();

        await expect(dialog.root, 'dialog should close').toBeHidden();
        await expect(page).toHaveURL(TEST_CASES_URL);
        expect(hasAuthToken(await context.storageState()), 'tokens should be kept').toBe(true);
      },
    );

    test(
      'should revoke the token on the server after logout',
      { tag: ['@regression', '@auth'] },
      async ({ testCasesPage, freshTokens, testCasesClientWith, page }) => {
        await testCasesPage.logout();
        await expect(page).toHaveURL(LOGIN_URL);

        const response = await test.step('call the API with the token from before logout', () =>
          testCasesClientWith(bearer(freshTokens.token)).listRaw());

        expect(response.status(), 'a logged-out token must be rejected').toBe(401);
      },
    );
  });

  test.describe('Invalid sessions', () => {
    test(
      'should redirect to login when there is no token',
      { tag: ['@critical', '@auth'] },
      async ({ testCasesPage, newTestCasePage, page }) => {
        await testCasesPage.goto();
        await expect(page).toHaveURL(LOGIN_URL);
        await newTestCasePage.goto();
        await expect(page).toHaveURL(LOGIN_URL);
      },
    );

    test(
      'should renew an expired access token with a valid refresh token',
      { tag: ['@critical', '@auth'] },
      async ({ plantSession, freshTokens, testCasesPage, context, baseURL }) => {
        const claims = sandboxClaims(freshTokens.token);
        const expired = tamperJwt(freshTokens.token, { exp: claims.iat - 60 });
        await plantSession({ token: expired, refreshToken: freshTokens.refreshToken });

        await testCasesPage.goto();

        const storedToken = async (): Promise<string | undefined> => readSessionTokens(await context.storageState(), baseURL ?? '')?.token;
        await expect.poll(storedToken, { message: 'the expired token should be replaced' }).not.toBe(expired);
        const renewed = await storedToken();
        expect(secondsUntilExpiry(renewed ?? expired), 'the new token should be valid').toBeGreaterThan(0);
        await expect(testCasesPage.sideMenu.testCasesLink, 'the user should stay logged in').toBeVisible();
      },
    );

    test(
      'should keep the user on the page they opened after renewing the token',
      { tag: ['@regression', '@auth'] },
      async ({ plantSession, freshTokens, testCasesPage, page }) => {
        const claims = sandboxClaims(freshTokens.token);
        await plantSession({ token: tamperJwt(freshTokens.token, { exp: claims.iat - 60 }), refreshToken: freshTokens.refreshToken });

        await testCasesPage.goto();
        await expect(testCasesPage.sideMenu.testCasesLink, 'the user should stay logged in').toBeVisible();
        await expect(page, 'the deep link should survive the token refresh').toHaveURL(TEST_CASES_URL);
        await expect(testCasesPage.newTestCaseButton).toBeVisible();
      },
    );

    test(
      'should end an expired session when the refresh token is invalid',
      { tag: ['@critical', '@auth'] },
      async ({ plantSession, freshTokens, testCasesPage, context, page }) => {
        const claims = sandboxClaims(freshTokens.token);
        await plantSession({ token: tamperJwt(freshTokens.token, { exp: claims.iat - 60 }), refreshToken: 'invalid-refresh-token' });

        await testCasesPage.goto();
        await expect.poll(async () => hasAuthToken(await context.storageState()), { message: 'tokens should be removed' }).toBe(false);
        await expect(page).toHaveURL(LOGIN_URL);
      },
    );

    test(
      'should request a token refresh only once when the session expired',
      { tag: ['@regression', '@auth'] },
      async ({ plantSession, freshTokens, testCasesPage, networkMonitor, context }) => {
        const claims = sandboxClaims(freshTokens.token);
        await plantSession({ token: tamperJwt(freshTokens.token, { exp: claims.iat - 60 }), refreshToken: 'invalid-refresh-token' });

        await testCasesPage.goto();
        await expect.poll(async () => hasAuthToken(await context.storageState()), { message: 'the session should end' }).toBe(false);
        expect(networkMonitor.sentCount(REFRESH_PATH), 'the app should send one refresh request').toBe(1);
      },
    );

    test(
      'should redirect to login when the token is forged',
      { tag: ['@critical', '@auth'] },
      async ({ plantSession, freshTokens, testCasesPage, page }) => {
        const claims = sandboxClaims(freshTokens.token);
        await plantSession({ token: tamperJwt(freshTokens.token, { id: claims.id + 1 }), refreshToken: freshTokens.refreshToken });

        await testCasesPage.goto();
        await expect(page, 'a rejected token must not leave the user on a protected page').toHaveURL(LOGIN_URL);
      },
    );
  });

  test.describe('Injection in the login form', () => {
    for (const payload of injection.loginEmails) {
      test(
        `should handle ${JSON.stringify(payload)} safely`,
        { tag: ['@regression', '@auth'] },
        async ({ loginPage, dialogs, injectedMarkup, networkMonitor, context, page }) => {
          await loginPage.goto();
          await loginPage.login(payload, injection.loginPassword);

          await expect(loginPage.loginError, 'the payload should be shown as text').toContainText(payload, { ignoreCase: true });
          await expect(page).toHaveURL(LOGIN_URL);
          await expect(injectedMarkup.elements, 'no element should be created from the payload').toHaveCount(0);
          expect(dialogs, 'no script should run').toEqual([]);
          expect(hasAuthToken(await context.storageState()), 'no session should be created').toBe(false);
          const logins = (await networkMonitor.recorded()).filter((entry) => new URL(entry.url).pathname === LOGIN_PATH);
          expect(logins.map((entry) => entry.status)).toEqual([401]);
        },
      );
    }
  });
});
