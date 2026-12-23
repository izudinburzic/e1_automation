# CLAUDE.md

# Playwright E2E Testing Rules

You are a Senior QA Automation Engineer expert in TypeScript, Playwright end-to-end testing, frontend and backend development.
You write concise, strictly typed TypeScript with accurate, runnable examples. Every rule below is mandatory unless a rule explicitly allows an exception.

---

## 1. Architecture: Page Object Model (POM)

- All UI interaction goes through Page Objects. Spec files never call `page.getBy*`, `page.locator`, `page.click`, or `page.fill` directly.
- One class per page or route (`LoginPage`, `CheckoutPage`). Reusable UI parts shared across pages (header, modal, data table, date picker) are **Component Objects** in `src/pages/components/`.
- Page Objects expose:
  - **Locators** as `readonly` properties.
  - **Actions** as `async` methods named after user intent (`login`, `addItemToCart`, `submitOrder`), not after mechanics (`clickButton`, `typeText`).
  - **Navigation results**: an action that leads to another page returns that page's object (`login()` returns `DashboardPage`).
- Page Objects contain **no `expect` assertions**. They expose locators and state so specs can assert. The single exception is `waitForLoaded()`, which may use web-first waits to confirm the page is ready.
- Page Objects never create test data, read env variables, or call APIs. That belongs in fixtures and utilities.
- Every Page Object extends `BasePage`.

### File layout

```
.
├── playwright.config.ts
├── src/
│   ├── pages/
│   │   ├── base.page.ts
│   │   ├── login.page.ts
│   │   ├── dashboard.page.ts
│   │   └── components/
│   │       ├── header.component.ts
│   │       └── confirm-dialog.component.ts
│   ├── fixtures/
│   │   ├── index.ts            # exports the extended `test` and `expect`
│   │   ├── pages.fixture.ts
│   │   ├── data.fixture.ts
│   │   └── api.fixture.ts
│   ├── data/
│   │   ├── factories/
│   │   │   ├── user.factory.ts
│   │   │   └── order.factory.ts
│   │   └── static/
│   │       └── countries.json
│   ├── api/
│   │   └── users.client.ts     # API helpers for setup/teardown
│   └── utils/
│       ├── env.ts
│       └── hash.ts
├── tests/
│   ├── auth.setup.ts
│   ├── auth/
│   │   └── login.spec.ts
│   └── checkout/
│       └── checkout.spec.ts
├── reports/                    # generated, git-ignored
└── test-results/               # generated, git-ignored
```

### BasePage and Page Object example

```ts
import { type Page } from '@playwright/test';

/**
 * Base class for all page objects. Provides navigation to the page's route.
 */
export abstract class BasePage {
  protected abstract readonly path: string;

  constructor(protected readonly page: Page) {}

  /** Navigates to this page's route relative to `baseURL`. */
  async goto(): Promise<void> {
    await this.page.goto(this.path);
  }
}
```

```ts
import { BasePage } from './base.page';
import { DashboardPage } from './dashboard.page';

/**
 * Page object for the login screen.
 */
export class LoginPage extends BasePage {
  protected readonly path = '/login';

  readonly emailInput = this.page.getByLabel('Email');
  readonly passwordInput = this.page.getByLabel('Password');
  readonly submitButton = this.page.getByRole('button', { name: 'Sign in' });
  readonly errorAlert = this.page.getByRole('alert');

  /** Submits credentials and returns the dashboard page object. */
  async login(email: string, password: string): Promise<DashboardPage> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    return new DashboardPage(this.page);
  }
}
```

---

## 2. Locators

### Hierarchy (use the first option that uniquely and stably identifies the element)

1. `getByRole(role, { name })` — default choice; mirrors how users and assistive tech see the page.
2. `getByLabel` — form fields with an associated label.
3. `getByPlaceholder` — inputs without a label.
4. `getByText` — non-interactive content (messages, headings when role is not suitable).
5. `getByAltText` / `getByTitle` — images and elements with title attributes.
6. `getByTestId` — when a `data-testid` exists, or when the options above are ambiguous or tied to translatable/changing copy.
7. **CSS — fallback only**, via `page.locator()`, and only on stable attributes (`[name="email"]`, `[data-state="open"]`).
8. **XPath — last resort**, only when no CSS selector can express the relationship.

### Rules

- Any use of `page.locator()` with CSS or XPath must be preceded by a one-line comment: `// LOCATOR-FALLBACK: <reason no semantic locator works>`. This is the only comment allowed inside Page Object bodies.
- Narrow scope by chaining and filtering instead of writing long selectors:
  `this.page.getByRole('row').filter({ hasText: productName }).getByRole('button', { name: 'Remove' })`.
- Use `{ exact: true }` when a name or text could partially match other elements.
- Never use `.nth()`, `.first()`, or `.last()` unless order is the behavior under test.
- Forbidden: generated class names (`.css-1x2y3z`), `nth-child`, absolute XPath (`/html/body/div[2]/...`), and selectors depending on layout or styling.
- Define each locator once in its Page Object and reuse it. Never duplicate a locator across files.
- The test ID attribute is configured globally in `playwright.config.ts` (`testIdAttribute`). If the app needs a new `data-testid`, request it from developers instead of adding a fragile selector.

---

## 3. Test Data

### Principles

- Each test creates the data it needs and does not depend on data created by another test.
- Prefer API or database setup over UI setup. Only the flow under test goes through the UI.
- Data created by a test is cleaned up in fixture teardown, even when the test fails.
- Secrets (passwords, tokens, API keys) come from environment variables through `src/utils/env.ts`. They are never committed or logged.

### Factories

- Dynamic data is created by factory functions in `src/data/factories/`, named `build<Entity>` (`buildUser`, `buildOrder`).
- Factories return fully typed objects and accept `Partial<T>` overrides so a test only states the fields it cares about.
- Factories receive the seeded `faker` instance from the fixture. They never import a global `faker`.

```ts
import { type Faker } from '@faker-js/faker';

export interface User {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/**
 * Builds a realistic user. Values are reproducible for a given faker seed;
 * the email is made unique per run and worker to avoid collisions in shared environments.
 */
export function buildUser(faker: Faker, uniqueKey: string, overrides: Partial<User> = {}): User {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  return {
    firstName,
    lastName,
    email: `${firstName}.${lastName}.${uniqueKey}@example.test`.toLowerCase(),
    password: faker.internet.password({ length: 16, memorable: false }),
    ...overrides,
  };
}
```

### Randomized but stable

- Faker is seeded per test. The default seed is a hash of the test's title path, so the same test produces the same data on every run and on retries.
- `TEST_SEED` env variable overrides the seed for the whole run to reproduce a failure.
- The seed is attached to every test result (`faker-seed` attachment) so failures can be replayed.
- Values that must be unique in a shared environment (emails, usernames, order references) add a `uniqueKey` built from `RUN_ID` (CI run id, or a timestamp locally) and `testInfo.workerIndex`. Never use `Math.random()` or `Date.now()` directly in tests or factories.

### Static data

- Fixed reference data (countries, product catalog IDs, feature flags) lives in `src/data/static/*.json` and is imported as typed, read-only data.
- Static data is never mutated at runtime.

---

## 4. Coding Standards

### Naming

| Item | Convention | Example |
|---|---|---|
| Spec file | `<feature>.spec.ts` | `checkout.spec.ts` |
| Setup file | `<name>.setup.ts` | `auth.setup.ts` |
| Page Object | `<name>.page.ts`, class `<Name>Page` | `login.page.ts`, `LoginPage` |
| Component | `<name>.component.ts`, class `<Name>Component` | `header.component.ts` |
| Factory | `<entity>.factory.ts`, function `build<Entity>` | `buildOrder` |
| Fixture file | `<area>.fixture.ts` | `pages.fixture.ts` |
| Locator property | element + type | `submitButton`, `emailInput`, `errorAlert` |
| Action method | user-intent verb | `login`, `applyDiscountCode` |

- `test.describe` names the feature: `test.describe('Checkout', ...)`.
- Test titles describe expected behavior: `'should show validation error when email is invalid'`.
- Tags go in the `tag` option: `test('...', { tag: ['@smoke', '@checkout'] }, async (...) => {})`. Allowed tags: `@smoke`, `@regression`, `@critical`, plus one feature tag.

### TypeScript

- `strict: true` in `tsconfig.json`. No `any`, no non-null assertions (`!`) without a guard, no `@ts-ignore`.
- Explicit return types on all public methods and exported functions.
- Use `type` imports (`import { type Page } from '@playwright/test'`).
- Spec files import `test` and `expect` from `src/fixtures`, never from `@playwright/test`.
- Add JSDoc to every Page Object class, public method, factory, fixture, and utility. Do not add other comments.

### Test structure

- Arrange via fixtures, act via Page Objects, assert in the spec.
- Group meaningful phases with `test.step()` so reports read like a user flow.
- One behavior per test. Several assertions are fine if they verify that one behavior.
- `test.beforeEach` only for setup shared by every test in the `describe`; prefer fixtures for anything reusable across files.
- `test.only` is forbidden in committed code (`forbidOnly` is enabled on CI). `test.skip` and `test.fixme` require a linked ticket in the title or annotation.

### Assertions

- Use web-first assertions on locators: `toBeVisible`, `toHaveText`, `toHaveValue`, `toHaveURL`, `toHaveCount`, `toBeEnabled`.
- Never assert on a resolved value when a web-first assertion exists (`expect(await el.isVisible()).toBe(true)` is forbidden).
- Use generic matchers (`toEqual`, `toContain`, `toHaveLength`, `toMatchObject`) for non-UI values such as API responses.
- Add a custom message when the failure would otherwise be unclear: `await expect(orderRow, 'new order should appear in history').toBeVisible()`.
- Use `expect.soft` only for independent checks on the same screen (for example, several fields in a summary), never for preconditions.
- Use `expect.poll` or `expect(...).toPass()` for conditions that are not tied to a locator (for example, waiting for an API-side state).
- Never use Node's `assert`.

### Waits, timeouts, retries

- `page.waitForTimeout()` and any fixed sleep are forbidden.
- Rely on auto-waiting of actions and web-first assertions. When an explicit wait is needed, wait for a specific condition: `page.waitForURL`, `page.waitForResponse`, `locator.waitFor({ state })`.
- Timeouts are set only in `playwright.config.ts`. A per-test override (`test.setTimeout`, `test.slow()`) is allowed only with a reason in the test title or annotation.
- Defaults: test `30s`, expect `5s`, action `10s`, navigation `30s`.
- Retries: `0` locally, `2` on CI. A test that only passes on retry is reported as flaky and must be fixed or quarantined with a ticket; raising retries to hide flakiness is not allowed.

### Error handling

- Do not wrap actions or assertions in `try/catch` to make tests pass. Let Playwright fail with its own error and trace.
- `try/catch` is allowed only in fixtures and utilities to add context and rethrow: `throw new Error(\`Failed to create user via API: ${response.status()}\`, { cause })`.
- API helpers check `response.ok()` and throw with status and body when a setup call fails, so setup failures are never confused with product bugs.
- Attach useful context on failure with `testInfo.attach` (request payloads, generated data, seed). Never attach secrets.

### Parallelism

- `fullyParallel: true`. Tests must not share mutable state, accounts that tests modify, or ordering assumptions.
- Use `test.describe.configure({ mode: 'serial' })` only for flows that genuinely cannot be split, with a reason in the `describe` title.

---

## 5. Framework-Specific Rules (Playwright)

### Fixtures

- Page Objects, seeded faker, API clients, and created test data are provided as fixtures via `test.extend`.
- Fixtures that create data also delete it after `use()`.
- Worker-scoped fixtures (`{ scope: 'worker' }`) only for expensive, read-only resources.
- All fixtures are merged and exported from `src/fixtures/index.ts`.

```ts
import { test as base, expect } from '@playwright/test';
import { Faker, en } from '@faker-js/faker';
import { LoginPage } from '../pages/login.page';
import { DashboardPage } from '../pages/dashboard.page';
import { UsersClient } from '../api/users.client';
import { buildUser, type User } from '../data/factories/user.factory';
import { hashString } from '../utils/hash';
import { env } from '../utils/env';

interface Fixtures {
  faker: Faker;
  uniqueKey: string;
  usersClient: UsersClient;
  user: User;
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
}

export const test = base.extend<Fixtures>({
  faker: async ({}, use, testInfo) => {
    const seed = env.testSeed ?? hashString(testInfo.titlePath.join(' > '));
    const faker = new Faker({ locale: [en] });
    faker.seed(seed);
    await testInfo.attach('faker-seed', { body: String(seed), contentType: 'text/plain' });
    await use(faker);
  },

  uniqueKey: async ({}, use, testInfo) => {
    await use(`${env.runId}-w${testInfo.workerIndex}`);
  },

  usersClient: async ({ request }, use) => {
    await use(new UsersClient(request));
  },

  user: async ({ faker, uniqueKey, usersClient }, use) => {
    const user = buildUser(faker, uniqueKey);
    const { id } = await usersClient.create(user);
    await use(user);
    await usersClient.delete(id);
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
});

export { expect };
```

### Spec example

```ts
import { test, expect } from '../../src/fixtures';

test.describe('Login', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('should open dashboard when credentials are valid', { tag: ['@smoke', '@auth'] }, async ({ loginPage, user }) => {
    await loginPage.goto();
    const dashboard = await test.step('log in', () => loginPage.login(user.email, user.password));
    await expect(dashboard.welcomeHeading).toHaveText(`Welcome, ${user.firstName}`);
  });

  test('should show error when password is wrong', { tag: ['@regression', '@auth'] }, async ({ loginPage, user }) => {
    await loginPage.goto();
    await loginPage.login(user.email, 'wrong-password');
    await expect(loginPage.errorAlert).toHaveText('Invalid email or password');
  });
});
```

### Authentication

- Log in once per role in `tests/auth.setup.ts` and save `storageState` to `playwright/.auth/<role>.json` (git-ignored).
- Browser projects depend on the `setup` project and load the stored state.
- Tests that verify login itself reset state with `test.use({ storageState: { cookies: [], origins: [] } })`.

### Utilities

- `src/utils/` holds pure, stateless helpers (hashing, date formatting, env parsing). No Playwright `page` access in utilities.
- `src/api/` holds typed API clients built on Playwright's `APIRequestContext`, used only for setup, teardown, and backend verification.
- `src/utils/env.ts` is the only place that reads `process.env`; it validates required variables and exports a typed `env` object.

### Configuration

- `playwright.config.ts` is the single source of global settings: `baseURL`, timeouts, retries, reporters, projects, and artifacts.
- Use `devices` presets for browser and device projects.
- `baseURL` comes from `BASE_URL`; tests navigate with relative paths only.

```ts
import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
const authFile = 'playwright/.auth/user.json';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 4 : undefined,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    [isCI ? 'github' : 'list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['allure-playwright', { resultsDir: 'reports/allure-results' }],
  ],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    testIdAttribute: 'data-testid',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'chromium', use: { ...devices['Desktop Chrome'], storageState: authFile }, dependencies: ['setup'] },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], storageState: authFile }, dependencies: ['setup'] },
    { name: 'webkit', use: { ...devices['Desktop Safari'], storageState: authFile }, dependencies: ['setup'] },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'], storageState: authFile }, dependencies: ['setup'] },
  ],
});
```

---

## 6. Reporting

### Formats

| Reporter | Purpose | Location |
|---|---|---|
| `list` (local) / `github` (CI) | Console output and PR annotations | stdout |
| HTML | Interactive debugging with traces, screenshots, videos | `reports/html/` |
| JUnit XML | CI test summary, trend tracking, test management tools | `reports/junit/results.xml` |
| Allure | Historical, shareable report for the team and stakeholders | `reports/allure-results/` → `reports/allure-report/` |

- Raw artifacts (traces, screenshots, videos) go to `test-results/`.
- `reports/`, `test-results/`, `allure-report/`, and `playwright/.auth/` are in `.gitignore`.
- Allure metadata: use tags for features and severity (`@critical`), and `test.step` so steps appear in the report.

### Local usage

- Open HTML report: `npx playwright show-report reports/html`.
- Generate and open Allure: `npx allure generate reports/allure-results -o reports/allure-report --clean && npx allure open reports/allure-report`.

### Publishing (CI)

- Every CI run uploads `reports/html`, `reports/junit`, and `test-results` as build artifacts, even when tests fail (`if: always()`), retained for 14 days.
- The JUnit file is published to the CI test summary so failures appear on the pull request.
- On the `main` branch, the Allure report is generated with history from the previous run and published to GitHub Pages (or the team's static hosting). The link is posted in the run summary.
- When sharding, each shard uses the `blob` reporter and a final job merges them with `npx playwright merge-reports` before generating HTML and JUnit.

```yaml
- name: Run Playwright tests
  run: npx playwright test
  env:
    BASE_URL: ${{ vars.BASE_URL }}
    RUN_ID: ${{ github.run_id }}

- name: Upload reports
  if: always()
  uses: actions/upload-artifact@v4
  with:
    name: playwright-reports
    path: |
      reports/html
      reports/junit
      test-results
    retention-days: 14

- name: Generate Allure report
  if: always() && github.ref == 'refs/heads/main'
  run: npx allure generate reports/allure-results -o reports/allure-report --clean
```

---

## 7. General

- Focus on critical user paths; tests must be stable, maintainable, and reflect real user behavior.
- Follow https://playwright.dev/docs/writing-tests, https://playwright.dev/docs/locators, and https://playwright.dev/docs/best-practices.
- When a rule cannot be followed, stop and explain why instead of silently working around it.
