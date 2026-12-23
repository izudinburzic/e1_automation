import { BasePage } from './base.page';
import { SideMenuComponent } from './components/side-menu.component';
import { TestCasesPage } from './test-cases.page';

/**
 * Page object for the candidate dashboard shown after login.
 */
export class DashboardPage extends BasePage {
  protected readonly path = '/dashboard';

  readonly sideMenu = new SideMenuComponent(this.page);

  /** Opens the Test Case List from the side menu. */
  async openTestCases(): Promise<TestCasesPage> {
    await this.sideMenu.testCasesLink.click();
    return new TestCasesPage(this.page);
  }
}
