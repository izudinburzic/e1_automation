import { BasePage } from './base.page';

/**
 * Page object for the candidate Forgot Password screen. Only its identity is covered by tests.
 */
export class ForgotPasswordPage extends BasePage {
  protected readonly path = '/forgot-password';

  readonly heading = this.page.getByText('Forgot Password', { exact: true });
  readonly instructions = this.page.getByText('Enter your email to receive instructions', { exact: true });
}
