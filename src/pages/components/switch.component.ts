import { type Locator, type Page } from '@playwright/test';

/**
 * Labelled on/off switch (react-switch). The native checkbox is visually hidden and covered by the
 * switch graphic, so toggling clicks the wrapping label while state is read from the checkbox.
 */
export class SwitchComponent {
  readonly root: Locator;
  readonly input: Locator;
  readonly label: Locator;
  private readonly toggleTarget: Locator;

  constructor(page: Page, labelText: string) {
    // LOCATOR-FALLBACK: the switch has no accessible name; its text label is a sibling, not associated with the input
    this.root = page.locator('.switch-element').filter({ has: page.getByText(labelText, { exact: true }) });
    this.input = this.root.getByRole('switch');
    this.label = this.root.getByText(labelText, { exact: true });
    // LOCATOR-FALLBACK: the visible switch graphic intercepts clicks on the hidden checkbox; its wrapping label is the click target
    this.toggleTarget = this.root.locator('label.switch');
  }

  /** Turns the switch on or off; does nothing if it is already in the requested state. */
  async set(on: boolean): Promise<void> {
    if ((await this.input.isChecked()) !== on) {
      await this.toggleTarget.click();
    }
  }
}
