import { type Locator, type Page } from '@playwright/test';
import { escapeRegExp } from '../../utils/redact';

/**
 * Areas of any page that can show personal data of the test account, for masking in screenshots:
 * text containing a sensitive value (for example the login error that repeats the email), email
 * inputs (pre-filled by Remember me) and the dashboard profile card (shows the account holder's name).
 */
export class PersonalDataComponent {
  readonly areas: Locator[];

  constructor(page: Page, sensitiveValues: readonly string[]) {
    const textMatches = sensitiveValues.map((value) => page.getByText(new RegExp(escapeRegExp(value), 'i')));
    this.areas = [
      ...textMatches,
      page.getByRole('textbox', { name: 'Email' }),
      page.getByRole('link').filter({ hasText: 'You can update your profile here' }),
    ];
  }
}
