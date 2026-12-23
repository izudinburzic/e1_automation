import { type Faker } from '@faker-js/faker';

/** Test case as entered in the New Test Case form. */
export interface TestCase {
  title: string;
  description: string;
  expectedResult: string;
  steps: string[];
  automated: boolean;
}

/**
 * Builds a valid test case. Values are reproducible for a given faker seed; the title carries the
 * unique key so it can be found in the shared list and removed in teardown.
 */
export function buildTestCase(faker: Faker, uniqueKey: string, overrides: Partial<TestCase> = {}): TestCase {
  return {
    title: `E2E ${faker.hacker.verb()} ${faker.hacker.noun()} ${uniqueKey}-${faker.string.alphanumeric(6)}`,
    description: faker.lorem.sentence(),
    expectedResult: faker.lorem.sentence(),
    steps: [faker.lorem.sentence()],
    automated: false,
    ...overrides,
  };
}

/** Builds `count` distinct, ordered step texts. */
export function buildTestSteps(faker: Faker, count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Step ${index + 1}: ${faker.lorem.sentence()}`);
}
