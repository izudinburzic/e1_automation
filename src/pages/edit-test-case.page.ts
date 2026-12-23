import { BasePage } from './base.page';
import { PageHeaderComponent } from './components/page-header.component';
import { TestCaseFormComponent } from './components/test-case-form.component';

/**
 * Page object for viewing and editing a saved test case (`/edit-testcase/:id`).
 */
export class EditTestCasePage extends BasePage {
  protected readonly path = '/edit-testcase';

  readonly header = new PageHeaderComponent(this.page, 'Edit Test Case');
  readonly form = new TestCaseFormComponent(this.page);

  /** Waits for an edit route and the populated Title input. */
  override async waitForLoaded(): Promise<void> {
    await this.page.waitForURL((url) => url.pathname.startsWith(`${this.path}/`));
    await this.form.titleInput.waitFor({ state: 'visible' });
  }
}
