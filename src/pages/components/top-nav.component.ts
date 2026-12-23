import { type Locator, type Page } from '@playwright/test';

/**
 * Top navigation bar shown on public pages (QASandbox, Login, Admin).
 */
export class TopNavComponent {
  readonly homeLink: Locator;
  readonly loginLink: Locator;
  readonly adminLink: Locator;

  constructor(page: Page) {
    this.homeLink = page.getByRole('link', { name: 'QASandbox', exact: true });
    this.loginLink = page.getByRole('link', { name: 'Login', exact: true });
    this.adminLink = page.getByRole('link', { name: 'Admin', exact: true });
  }
}
