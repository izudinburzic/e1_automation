import { test as base } from '@playwright/test';
import { DashboardPage } from '../pages/dashboard.page';
import { LoginPage } from '../pages/login.page';
import { NewTestCasePage } from '../pages/new-test-case.page';
import { TestCasesPage } from '../pages/test-cases.page';
import { attachMaskedScreenshot, shouldCaptureMaskedScreenshot } from './evidence';

/** Page object fixtures. */
export interface PageFixtures {
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  testCasesPage: TestCasesPage;
  newTestCasePage: NewTestCasePage;
}

/**
 * Provides page objects for the default page. For published reports, the page gets a screenshot
 * with personal data masked at the end of the test.
 */
export const pagesTest = base.extend<PageFixtures>({
  page: async ({ page }, use, testInfo) => {
    await use(page);
    if (shouldCaptureMaskedScreenshot(testInfo)) {
      await attachMaskedScreenshot(page, testInfo, 'screenshot');
    }
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  testCasesPage: async ({ page }, use) => {
    await use(new TestCasesPage(page));
  },

  newTestCasePage: async ({ page }, use) => {
    await use(new NewTestCasePage(page));
  },
});
