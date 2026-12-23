import { type Locator } from '@playwright/test';
import { BasePage } from './base.page';
import { DashboardPage } from './dashboard.page';
import { FormFieldComponent } from './components/form-field.component';

/**
 * Page object for the candidate login screen.
 */
export class LoginPage extends BasePage {
  protected readonly path = '/login';

  readonly emailInput = this.page.getByPlaceholder('Email', { exact: true });
  readonly passwordInput = this.page.getByPlaceholder('Password', { exact: true });
  readonly loginButton = this.page.getByRole('button', { name: 'Login', exact: true });

  readonly emailError: Locator = new FormFieldComponent(this.page, this.emailInput).validationMessage;
  readonly passwordError: Locator = new FormFieldComponent(this.page, this.passwordInput).validationMessage;
  // LOCATOR-FALLBACK: the server-side login error is rendered on a hidden "hash" input's field, which has no accessible name
  readonly loginError: Locator = new FormFieldComponent(this.page, this.page.locator('input[name="hash"]')).validationMessage;

  /** Fills the credentials and submits. Returns the dashboard the user lands on when they are accepted. */
  async login(email: string, password: string): Promise<DashboardPage> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
    return new DashboardPage(this.page);
  }
}
