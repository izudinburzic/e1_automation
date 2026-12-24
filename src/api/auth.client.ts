import { type APIResponse } from '@playwright/test';
import { type Credentials } from '../utils/env';
import { type SessionTokens } from '../utils/storage-state';
import { BaseClient } from './base.client';

/** Successful login or refresh response body. */
export interface LoginResponse extends SessionTokens {
  success: boolean;
}

/** Path of the candidate login endpoint. */
export const LOGIN_PATH = '/api/candidate/login';

/** Path of the token refresh endpoint. */
export const REFRESH_PATH = '/api/token';

/** Returns the tokens from a login or refresh body, or throws when they are missing. */
function tokensFrom(body: unknown, action: string): SessionTokens {
  const { token, refreshToken } = (body ?? {}) as Partial<LoginResponse>;
  if (typeof token !== 'string' || typeof refreshToken !== 'string') {
    throw new Error(`${action} response did not contain token and refreshToken.`);
  }
  return { token, refreshToken };
}

/**
 * Candidate authentication API: login and token refresh. Used to get tokens for setup and to test
 * the endpoints directly.
 */
export class AuthClient extends BaseClient {
  /** Sends a login request with any body and returns the raw response, for negative API tests. */
  async loginRaw(body: Partial<Credentials>): Promise<APIResponse> {
    return this.send('POST', LOGIN_PATH, { data: body });
  }

  /** Logs in and returns the access and refresh tokens. Throws with status and body on failure. */
  async login(credentials: Credentials): Promise<SessionTokens> {
    const response = await this.loginRaw(credentials);
    await this.ensureOk(response, 'API login');
    return tokensFrom(await response.json(), 'API login');
  }

  /** Sends a refresh request with any body and returns the raw response, for negative API tests. */
  async refreshRaw(body: unknown): Promise<APIResponse> {
    return this.send('POST', REFRESH_PATH, { data: body });
  }

  /** Exchanges a refresh token for new tokens. Throws with status and body on failure. */
  async refresh(refreshToken: string): Promise<SessionTokens> {
    const response = await this.refreshRaw({ refreshToken });
    await this.ensureOk(response, 'Token refresh');
    return tokensFrom(await response.json(), 'Token refresh');
  }
}
