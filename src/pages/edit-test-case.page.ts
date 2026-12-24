import { type TestCase } from '../data/factories/test-case.factory';
import { BasePage } from './base.page';
import { ConfirmDialogComponent } from './components/confirm-dialog.component';
import { PageHeaderComponent } from './components/page-header.component';
import { TestCaseFormComponent } from './components/test-case-form.component';
import { TestCasesPage } from './test-cases.page';

/**
 * Page object for viewing and editing a saved test case (`/edit-testcase/:id`).
 */
export class EditTestCasePage extends BasePage {
  protected readonly path = '/edit-testcase';

  readonly header = new PageHeaderComponent(this.page, 'Edit Test Case');
  readonly form = new TestCaseFormComponent(this.page);
  // LOCATOR-FALLBACK: the delete button holds only a trash icon and has no accessible name
  readonly deleteButton = this.page.locator('button.btn-danger');
  readonly removeDialog = new ConfirmDialogComponent(this.page, 'Remove');

  /** Waits for an edit route and the populated Title input. */
  override async waitForLoaded(): Promise<void> {
    await this.page.waitForURL((url) => url.pathname.startsWith(`${this.path}/`));
    await this.form.titleInput.waitFor({ state: 'visible' });
  }

  /** Replaces the given fields, submits, and returns the Test Case List the app redirects to. */
  async updateTestCase(changes: Partial<TestCase>): Promise<TestCasesPage> {
    await this.form.fill(changes);
    await this.form.submit();
    return new TestCasesPage(this.page);
  }

  /** Clicks the delete button and returns the confirmation dialog, without confirming. */
  async openRemoveDialog(): Promise<ConfirmDialogComponent> {
    await this.deleteButton.click();
    return this.removeDialog;
  }

  /** Deletes the test case, confirming the dialog, and returns the Test Case List. */
  async deleteTestCase(): Promise<TestCasesPage> {
    await this.openRemoveDialog();
    await this.removeDialog.confirm();
    return new TestCasesPage(this.page);
  }
}
