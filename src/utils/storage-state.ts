import { type BrowserContext } from '@playwright/test';

/** Storage state shape returned by `BrowserContext.storageState()`. */
export type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

/** localStorage keys the app uses to hold the session. */
export const AUTH_TOKEN_KEYS: readonly string[] = ['jwtSandboxToken', 'jwtSandboxRefreshToken'];

/** Returns true when any origin in the state holds a session token. */
export function hasAuthToken(state: StorageState): boolean {
  return state.origins.some((origin) => origin.localStorage.some((item) => AUTH_TOKEN_KEYS.includes(item.name)));
}

/**
 * Returns a copy of the state without session tokens, simulating a user whose session ended
 * while everything else the app stored (for example Remember me data) is kept.
 */
export function withoutAuthTokens(state: StorageState): StorageState {
  return {
    cookies: [...state.cookies],
    origins: state.origins.map((origin) => ({
      ...origin,
      localStorage: origin.localStorage.filter((item) => !AUTH_TOKEN_KEYS.includes(item.name)),
    })),
  };
}
