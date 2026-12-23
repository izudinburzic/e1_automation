import { test, expect } from '../../src/fixtures';
import { buildUnregisteredCredentials } from '../../src/data/factories/credentials.factory';
import invalidEmails from '../../src/data/static/invalid-emails.json';
import { hasAuthToken } from '../../src/utils/storage-state';

const LOGIN_URL = /\/login$/;

test.describe('Login', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ loginPage }) => {
    await loginPage.goto();
  });

  test('should open dashboard when credentials are valid', { tag: ['@smoke', '@critical', '@auth'] }, async ({ loginPage, testUser }) => {
    const dashboard = await test.step('log in with valid credentials', () => loginPage.login(testUser.email, testUser.password));
    await dashboard.waitForLoaded();
    await expect(dashboard.sideMenu.testCasesLink, 'authenticated menu should be shown').toBeVisible();
  });

  test('should show error and create no session when password is wrong', { tag: ['@regression', '@auth'] }, async ({ loginPage, testUser, faker, page, context }) => {
    await loginPage.login(testUser.email, faker.internet.password({ length: 16 }));
    await expect(loginPage.loginError).toBeVisible();
    await expect(page).toHaveURL(LOGIN_URL);
    expect(hasAuthToken(await context.storageState()), 'no session token should be stored').toBe(false);
  });

  test('should block empty fields on the frontend without calling the backend', { tag: ['@regression', '@auth'] }, async ({ loginPage, loginRequests, faker, uniqueKey, page }) => {
    const credentials = buildUnregisteredCredentials(faker, uniqueKey);

    await test.step('submit with both fields empty', async () => {
      await loginPage.login('', '');
      await expect(loginPage.emailError).toBeVisible();
      await expect(loginPage.passwordError).toBeVisible();
    });

    await test.step('submit with only the email', async () => {
      await loginPage.login(credentials.email, '');
      await expect(loginPage.passwordError).toBeVisible();
      await expect(loginPage.emailError).toBeHidden();
    });

    await test.step('submit with only the password', async () => {
      await loginPage.login('', credentials.password);
      await expect(loginPage.emailError).toBeVisible();
      await expect(loginPage.passwordError).toBeHidden();
    });

    await expect(page).toHaveURL(LOGIN_URL);
    expect(loginRequests, 'no login request should reach the backend').toHaveLength(0);
  });

  for (const invalidEmail of invalidEmails) {
    test(`should reject invalid email format "${invalidEmail}" without calling the backend`, { tag: ['@regression', '@auth'] }, async ({ loginPage, loginRequests, faker, page }) => {
      await loginPage.login(invalidEmail, faker.internet.password({ length: 16 }));
      await expect(loginPage.emailError, 'an email-format message should be shown').toBeVisible();
      await expect(page).toHaveURL(LOGIN_URL);
      expect(loginRequests, 'no login request should reach the backend').toHaveLength(0);
    });
  }
});
