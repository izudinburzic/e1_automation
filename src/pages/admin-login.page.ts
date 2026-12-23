import { BasePage } from './base.page';

/**
 * Page object for the administrator login screen. Only its identity is covered by tests.
 */
export class AdminLoginPage extends BasePage {
  protected readonly path = '/admin-login';

  readonly heading = this.page.getByText('Administration Log In', { exact: true });
}
