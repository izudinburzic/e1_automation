import { type Locator, type Page } from '@playwright/test';

/**
 * Header of authenticated pages: the page title, optionally wrapped in a back-arrow link. The link's
 * accessible name starts with the arrow icon glyph, so the title is matched with only non-word
 * characters around it.
 */
export class PageHeaderComponent {
  readonly title: Locator;
  readonly backLink: Locator;

  constructor(page: Page, titleText: string) {
    const escaped = titleText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    this.title = page.getByText(titleText, { exact: true });
    this.backLink = page.getByRole('link', { name: new RegExp(`^\\W*${escaped}\\W*$`) });
  }
}
