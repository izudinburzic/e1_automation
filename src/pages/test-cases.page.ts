import { type Locator } from '@playwright/test';
import { BasePage } from './base.page';
import { ConfirmDialogComponent } from './components/confirm-dialog.component';
import { SideMenuComponent } from './components/side-menu.component';
import { EditTestCasePage } from './edit-test-case.page';
import { LoginPage } from './login.page';
import { NewTestCasePage } from './new-test-case.page';

/**
 * Page object for the Test Case List. Each test case is a card (a link to its edit page) showing the
 * title, description, expected result, Automated and the number of steps.
 */
export class TestCasesPage extends BasePage {
  protected readonly path = '/testcases';

  readonly sideMenu = new SideMenuComponent(this.page);
  readonly newTestCaseButton = this.page.getByRole('link', { name: 'New Test Case', exact: true });
  readonly testCaseCards = this.page.getByRole('link').filter({ hasText: 'Steps:' });
  // LOCATOR-FALLBACK: the card title is an unlabelled div inside the card link; its class is the only hook
  readonly testCaseCardTitles = this.testCaseCards.locator('.preview-card-title-value');
  readonly logoutDialog = new ConfirmDialogComponent(this.page, 'Logout');

  /** Card in the list for the test case with exactly this title. */
  testCaseCard(title: string): Locator {
    return this.page.getByRole('link').filter({ has: this.page.getByText(title, { exact: true }) });
  }

  /** Toast shown after a test case is saved, updated or removed. */
  notification(text: string): Locator {
    return this.page.getByRole('alert').filter({ hasText: text });
  }

  /** Waits for the list route and the New Test Case button. */
  override async waitForLoaded(): Promise<void> {
    await super.waitForLoaded();
    await this.newTestCaseButton.waitFor({ state: 'visible' });
  }

  /**
   * Opens the list and waits until its cards are rendered. Waits for the cards rather than the API
   * response, because Firefox may answer a repeated list request from its cache without a response event.
   * Waits up to `timeout` ms for the cards when given.
   */
  async gotoAndWaitForData(options: { timeout?: number } = {}): Promise<void> {
    await this.goto();
    await this.waitForLoaded();
    await this.testCaseCards.first().waitFor({ state: 'visible', ...options });
  }

  /**
   * Reloads the list the way a user would: Dashboard, then Test Cases in the side menu. Used instead of
   * navigating to the same URL again, which in Firefox can abort the list request and leave the list empty.
   */
  async reopenFromMenu(): Promise<void> {
    await this.sideMenu.dashboardLink.click();
    await this.page.waitForURL((url) => url.pathname === '/dashboard');
    await this.sideMenu.testCasesLink.click();
    await this.waitForLoaded();
    await this.testCaseCards.first().waitFor({ state: 'visible' });
  }

  /** Opens the New Test Case form. */
  async openNewTestCase(): Promise<NewTestCasePage> {
    await this.newTestCaseButton.click();
    return new NewTestCasePage(this.page);
  }

  /** Opens a saved test case by its title. */
  async openTestCase(title: string): Promise<EditTestCasePage> {
    await this.testCaseCard(title).click();
    return new EditTestCasePage(this.page);
  }

  /** Clicks Logout and returns the confirmation dialog, without confirming. */
  async openLogoutDialog(): Promise<ConfirmDialogComponent> {
    await this.sideMenu.logoutLink.click();
    return this.logoutDialog;
  }

  /** Logs out, confirming the dialog, and returns the login page. */
  async logout(): Promise<LoginPage> {
    await this.openLogoutDialog();
    await this.logoutDialog.confirm();
    return new LoginPage(this.page);
  }
}
