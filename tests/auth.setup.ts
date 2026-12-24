import { test as setup, expect } from '../src/fixtures';
import { defined } from '../src/utils/defined';
import { secondsUntilExpiry } from '../src/utils/jwt';
import { AUTH_FILE } from '../src/utils/paths';
import { buildSessionState, saveStorageState } from '../src/utils/storage-state';

setup('store a session from an API login', async ({ authClient, testUser, baseURL }) => {
  const tokens = await setup.step('log in through the API', () => authClient.login(testUser));

  expect(secondsUntilExpiry(tokens.token), 'the access token should not be expired').toBeGreaterThan(0);

  await setup.step('save the tokens where the app keeps them', () => {
    saveStorageState(AUTH_FILE, buildSessionState(defined(baseURL, 'a configured baseURL'), tokens));
  });
});
