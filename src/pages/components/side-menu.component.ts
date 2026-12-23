import { type Locator, type Page } from '@playwright/test';

/**
 * Left-hand menu shown to authenticated candidates. Each item's accessible name ends with an icon
 * glyph, so names are matched as the label followed only by non-word characters.
 */
export class SideMenuComponent {
  readonly dashboardLink: Locator;
  readonly testCasesLink: Locator;
  readonly logoutLink: Locator;

  constructor(page: Page) {
    this.dashboardLink = page.getByRole('link', { name: /^Dashboard\W*$/ });
    this.testCasesLink = page.getByRole('link', { name: /^Test Cases\W*$/ });
    this.logoutLink = page.getByRole('link', { name: 'Logout', exact: true });
  }
}
