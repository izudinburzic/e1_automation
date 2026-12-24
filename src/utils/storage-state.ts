import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { type BrowserContext } from '@playwright/test';

/** Storage state shape returned by `BrowserContext.storageState()`. */
export type StorageState = Awaited<ReturnType<BrowserContext['storageState']>>;

/** Access and refresh token pair returned by the login and refresh endpoints. */
export interface SessionTokens {
  token: string;
  refreshToken: string;
}

/** localStorage key of the access token. */
export const ACCESS_TOKEN_KEY = 'jwtSandboxToken';

/** localStorage key of the refresh token. */
export const REFRESH_TOKEN_KEY = 'jwtSandboxRefreshToken';

/** localStorage keys the app uses to hold the session. */
export const AUTH_TOKEN_KEYS: readonly string[] = [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY];

/** Returns true when any origin in the state holds a session token. */
export function hasAuthToken(state: StorageState): boolean {
  return state.origins.some((origin) => origin.localStorage.some((item) => AUTH_TOKEN_KEYS.includes(item.name)));
}

/** Returns the stored session tokens for the origin, or `undefined` when either is missing. */
export function readSessionTokens(state: StorageState, origin: string): SessionTokens | undefined {
  const items = state.origins.find((entry) => entry.origin === new URL(origin).origin)?.localStorage ?? [];
  const token = items.find((item) => item.name === ACCESS_TOKEN_KEY)?.value;
  const refreshToken = items.find((item) => item.name === REFRESH_TOKEN_KEY)?.value;
  return token !== undefined && refreshToken !== undefined ? { token, refreshToken } : undefined;
}

/**
 * Builds a storage state that is logged in, holding the tokens where the app keeps them. Used to
 * skip the UI login: a browser context created from it opens protected pages directly.
 */
export function buildSessionState(baseURL: string, tokens: SessionTokens): StorageState {
  return {
    cookies: [],
    origins: [
      {
        origin: new URL(baseURL).origin,
        localStorage: [
          { name: ACCESS_TOKEN_KEY, value: tokens.token },
          { name: REFRESH_TOKEN_KEY, value: tokens.refreshToken },
        ],
      },
    ],
  };
}

/** Writes a storage state file, creating its directory. */
export function saveStorageState(path: string, state: StorageState): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(state, null, 2), 'utf8');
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
