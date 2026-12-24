import { type BrowserContext } from '@playwright/test';
import { AdminLoginPage } from '../pages/admin-login.page';
import { DashboardPage } from '../pages/dashboard.page';
import { ForgotPasswordPage } from '../pages/forgot-password.page';
import { LoginPage } from '../pages/login.page';
import { NewTestCasePage } from '../pages/new-test-case.page';
import { TestCasesPage } from '../pages/test-cases.page';
import { InjectedMarkupComponent } from '../pages/components/injected-markup.component';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, type SessionTokens, type StorageState } from '../utils/storage-state';
import { attachMaskedScreenshot, shouldCaptureMaskedScreenshot } from './evidence';
import { networkTest, prepareContext } from './network.fixture';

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
  plantSession: (tokens: SessionTokens) => Promise<void>;
  dialogs: string[];
  injectedMarkup: InjectedMarkupComponent;
}

/**
 * Provides page objects for the default page, and a factory that opens a new browser context from a
 * saved storage state (simulating a browser restart). Contexts it opens are closed in teardown.
 * `plantSession` puts tokens where the app keeps them (any tokens, including forged ones) without a UI
 * login; `dialogs` records and dismisses every browser dialog (alert, confirm) the page opens.
 * For published reports, every page gets a screenshot with personal data masked at the end of the test.
 */
export const pagesTest = networkTest.extend<PageFixtures>({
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

  plantSession: async ({ page }, use) => {
    await use(async (tokens) => {
      await page.goto('/manifest.json', { waitUntil: 'domcontentloaded' });
      await page.evaluate(
        ([accessKey, refreshKey, token, refreshToken]) => {
          localStorage.setItem(accessKey, token);
          localStorage.setItem(refreshKey, refreshToken);
        },
        [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, tokens.token, tokens.refreshToken] as const,
      );
    });
  },

  dialogs: async ({ page }, use) => {
    const messages: string[] = [];
    page.on('dialog', (dialog) => {
      messages.push(`${dialog.type()}: ${dialog.message()}`);
      void dialog.dismiss();
    });
    await use(messages);
  },

  injectedMarkup: async ({ page }, use) => {
    await use(new InjectedMarkupComponent(page));
  },

  openRestoredSession: async ({ browser, contextOptions, blockRealtime, cacheStaticAssets, staticAssetCache }, use, testInfo) => {
    const contexts: BrowserContext[] = [];
    await use(async (state) => {
      const context = await browser.newContext({ ...contextOptions, storageState: state });
      await prepareContext(context, { blockRealtime, cacheStaticAssets, cache: staticAssetCache });
      contexts.push(context);
      const page = await context.newPage();
      return { loginPage: new LoginPage(page), dashboardPage: new DashboardPage(page) };
    });
    if (shouldCaptureMaskedScreenshot(testInfo)) {
      for (const [index, context] of contexts.entries()) {
        for (const page of context.pages()) {
          await attachMaskedScreenshot(page, testInfo, `screenshot-restored-session-${index + 1}`);
        }
      }
    }
    await Promise.all(contexts.map((context) => context.close()));
  },
});
