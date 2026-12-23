# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: auth\login.spec.ts >> Login >> should reject invalid email format "user.com" without calling the backend
- Location: tests\auth\login.spec.ts:54:5

# Error details

```
Error: an email-format message should be shown

expect(locator).toBeVisible() failed

Locator: locator('.form-element').filter({ has: getByPlaceholder('Email', { exact: true }) }).locator('label.form-element--validation')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - an email-format message should be shown locator('.form-element').filter({ has: getByPlaceholder('Email', { exact: true }) }).locator('label.form-element--validation') with timeout 5000ms
  - waiting for locator('.form-element').filter({ has: getByPlaceholder('Email', { exact: true }) }).locator('label.form-element--validation')

```

```yaml
- link "QASandbox":
  - /url: /
- link "Login":
  - /url: /login
- link "Admin":
  - /url: /admin-login
- text: Log In
- paragraph: Sign in to your QASandbox account
- text: Email
- textbox "Email": user.com
- text: Password
- textbox "Password": MRABduPebrRRn6Bi
- text: user.com is not authorized or wrong email/password combination Remember me
- img
- img
- switch
- button "Login"
- link "Forgot Password":
  - /url: /forgot-password
- contentinfo:
  - link "powered by HTEC":
    - /url: http://htecgroup.com
    - img "powered by HTEC"
- img
```

# Test source

```ts
  1  | import { test, expect } from '../../src/fixtures';
  2  | import { buildUnregisteredCredentials } from '../../src/data/factories/credentials.factory';
  3  | import invalidEmails from '../../src/data/static/invalid-emails.json';
  4  | import { hasAuthToken } from '../../src/utils/storage-state';
  5  | 
  6  | const LOGIN_URL = /\/login$/;
  7  | 
  8  | test.describe('Login', () => {
  9  |   test.use({ storageState: { cookies: [], origins: [] } });
  10 | 
  11 |   test.beforeEach(async ({ loginPage }) => {
  12 |     await loginPage.goto();
  13 |   });
  14 | 
  15 |   test('should open dashboard when credentials are valid', { tag: ['@smoke', '@critical', '@auth'] }, async ({ loginPage, testUser }) => {
  16 |     const dashboard = await test.step('log in with valid credentials', () => loginPage.login(testUser.email, testUser.password));
  17 |     await dashboard.waitForLoaded();
  18 |     await expect(dashboard.sideMenu.testCasesLink, 'authenticated menu should be shown').toBeVisible();
  19 |   });
  20 | 
  21 |   test('should show error and create no session when password is wrong', { tag: ['@regression', '@auth'] }, async ({ loginPage, testUser, faker, page, context }) => {
  22 |     await loginPage.login(testUser.email, faker.internet.password({ length: 16 }));
  23 |     await expect(loginPage.loginError).toBeVisible();
  24 |     await expect(page).toHaveURL(LOGIN_URL);
  25 |     expect(hasAuthToken(await context.storageState()), 'no session token should be stored').toBe(false);
  26 |   });
  27 | 
  28 |   test('should block empty fields on the frontend without calling the backend', { tag: ['@regression', '@auth'] }, async ({ loginPage, loginRequests, faker, uniqueKey, page }) => {
  29 |     const credentials = buildUnregisteredCredentials(faker, uniqueKey);
  30 | 
  31 |     await test.step('submit with both fields empty', async () => {
  32 |       await loginPage.login('', '');
  33 |       await expect(loginPage.emailError).toBeVisible();
  34 |       await expect(loginPage.passwordError).toBeVisible();
  35 |     });
  36 | 
  37 |     await test.step('submit with only the email', async () => {
  38 |       await loginPage.login(credentials.email, '');
  39 |       await expect(loginPage.passwordError).toBeVisible();
  40 |       await expect(loginPage.emailError).toBeHidden();
  41 |     });
  42 | 
  43 |     await test.step('submit with only the password', async () => {
  44 |       await loginPage.login('', credentials.password);
  45 |       await expect(loginPage.emailError).toBeVisible();
  46 |       await expect(loginPage.passwordError).toBeHidden();
  47 |     });
  48 | 
  49 |     await expect(page).toHaveURL(LOGIN_URL);
  50 |     expect(loginRequests, 'no login request should reach the backend').toHaveLength(0);
  51 |   });
  52 | 
  53 |   for (const invalidEmail of invalidEmails) {
  54 |     test(`should reject invalid email format "${invalidEmail}" without calling the backend`, { tag: ['@regression', '@auth'] }, async ({ loginPage, loginRequests, faker, page }) => {
  55 |       await loginPage.login(invalidEmail, faker.internet.password({ length: 16 }));
> 56 |       await expect(loginPage.emailError, 'an email-format message should be shown').toBeVisible();
     |                                                                                     ^ Error: an email-format message should be shown
  57 |       await expect(page).toHaveURL(LOGIN_URL);
  58 |       expect(loginRequests, 'no login request should reach the backend').toHaveLength(0);
  59 |     });
  60 |   }
  61 | });
  62 | 
```