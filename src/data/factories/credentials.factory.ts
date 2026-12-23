import { type Faker } from '@faker-js/faker';
import { type Credentials } from '../../utils/env';

/**
 * Builds credentials for an account that does not exist. The email is unique per run and worker
 * so it can never collide with a registered user.
 */
export function buildUnregisteredCredentials(faker: Faker, uniqueKey: string, overrides: Partial<Credentials> = {}): Credentials {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  return {
    email: `${firstName}.${lastName}.${uniqueKey}@example.test`.toLowerCase(),
    password: faker.internet.password({ length: 16, memorable: false }),
    ...overrides,
  };
}
