import { type Locator, type Page } from '@playwright/test';

/**
 * Elements that would exist only if the app rendered injection payloads from
 * `src/data/static/injection-payloads.json` as HTML instead of text.
 */
export class InjectedMarkupComponent {
  readonly elements: Locator;

  constructor(page: Page) {
    // LOCATOR-FALLBACK: payload elements are identified by the attributes the payloads set; they have no role or text
    this.elements = page.locator('img[src="x"], b:text-is("bold")');
  }
}
