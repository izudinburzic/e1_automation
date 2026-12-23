import { test as base, type BrowserContext } from '@playwright/test';
import { AdminLoginPage } from '../pages/admin-login.page';
import { DashboardPage } from '../pages/dashboard.page';
import { ForgotPasswordPage } from '../pages/forgot-password.page';
import { LoginPage } from '../pages/login.page';
import { NewTestCasePage } from '../pages/new-test-case.page';
import { TestCasesPage } from '../pages/test-cases.page';
import { type StorageState } from '../utils/storage-state';

/** Page objects bound to a fresh browser context restored from a storage state. */
export interface RestoredSession {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
}

/** Page object fixtures. */
export interface PageFixtures {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  forgotPasswordPage: ForgotPasswordPage;
  adminLoginPage: AdminLoginPage;
  testCasesPage: TestCasesPage;
  newTestCasePage: NewTestCasePage;
  openRestoredSession: (state: StorageState) => Promise<RestoredSession>;
}

/**
 * Provides page objects for the default page, and a factory that opens a new browser context from a
 * saved storage state (simulating a browser restart). Contexts it opens are closed in teardown.
 */
export const pagesTest = base.extend<PageFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  forgotPasswordPage: async ({ page }, use) => {
    await use(new ForgotPasswordPage(page));
  },

  adminLoginPage: async ({ page }, use) => {
    await use(new AdminLoginPage(page));
  },

  testCasesPage: async ({ page }, use) => {
    await use(new TestCasesPage(page));
  },

  newTestCasePage: async ({ page }, use) => {
    await use(new NewTestCasePage(page));
  },

  openRestoredSession: async ({ browser, contextOptions }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (state) => {
      const context = await browser.newContext({ ...contextOptions, storageState: state });
      contexts.push(context);
      const page = await context.newPage();
      return { loginPage: new LoginPage(page), dashboardPage: new DashboardPage(page) };
    });
    await Promise.all(contexts.map((context) => context.close()));
  },
});
