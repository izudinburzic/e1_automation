/**
 * Returns the value, or throws when it is `undefined` or `null`. Used where a lookup must succeed for
 * the test to continue (a seeded record, a stored token), so specs need no `if` guards.
 */
export function defined<T>(value: T | null | undefined, description: string): T {
  if (value === undefined || value === null) {
    throw new Error(`Expected ${description}, but there was none.`);
  }
  return value;
}
