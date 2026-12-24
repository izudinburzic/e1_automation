import { type Locator, type Page } from '@playwright/test';

/**
 * The app's confirmation dialog (used for Logout and Remove). It has no dialog role and its buttons
 * are plain elements without the button role, so the buttons are found by their text inside it.
 */
export class ConfirmDialogComponent {
  readonly root: Locator;
  readonly title: Locator;
  readonly message: Locator;
  readonly cancelButton: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page, confirmLabel: string) {
    // LOCATOR-FALLBACK: the dialog has no role or accessible name; its container class is the only stable hook
    this.root = page.locator('.confirmation-dialog');
    // LOCATOR-FALLBACK: title and message are unlabelled divs; their classes name the parts
    this.title = this.root.locator('.confirmation-dialog--title');
    // LOCATOR-FALLBACK: see title
    this.message = this.root.locator('.confirmation-dialog--message');
    this.cancelButton = this.root.getByText('Cancel', { exact: true });
    this.confirmButton = this.root.getByText(confirmLabel, { exact: true });
  }

  /** Confirms the action. */
  async confirm(): Promise<void> {
    await this.confirmButton.click();
  }

  /** Closes the dialog without acting. */
  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
