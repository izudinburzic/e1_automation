import { test as setup, expect } from '../src/fixtures';
import { AUTH_FILE } from '../src/utils/paths';

setup('authenticate as candidate', async ({ loginPage, testUser, page }) => {
  await loginPage.goto();
  const dashboard = await loginPage.login(testUser.email, testUser.password);
  await dashboard.waitForLoaded();
  await expect(dashboard.sideMenu.testCasesLink).toBeVisible();
  await page.context().storageState({ path: AUTH_FILE });
});
