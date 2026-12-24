import { type Page } from '@playwright/test';

/**
 * Base class for all page objects. Provides navigation to the page's route and a readiness wait.
 */
export abstract class BasePage {
  protected abstract readonly path: string;

  constructor(protected readonly page: Page) {}

  /**
   * Navigates to this page's route relative to `baseURL`. Waits for DOMContentLoaded, not `load`: the
   * app's own scripts have run by then, while `load` also waits for third-party fonts and CDN scripts
   * that can stall for many seconds. Page objects then wait for their own elements.
   */
  async goto(): Promise<void> {
    await this.page.goto(this.path, { waitUntil: 'domcontentloaded' });
  }

  /** Waits until the browser is on this page's route. */
  async waitForLoaded(): Promise<void> {
    await this.page.waitForURL((url) => url.pathname === this.path);
  }
}
