import { type Page, type TestInfo } from '@playwright/test';
import { PersonalDataComponent } from '../pages/components/personal-data.component';
import { env } from '../utils/env';

/** True when this test needs a masked screenshot: public report, and evidence mode or a failure. */
export function shouldCaptureMaskedScreenshot(testInfo: TestInfo): boolean {
  return env.publicReport && (env.evidence || testInfo.status !== testInfo.expectedStatus);
}

/**
 * Attaches a screenshot of the page with personal data blacked out. Used instead of Playwright's
 * built-in screenshots when the report is published (PUBLIC_REPORT), because those cannot mask.
 */
export async function attachMaskedScreenshot(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (page.isClosed()) return;
  const masks = new PersonalDataComponent(page, env.sensitiveValues).areas;
  const body = await page.screenshot({ mask: masks, maskColor: '#000000', animations: 'disabled' });
  await testInfo.attach(name, { body, contentType: 'image/png' });
}
