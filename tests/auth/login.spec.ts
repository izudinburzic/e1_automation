import { test, expect } from '../../src/fixtures';
import { buildUnregisteredCredentials } from '../../src/data/factories/credentials.factory';
import invalidEmails from '../../src/data/static/invalid-emails.json';
import { hasAuthToken, withoutAuthTokens } from '../../src/utils/storage-state';

const LOGIN_URL = /\/login$/;
const EMAIL_PLACEHOLDER = '{email}';
const REMEMBER_ME_NOTE = {
  type: 'note',
  description:
    'The session is a JWT in localStorage, not a cookie, so there is no cookie expiry to compare. ' +
    'Remember me stores the email and an encrypted password in localStorage to prefill the form; these tests verify that behaviour.',
};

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

  test('should show the same generic error for an unregistered email as for a wrong password', { tag: ['@regression', '@auth'] }, async ({ loginPage, testUser, faker, uniqueKey, page }) => {
    const unregistered = buildUnregisteredCredentials(faker, uniqueKey);

    const messageTemplate = await test.step('capture the error for a registered email with a wrong password', async () => {
      await loginPage.login(testUser.email, unregistered.password);
      await expect(loginPage.loginError).toBeVisible();
      const message = (await loginPage.loginError.textContent()) ?? '';
      return message.replace(testUser.email, EMAIL_PLACEHOLDER);
    });

    await test.step('submit an unregistered email', () => loginPage.login(unregistered.email, unregistered.password));
    await expect(loginPage.loginError, 'message must not reveal whether the account exists').toHaveText(
      messageTemplate.replace(EMAIL_PLACEHOLDER, unregistered.email),
    );
    await expect(page).toHaveURL(LOGIN_URL);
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

  test(
    'should lock or throttle login after repeated failed attempts (conditional, dedicated user)',
    {
      tag: ['@regression', '@auth'],
      annotation: { type: 'issue', description: 'TBD: link ticket. Lockout policy is unconfirmed (test plan section 3); needs LOCKOUT_USER_* env.' },
    },
    async ({ loginPage, lockoutUser, lockoutThreshold, faker, page }) => {
      test.skip(lockoutUser === undefined, 'No dedicated lockout user configured (LOCKOUT_USER_EMAIL / LOCKOUT_USER_PASSWORD).');
      if (lockoutUser === undefined) return;

      await test.step(`submit a wrong password ${lockoutThreshold} times`, async () => {
        for (let attempt = 1; attempt <= lockoutThreshold; attempt++) {
          await loginPage.login(lockoutUser.email, faker.internet.password({ length: 16 }));
          await expect(loginPage.loginError).toBeVisible();
        }
      });

      await test.step('submit the correct password while locked', () => loginPage.login(lockoutUser.email, lockoutUser.password));
      await expect(loginPage.loginError, 'a lock or throttle message should be shown').toBeVisible();
      await expect(page, 'valid login should be rejected while the lock is active').toHaveURL(LOGIN_URL);
    },
  );

  test.describe('Remember me', () => {
    test('should keep the user logged in after the browser is restored from storage', { tag: ['@regression', '@auth'], annotation: REMEMBER_ME_NOTE }, async ({ loginPage, testUser, context, openRestoredSession }) => {
      const dashboard = await loginPage.login(testUser.email, testUser.password, { rememberMe: true });
      await dashboard.waitForLoaded();

      const restored = await test.step('restore the session in a new browser context', async () => openRestoredSession(await context.storageState()));
      await restored.dashboardPage.goto();
      await expect(restored.dashboardPage.sideMenu.testCasesLink, 'user should still be logged in').toBeVisible();
    });

    test('should prefill the email on the next visit when Remember me is on', { tag: ['@regression', '@auth'], annotation: REMEMBER_ME_NOTE }, async ({ loginPage, testUser, context, openRestoredSession }) => {
      const dashboard = await loginPage.login(testUser.email, testUser.password, { rememberMe: true });
      await dashboard.waitForLoaded();

      const restored = await test.step('return after the session ended', async () => openRestoredSession(withoutAuthTokens(await context.storageState())));
      await restored.loginPage.goto();
      await expect(restored.loginPage.emailInput).toHaveValue(testUser.email.toLowerCase());
      await expect(restored.loginPage.rememberMe.input).toBeChecked();
    });

    test('should not prefill the email on the next visit when Remember me is off', { tag: ['@regression', '@auth'], annotation: REMEMBER_ME_NOTE }, async ({ loginPage, testUser, context, openRestoredSession }) => {
      const dashboard = await loginPage.login(testUser.email, testUser.password, { rememberMe: false });
      await dashboard.waitForLoaded();

      const restored = await test.step('return after the session ended', async () => openRestoredSession(withoutAuthTokens(await context.storageState())));
      await restored.loginPage.goto();
      await expect(restored.loginPage.emailInput).toHaveValue('');
      await expect(restored.loginPage.rememberMe.input).not.toBeChecked();
    });
  });

  test('should navigate via Forgot Password, Admin and Login links', { tag: ['@regression', '@auth'] }, async ({ loginPage, page }) => {
    await test.step('Forgot Password opens the forgot password page', async () => {
      const forgotPassword = await loginPage.openForgotPassword();
      await forgotPassword.waitForLoaded();
      await expect(forgotPassword.instructions).toBeVisible();
    });

    await test.step('Admin opens the admin login page', async () => {
      await loginPage.goto();
      const adminLogin = await loginPage.openAdminLogin();
      await adminLogin.waitForLoaded();
      await expect(adminLogin.heading).toBeVisible();
    });

    await test.step('Login stays on the login page', async () => {
      await loginPage.goto();
      const login = await loginPage.openLoginFromTopMenu();
      await expect(page).toHaveURL(LOGIN_URL);
      await expect(login.heading).toBeVisible();
    });
  });

  test('should serve a secure, labelled form with a masked password and usable Remember me', { tag: ['@regression', '@auth'] }, async ({ loginPage, page }) => {
    await expect(page, 'page should be served over HTTPS').toHaveURL(/^https:\/\//);

    await test.step('password is masked', () => expect(loginPage.passwordInput).toHaveAttribute('type', 'password'));

    await test.step('fields have labels and placeholders', async () => {
      await expect.soft(loginPage.emailLabel).toBeVisible();
      await expect.soft(loginPage.passwordLabel).toBeVisible();
      await expect.soft(loginPage.emailInput).toHaveAttribute('placeholder', 'Email');
      await expect.soft(loginPage.passwordInput).toHaveAttribute('placeholder', 'Password');
    });

    await test.step('Remember me is visible and toggles on and off', async () => {
      await expect(loginPage.rememberMe.label).toBeVisible();
      await expect(loginPage.rememberMe.input).not.toBeChecked();
      await loginPage.rememberMe.set(true);
      await expect(loginPage.rememberMe.input).toBeChecked();
      await loginPage.rememberMe.set(false);
      await expect(loginPage.rememberMe.input).not.toBeChecked();
    });
  });
});
