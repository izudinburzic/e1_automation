import { type TestCase } from '../data/factories/test-case.factory';
import { BasePage } from './base.page';
import { PageHeaderComponent } from './components/page-header.component';
import { TestCaseFormComponent } from './components/test-case-form.component';
import { TestCasesPage } from './test-cases.page';

/**
 * Page object for the New Test Case form.
 */
export class NewTestCasePage extends BasePage {
  protected readonly path = '/new-testcase';

  readonly header = new PageHeaderComponent(this.page, 'New Test Case');
  readonly form = new TestCaseFormComponent(this.page);

  /** Waits for the form route and the Title input. */
  override async waitForLoaded(): Promise<void> {
    await super.waitForLoaded();
    await this.form.titleInput.waitFor({ state: 'visible' });
  }

  /** Fills the whole form and submits it, returning the Test Case List the app redirects to. */
  async createTestCase(testCase: TestCase): Promise<TestCasesPage> {
    await this.form.fill(testCase);
    await this.form.submit();
    return new TestCasesPage(this.page);
  }

  /** Fills only the given fields and submits, for validation scenarios. */
  async submitPartial(data: Partial<TestCase>): Promise<void> {
    await this.form.fill(data);
    await this.form.submit();
  }

  /** Presses Enter in the Title field. */
  async pressEnterInTitle(): Promise<void> {
    await this.form.titleInput.press('Enter');
  }

  /** Presses Enter in the first test step field. */
  async pressEnterInFirstStep(): Promise<void> {
    await this.form.stepInput(0).press('Enter');
  }

  /** Leaves the form with the back arrow. */
  async goBack(): Promise<TestCasesPage> {
    await this.header.backLink.click();
    return new TestCasesPage(this.page);
  }
}
