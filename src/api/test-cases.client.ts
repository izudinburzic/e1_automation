import { type APIResponse } from '@playwright/test';
import { type TestCase } from '../data/factories/test-case.factory';
import { BaseClient } from './base.client';

/** Path of the candidate test case collection. */
export const TEST_CASES_PATH = '/api/candidate/testcases';

/** Test step as stored by the API. */
export interface TestStepRecord {
  id: number;
  testcase_id: number;
  value: string;
}

/** Test case as returned by the API. */
export interface TestCaseRecord {
  id: number;
  candidate_id: number;
  candidate_scenario_id: number;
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

/** Request body the app sends to the update endpoint. */
export interface TestCaseUpdatePayload extends TestCasePayload {
  testcaseId: number;
  candidate_scenario_id: number;
}

/** Options for raw requests. */
export interface RawOptions {
  /** Request timeout in ms. */
  timeout?: number;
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
 * Builds the update body the app sends: the record's ids, with the changed fields applied. Steps
 * keep the ids of the existing steps in order; extra steps get new ids.
 */
export function toUpdatePayload(record: TestCaseRecord, changes: Partial<TestCase>): TestCaseUpdatePayload {
  const steps = changes.steps ?? record.test_steps.map((step) => step.value);
  return {
    testcaseId: record.id,
    candidate_scenario_id: record.candidate_scenario_id,
    title: changes.title ?? record.title,
    description: changes.description ?? record.description,
    expected_result: changes.expectedResult ?? record.expected_result,
    automated: changes.automated ?? record.automated,
    test_steps: steps.map((value, index) => ({ id: record.test_steps[index]?.id ?? index + 1, value })),
  };
}

/** Maps an API record back to the factory shape, for comparison with what a test entered. */
export function toTestCase(record: TestCaseRecord): TestCase {
  return {
    title: record.title,
    description: record.description,
    expectedResult: record.expected_result,
    steps: record.test_steps.map((step) => step.value),
    automated: record.automated,
  };
}

/**
 * Candidate test case API, used for test data setup and cleanup, backend verification, and API
 * tests. Without an Authorization value it sends unauthenticated requests.
 */
export class TestCasesClient extends BaseClient {
  /** Raw list request. */
  async listRaw(options: RawOptions = {}): Promise<APIResponse> {
    return this.send('GET', TEST_CASES_PATH, options);
  }

  /** Raw create request with any body. */
  async createRaw(payload: unknown, options: RawOptions = {}): Promise<APIResponse> {
    return this.send('POST', TEST_CASES_PATH, { ...options, data: payload });
  }

  /** Raw single-item request; the id may be any text, for invalid-id tests. */
  async getRaw(id: number | string, options: RawOptions = {}): Promise<APIResponse> {
    return this.send('GET', `${TEST_CASES_PATH}/${id}`, options);
  }

  /** Raw update request with any body. */
  async updateRaw(id: number | string, payload: unknown, options: RawOptions = {}): Promise<APIResponse> {
    return this.send('PUT', `${TEST_CASES_PATH}/${id}`, { ...options, data: payload });
  }

  /** Raw delete request. */
  async deleteRaw(id: number | string, options: RawOptions = {}): Promise<APIResponse> {
    return this.send('DELETE', `${TEST_CASES_PATH}/${id}`, options);
  }

  /** Returns all test cases of the authenticated candidate. */
  async list(): Promise<TestCaseRecord[]> {
    const response = await this.listRaw();
    await this.ensureOk(response, 'Test case API list');
    const body: unknown = await response.json();
    if (!Array.isArray(body)) {
      throw new Error(`Test case API list returned an unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    }
    return body as TestCaseRecord[];
  }

  /** Returns the test cases whose title starts with the prefix. */
  async listByPrefix(prefix: string): Promise<TestCaseRecord[]> {
    return (await this.list()).filter((record) => record.title.startsWith(prefix));
  }

  /** Returns one test case by id. */
  async get(id: number): Promise<TestCaseRecord> {
    const response = await this.getRaw(id);
    await this.ensureOk(response, `Test case API get ${id}`);
    return (await response.json()) as TestCaseRecord;
  }

  /** Creates a test case and returns the created record. */
  async create(testCase: TestCase): Promise<TestCaseRecord> {
    const response = await this.createRaw(toTestCasePayload(testCase));
    await this.ensureOk(response, 'Test case API create');
    const created = (await this.list()).find((record) => record.title === testCase.title);
    if (!created) {
      throw new Error(`Test case "${testCase.title}" was created but is not returned by the list endpoint.`);
    }
    return created;
  }

  /** Updates a test case with the body the app sends, and returns the stored record. */
  async update(record: TestCaseRecord, changes: Partial<TestCase>): Promise<TestCaseRecord> {
    const response = await this.updateRaw(record.id, toUpdatePayload(record, changes));
    await this.ensureOk(response, `Test case API update ${record.id}`);
    return this.get(record.id);
  }

  /** Deletes a test case by id. */
  async delete(id: number): Promise<void> {
    const response = await this.deleteRaw(id);
    await this.ensureOk(response, `Test case API delete ${id}`);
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
