import { test as base, type Request } from '@playwright/test';
import { LOGIN_PATH } from '../api/auth.client';

/** Network observation fixtures. */
export interface NetworkFixtures {
  loginRequests: Request[];
}

/**
 * Records every request the page sends to the login endpoint, so tests can verify that frontend
 * validation blocks the backend call.
 */
export const networkTest = base.extend<NetworkFixtures>({
  loginRequests: async ({ page }, use, testInfo) => {
    const requests: Request[] = [];
    const onRequest = (request: Request): void => {
      if (new URL(request.url()).pathname === LOGIN_PATH) requests.push(request);
    };
    page.on('request', onRequest);
    await use(requests);
    page.off('request', onRequest);
    if (requests.length > 0) {
      const summary = requests.map((request) => `${request.method()} ${request.url()}`).join('\n');
      await testInfo.attach('login-requests', { body: summary, contentType: 'text/plain' });
    }
  },
});
