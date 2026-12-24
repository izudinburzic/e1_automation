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
 * Builds a valid test case. Values are reproducible for a given faker seed. The title starts with
 * the unique key (`E2E-<run stamp>-<run id>-<project>-w<worker>`), so the record can be found in
 * the shared list and removed in teardown, and stale leftovers can be recognised by their age.
 */
export function buildTestCase(faker: Faker, uniqueKey: string, overrides: Partial<TestCase> = {}): TestCase {
  return {
    title: `${uniqueKey} ${faker.hacker.verb()} ${faker.hacker.noun()} ${faker.string.alphanumeric(6)}`,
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

/** Builds a string of exactly `length` characters that starts with the given text. */
export function textOfLength(start: string, length: number, filler = 'x'): string {
  return start.length >= length ? start.slice(0, length) : start + filler.repeat(length - start.length);
}
