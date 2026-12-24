import { type Locator, type Page } from '@playwright/test';

/**
 * A form field and the validation message rendered for it. The app nests the message inside the
 * field's caption label, which is not associated with the input.
 */
export class FormFieldComponent {
  readonly container: Locator;
  readonly validationMessage: Locator;

  constructor(
    page: Page,
    readonly input: Locator,
  ) {
    // LOCATOR-FALLBACK: validation text has no role or association to its input; it is scoped to the field container
    this.container = page.locator('.form-element').filter({ has: input });
    // LOCATOR-FALLBACK: see container; the message label has only a class
    this.validationMessage = this.container.locator('label.form-element--validation');
  }
}
