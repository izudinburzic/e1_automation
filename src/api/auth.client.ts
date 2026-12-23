import { type APIRequestContext, type APIResponse } from '@playwright/test';
import { type Credentials } from '../utils/env';

/** Successful login response body. */
export interface LoginResponse {
  success: boolean;
  token: string;
  refreshToken: string;
}

/** Path of the candidate login endpoint. */
export const LOGIN_PATH = '/api/candidate/login';

/**
 * Candidate authentication API, used to obtain a token for setup and teardown calls and to test the
 * login endpoint directly.
 */
export class AuthClient {
  constructor(private readonly request: APIRequestContext) {}

  /** Sends a login request with any body and returns the raw response, for negative API tests. */
  async loginRaw(body: Partial<Credentials>): Promise<APIResponse> {
    return this.request.post(LOGIN_PATH, { data: body });
  }

  /** Logs in and returns the JWT access token. Throws with status and body on failure. */
  async login(credentials: Credentials): Promise<string> {
    const response = await this.loginRaw(credentials);
    if (!response.ok()) {
      throw new Error(`API login failed for ${credentials.email}: ${response.status()} ${await response.text()}`);
    }
    const body = (await response.json()) as Partial<LoginResponse>;
    if (typeof body.token !== 'string') {
      throw new Error('API login response did not contain a token.');
    }
    return body.token;
  }
}
