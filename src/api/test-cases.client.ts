import { type APIRequestContext, type APIResponse } from '@playwright/test';
import { type TestCase } from '../data/factories/test-case.factory';

/** Path of the candidate test case collection. */
export const TEST_CASES_PATH = '/api/candidate/testcases';

/** Test step as stored by the API. */
export interface TestStepRecord {
  id: number;
  value: string;
}

/** Test case as returned by the API. */
export interface TestCaseRecord {
  id: number;
  title: string;
  description: string;
  expected_result: string;
  automated: boolean;
  test_steps: TestStepRecord[];
}

/** Request body accepted by the create endpoint. */
export interface TestCasePayload {
  title: string;
  description: string;
  expected_result: string;
  test_steps: { id: number; value: string }[];
  automated: boolean;
}

/** Maps a factory test case to the API request body. */
export function toTestCasePayload(testCase: TestCase): TestCasePayload {
  return {
    title: testCase.title,
    description: testCase.description,
    expected_result: testCase.expectedResult,
    test_steps: testCase.steps.map((value, index) => ({ id: index + 1, value })),
    automated: testCase.automated,
  };
}

/**
 * Candidate test case API, used for test data setup and cleanup and for API tests. Without a token it
 * sends unauthenticated requests.
 */
export class TestCasesClient {
  constructor(
    private readonly request: APIRequestContext,
    private readonly token?: string,
  ) {}

  private get headers(): Record<string, string> {
    return this.token ? { Authorization: `Bearer ${this.token}` } : {};
  }

  /** Throws with action, status, and body when a setup call fails. */
  private async ensureOk(response: APIResponse, action: string): Promise<void> {
    if (!response.ok()) {
      throw new Error(`Test case API ${action} failed: ${response.status()} ${await response.text()}`);
    }
  }

  /** Raw list request, for API tests. */
  async listRaw(): Promise<APIResponse> {
    return this.request.get(TEST_CASES_PATH, { headers: this.headers });
  }

  /** Raw create request with any body, for API tests. */
  async createRaw(payload: Partial<TestCasePayload>): Promise<APIResponse> {
    return this.request.post(TEST_CASES_PATH, { headers: this.headers, data: payload });
  }

  /** Raw single-item request, for API tests. */
  async getRaw(id: number): Promise<APIResponse> {
    return this.request.get(`${TEST_CASES_PATH}/${id}`, { headers: this.headers });
  }

  /** Returns all test cases of the authenticated candidate. */
  async list(): Promise<TestCaseRecord[]> {
    const response = await this.listRaw();
    await this.ensureOk(response, 'list');
    const body: unknown = await response.json();
    if (!Array.isArray(body)) {
      throw new Error(`Test case API list returned an unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    }
    return body as TestCaseRecord[];
  }

  /** Creates a test case and returns the created record. */
  async create(testCase: TestCase): Promise<TestCaseRecord> {
    const response = await this.createRaw(toTestCasePayload(testCase));
    await this.ensureOk(response, 'create');
    const created = (await this.list()).find((record) => record.title === testCase.title);
    if (!created) {
      throw new Error(`Test case "${testCase.title}" was created but is not returned by the list endpoint.`);
    }
    return created;
  }

  /** Deletes a test case by id. */
  async delete(id: number): Promise<void> {
    const response = await this.request.delete(`${TEST_CASES_PATH}/${id}`, { headers: this.headers });
    await this.ensureOk(response, `delete ${id}`);
  }

  /** Deletes every test case with exactly this title. Returns how many were removed. */
  async deleteByTitle(title: string): Promise<number> {
    const matches = (await this.list()).filter((record) => record.title === title);
    for (const record of matches) {
      await this.delete(record.id);
    }
    return matches.length;
  }
}
