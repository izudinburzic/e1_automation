import { type Locator } from '@playwright/test';
import { AdminLoginPage } from './admin-login.page';
import { BasePage } from './base.page';
import { DashboardPage } from './dashboard.page';
import { ForgotPasswordPage } from './forgot-password.page';
import { FormFieldComponent } from './components/form-field.component';
import { SwitchComponent } from './components/switch.component';
import { TopNavComponent } from './components/top-nav.component';

/**
 * Page object for the candidate login screen.
 */
export class LoginPage extends BasePage {
  protected readonly path = '/login';

  readonly topNav = new TopNavComponent(this.page);
  readonly heading = this.page.getByText('Log In', { exact: true });
  readonly emailInput = this.page.getByPlaceholder('Email', { exact: true });
  readonly passwordInput = this.page.getByPlaceholder('Password', { exact: true });
  readonly emailLabel = this.page.getByText('Email', { exact: true });
  readonly passwordLabel = this.page.getByText('Password', { exact: true });
  readonly rememberMe = new SwitchComponent(this.page, 'Remember me');
  readonly loginButton = this.page.getByRole('button', { name: 'Login', exact: true });
  readonly forgotPasswordLink = this.page.getByRole('link', { name: 'Forgot Password', exact: true });

  readonly emailField = new FormFieldComponent(this.page, this.emailInput);
  readonly passwordField = new FormFieldComponent(this.page, this.passwordInput);
  readonly emailError: Locator = this.emailField.validationMessage;
  readonly passwordError: Locator = this.passwordField.validationMessage;
  // LOCATOR-FALLBACK: the server-side login error is rendered on a hidden "hash" input's field, which has no accessible name
  readonly loginError: Locator = new FormFieldComponent(this.page, this.page.locator('input[name="hash"]')).validationMessage;

  /**
   * Fills the credentials, sets Remember me, and submits. Returns the dashboard the user lands on
   * when the credentials are accepted.
   */
  async login(email: string, password: string, options: { rememberMe?: boolean } = {}): Promise<DashboardPage> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    if (options.rememberMe !== undefined) {
      await this.rememberMe.set(options.rememberMe);
    }
    await this.loginButton.click();
    return new DashboardPage(this.page);
  }

  /** Opens the Forgot Password page from the login form. */
  async openForgotPassword(): Promise<ForgotPasswordPage> {
    await this.forgotPasswordLink.click();
    return new ForgotPasswordPage(this.page);
  }

  /** Opens the administrator login page from the top menu. */
  async openAdminLogin(): Promise<AdminLoginPage> {
    await this.topNav.adminLink.click();
    return new AdminLoginPage(this.page);
  }

  /** Follows the Login link in the top menu. */
  async openLoginFromTopMenu(): Promise<LoginPage> {
    await this.topNav.loginLink.click();
    return new LoginPage(this.page);
  }
}
