import { type Locator } from '@playwright/test';
import { BasePage } from './base.page';
import { EditTestCasePage } from './edit-test-case.page';
import { NewTestCasePage } from './new-test-case.page';
import { SideMenuComponent } from './components/side-menu.component';

/**
 * Page object for the Test Case List.
 */
export class TestCasesPage extends BasePage {
  protected readonly path = '/testcases';

  readonly sideMenu = new SideMenuComponent(this.page);
  readonly newTestCaseButton = this.page.getByRole('link', { name: 'New Test Case', exact: true });

  /** Card in the list for the test case with exactly this title. */
  testCaseCard(title: string): Locator {
    return this.page.getByRole('link').filter({ has: this.page.getByText(title, { exact: true }) });
  }

  /** Waits for the list route and the New Test Case button. */
  override async waitForLoaded(): Promise<void> {
    await super.waitForLoaded();
    await this.newTestCaseButton.waitFor({ state: 'visible' });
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
}
