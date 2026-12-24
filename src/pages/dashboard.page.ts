import { BasePage } from './base.page';
import { SideMenuComponent } from './components/side-menu.component';
import { TestCasesPage } from './test-cases.page';

/** Path of the endpoint the dashboard loads its data from. */
const DASHBOARD_ENDPOINT = '/api/candidate/dashboard';

/**
 * Page object for the candidate dashboard shown after login.
 */
export class DashboardPage extends BasePage {
  protected readonly path = '/dashboard';

  readonly sideMenu = new SideMenuComponent(this.page);

  /** Opens the dashboard and waits until its data has been received from the API (up to `timeout` ms when given). */
  async gotoAndWaitForData(options: { timeout?: number } = {}): Promise<void> {
    const dataLoaded = this.page.waitForResponse((response) => new URL(response.url()).pathname === DASHBOARD_ENDPOINT, options);
    await this.goto();
    await dataLoaded;
    await this.waitForLoaded();
  }

  /** Opens the Test Case List from the side menu. */
  async openTestCases(): Promise<TestCasesPage> {
    await this.sideMenu.testCasesLink.click();
    return new TestCasesPage(this.page);
  }
}
