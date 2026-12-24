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
├── eslint.config.mjs           # static analysis, enforces these rules (section 14)
├── config/
│   └── environments/           # one JSON file per environment (section 11)
│       ├── dev.json
│       └── staging.json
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
│   │   ├── api.fixture.ts
│   │   └── network.fixture.ts  # network logging and performance monitoring
│   ├── data/
│   │   ├── factories/
│   │   │   ├── user.factory.ts
│   │   │   └── order.factory.ts
│   │   └── static/
│   │       └── countries.json
│   ├── api/
│   │   ├── base.client.ts      # logs every request and response
│   │   └── users.client.ts     # API helpers for setup/teardown
│   ├── global-setup.ts         # sweeps stale data left by crashed runs
│   ├── global-teardown.ts      # verifies the run left no data behind
│   └── utils/
│       ├── env.ts
│       ├── hash.ts
│       ├── logger.ts
│       ├── metrics.ts
│       └── network-analysis.ts
├── tests/
│   ├── auth.setup.ts
│   ├── api/
│   │   └── users.api.spec.ts
│   ├── auth/
│   │   └── login.spec.ts
│   ├── checkout/
│   │   ├── checkout.spec.ts
│   │   └── order-history.hybrid.spec.ts
│   └── performance/
│       └── network.spec.ts
├── docs/
│   └── prompt-library.md       # reusable AI prompts (section 16)
├── logs/                       # generated, git-ignored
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
- Values that must be unique in a shared environment (emails, usernames, order references) add a `uniqueKey` built from `RUN_ID` (CI run id, or a timestamp locally), `testInfo.project.name` and `testInfo.workerIndex`. Never use `Math.random()` or `Date.now()` directly in tests or factories.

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
- Tags go in the `tag` option: `test('...', { tag: ['@smoke', '@checkout'] }, async (...) => {})`. Allowed tags: `@smoke`, `@regression`, `@critical`, plus one feature tag (`@auth`, `@testcase`, `@performance`, or a new one added to this list).
- Hybrid specs end in `.hybrid.spec.ts`. API-only specs end in `.api.spec.ts` and live in `tests/api/`.

### TypeScript

- `strict: true` in `tsconfig.json`. No `any`, no non-null assertions (`!`) without a guard, no `@ts-ignore`.
- Explicit return types on all public methods and exported functions.
- Use `type` imports (`import { type Page } from '@playwright/test'`).
- Spec files import `test` and `expect` from `src/fixtures`, never from `@playwright/test`.
- Add JSDoc to every Page Object class, public method, factory, fixture, and utility. Do not add other comments, except `LOCATOR-FALLBACK` (section 2) and `eslint-disable-next-line` with a reason (section 14).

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
- `BasePage.goto()` navigates with `waitUntil: 'domcontentloaded'` and the page object then waits for its own elements. Waiting for `load` ties tests to third-party fonts and CDN scripts.
- To assert that an endpoint answers in time, pass a request `timeout` to the API client (for example 5 s) instead of waiting for a gateway timeout with `test.slow()`.
- Timeouts are set only in `playwright.config.ts`. A per-test override (`test.setTimeout`, `test.slow()`) is allowed only with a reason in the test title or annotation.
- Defaults: test `30s`, expect `5s`, action `10s`, navigation `30s`.
- Retries: `0` locally, `2` on CI. A test that only passes on retry is reported as flaky and must be fixed or quarantined with a ticket; raising retries to hide flakiness is not allowed.

### Error handling

- Do not wrap actions or assertions in `try/catch` to make tests pass. Let Playwright fail with its own error and trace.
- `try/catch` is allowed only in fixtures and utilities to add context and rethrow: `throw new Error(\`Failed to create user via API: ${response.status()}\`, { cause })`.
- API helpers check `response.ok()` and throw with status and body when a setup call fails, so setup failures are never confused with product bugs.
- Attach useful context on failure with `testInfo.attach` (request payloads, generated data, seed). Never attach secrets.

### Parallelism

- `fullyParallel: true` with a fixed worker count, set in `playwright.config.ts` from what the shared environment can serve (4 for the sandbox). Do not raise it to speed up a run: an overloaded environment makes tests time out for reasons unrelated to the change.
- Tests must not share mutable state, accounts that tests modify, or ordering assumptions.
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
    await use(`${env.runId}-${testInfo.project.name}-w${testInfo.workerIndex}`);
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
- The setup logs in **through the API** and writes the bearer token into the stored state where the app keeps it (for example `localStorage`). It does not log in through the UI, which is slower and is already covered by the login specs. See section 7.
- Browser projects depend on the `setup` project and load the stored state.
- Tests that verify login itself reset state with `test.use({ storageState: { cookies: [], origins: [] } })`.

### Utilities

- `src/utils/` holds pure, stateless helpers (hashing, date formatting, env parsing). No Playwright `page` access in utilities. The one exception to "stateless" is `logger.ts`, which appends to the run log file (section 8).
- `src/api/` holds typed API clients built on Playwright's `APIRequestContext`, used only for setup, teardown, and backend verification.
- `src/utils/env.ts` is the only place that reads `process.env`; it validates required variables and exports a typed `env` object.

### Configuration

- `playwright.config.ts` is the single source of global settings: `baseURL`, timeouts, retries, reporters, projects, and artifacts.
- Use `devices` presets for browser and device projects.
- `baseURL` comes from the selected environment (section 11), and `BASE_URL` overrides it. Tests navigate with relative paths only.
- The config reads settings only through `env` from `src/utils/env.ts`, never from `process.env` directly.

```ts
import { defineConfig, devices } from '@playwright/test';
import { env } from './src/utils/env';

const authFile = 'playwright/.auth/user.json';

export default defineConfig({
  testDir: './tests',
  outputDir: './test-results',
  globalSetup: './src/global-setup.ts',
  globalTeardown: './src/global-teardown.ts',
  fullyParallel: true,
  forbidOnly: env.isCI,
  retries: env.isCI ? 2 : 0,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    [env.isCI ? 'github' : 'list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['allure-playwright', { resultsDir: 'reports/allure-results' }],
  ],
  use: {
    baseURL: env.baseURL,
    testIdAttribute: 'data-testid',
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    trace: env.evidence ? 'on' : 'on-first-retry',
    screenshot: env.evidence ? 'on' : 'only-on-failure',
    video: env.evidence ? 'on' : 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'api', testMatch: /tests[\\/]api[\\/].*\.spec\.ts/ },
    { name: 'chromium', testIgnore: /tests[\\/]api[\\/]/, use: { ...devices['Desktop Chrome'], storageState: authFile }, dependencies: ['setup'] },
    { name: 'firefox', testIgnore: /tests[\\/]api[\\/]/, use: { ...devices['Desktop Firefox'], storageState: authFile }, dependencies: ['setup'] },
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

- Raw artifacts (traces, screenshots, videos) go to `test-results/`. Run logs go to `logs/`.
- `reports/`, `test-results/`, `blob-report/`, `logs/`, `allure-report/`, and `playwright/.auth/` are in `.gitignore`.
- The published report includes a **video of every test** (`EVIDENCE=1` sets `video: 'on'`), plus the per-test `api-log`, `network-log` and `network-summary` attachments.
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

## 7. Hybrid Tests and Bearer-Token Authentication

### Hybrid tests

- A hybrid test uses the **API to arrange and to verify**, and the **UI only for the behavior under test**. Example: seed 3 records through the API, check in the UI that they are all listed, then confirm through the API that a record created in the UI saved every field.
- Never repeat a UI flow as setup when an API call can do it (for example, creating data, logging in, or reaching a deep state). Every UI step a test does not need slows the suite and can introduce flakiness.
- Data the API seeds comes from fixtures (section 5), never from inline API calls in the spec. Specs may call API clients only to **verify** backend state.
- When a test verifies through the API, compare the API record with the factory object field by field (`toMatchObject`), not with values copied from the UI.

### Bearer token

- The token is obtained with one API login and reused:
  - **UI tests**: `auth.setup.ts` writes it into the stored state, so every browser context starts already logged in.
  - **API tests**: a worker-scoped `authToken` fixture logs in once per worker, and API clients receive the token in their constructor.
- The token is sent only as an `Authorization: Bearer <token>` header. It is never logged in full, never attached to reports, and never written outside `playwright/.auth/` (git-ignored).
- Specs never read or decode the token themselves. Helpers in `src/utils/` (for example `decodeJwt`) do this for the security tests that check its claims.
- Record the time saved by token login (UI login compared with token injection) in the test report when the setup changes.

---

## 8. Logging

- Every API request and response is logged by `src/api/base.client.ts`, which all API clients extend. Each entry has the method, URL, status, duration in ms, and the request and response bodies, redacted and cut to 2 KB.
- Every UI network response is logged by the `networkLogger` auto-fixture (`page.on('response')`), together with failed requests (`requestfailed`), console errors and uncaught page errors.
- `src/utils/logger.ts` is the only logger. It writes JSON lines (one object per line) to `logs/run-<RUN_ID>.jsonl`. Each test's entries are also attached to the test result as `api-log` and `network-log`.
- Before writing, every entry passes through `redact.ts`: credentials, tokens (`Authorization` headers, `token` and `refreshToken` fields), and the values in `REDACT_VALUES` become `[redacted]`.
- Log levels: `info` for API calls (with their bodies) and for API and document responses in the browser, `debug` for static resources (scripts, styles, images), `warn` for 4xx and network anomalies, `error` for 5xx, failed requests, console errors and page errors. `LOG_LEVEL` sets the minimum level (default `info`; `debug` locally while you debug).
- `console.log` is forbidden in `src/` and `tests/`. Use the logger or `testInfo.attach`.

---

## 9. Network and Performance Checks

- The `networkMonitor` fixture records every request a page makes, with its timing (`request.timing()`), status, and size. `src/utils/network-analysis.ts` (pure functions) then flags anomalies:
  - a request slower than `perf.slowRequestMs` from the environment config;
  - a 4xx or 5xx response not expected by the test;
  - a failed request (DNS error, aborted, CORS);
  - the same API `METHOD URL` requested more than once during a single page load (duplicate calls). Each main-frame navigation, including an SPA route change, starts a new page load;
  - a response larger than `perf.largeResponseBytes`.
- Long-polling requests (`/socket.io/`) are excluded from the slow check, and requests the browser cancelled (`ERR_ABORTED`, `NS_BINDING_ABORTED`) from the failed check.
- No HAR files: they would contain the bearer token and the login password. The `network-log` attachment holds the same timings and statuses, redacted.
- In ordinary tests, anomalies are added as test **annotations** and the `network-summary` attachment. They never fail the test. Only specs in `tests/performance/` assert on them.
- API performance tests send the call `perf.samples` times. They use `src/utils/metrics.ts` to compute min, average, p95 and max, attach the numbers as `api-metrics`, and assert that p95 is below `perf.apiP95Ms`.
- Thresholds come from the environment config, never from hard-coded numbers in specs.
- Functional tests run with two network options from `network.fixture.ts`, both on by default:
  - `blockRealtime` aborts the app's `socket.io` channel, which the features under test do not use and which stalls Firefox page loads (DEF-12).
  - `cacheStaticAssets` serves scripts, styles, fonts and images from a cache shared by all workers (`.cache/static-assets`, cleared by `npm run clean`), like a returning user's browser cache. Without it every test downloads the uncompressed 2.2 MB bundle again (DEF-14).
- Performance specs turn both options off at the top of the file (`test.use({ blockRealtime: false, cacheStaticAssets: false })`), so they measure what a first-time user gets. They wait for page data up to `perf.dataWaitMs` and mark the test `test.slow()` with the reason, so a stall is reported as a slow request with its duration instead of a timeout.
- Performance assertions measure trends, not load. Do not send parallel bursts against a shared environment.

---

## 10. Data Hygiene

- Every record a test creates carries the automation prefix from the factory: `E2E-<RUN_ID>-<project>-w<worker>-…`. Nothing else in the account starts with `E2E-`.
- Cleanup happens at three levels:
  1. **Fixture teardown** deletes what the test created, even when the test fails (section 3).
  2. **`global-teardown.ts`** deletes any record with the current run's prefix that is still there, and logs how many it removed. If the count is not zero, a fixture is leaking; fix it.
  3. **`global-setup.ts`** deletes `E2E-` records older than 24 hours, which crashed or cancelled runs left behind. It never touches records without the prefix or from runs younger than 24 hours, because other people may be running the suite.
- Generated output from earlier runs never mixes with a new run. `npm test` runs `npm run clean` first, which removes `reports/`, `test-results/`, `blob-report/` and `logs/`. Allure history is restored only in CI, from the published report.
- Nothing generated is committed. `git status` is clean after a run.

---

## 11. Environments

- One JSON file per environment in `config/environments/<name>.json`. It holds `baseURL`, `perf` thresholds and flags such as `readOnly`. It holds no secrets.
- `TEST_ENV` selects the environment (default `dev`). `env.ts` loads `.env.<TEST_ENV>` first, then `.env`, then validates the result and exports it as `env`. Secrets come only from `.env*` files (git-ignored) or CI secrets.
- `BASE_URL` overrides the config's `baseURL` for a one-off run.
- An environment with `readOnly: true` (for example production) skips every test that creates data: the data fixtures (`testCaseCleanup`, `seedTestCases`) call `testInfo.skip(env.readOnly, 'read-only environment')`, so a test is skipped as soon as it asks for one. Read-only tests still run.
- CI selects the environment through a GitHub Environment of the same name, which holds its secrets and variables.

---

## 12. Cross-Browser and Parallel Execution

- Every UI and hybrid test runs on all browser projects (Chromium and Firefox). API-only specs (`tests/api/`) need no browser, so they run once, in an `api` project that the browser projects ignore. Browser-specific branches (`if (browserName === …)`) are forbidden. A test that cannot run on a browser is skipped with a ticket.
- `uniqueKey` includes `testInfo.project.name`, so the same test running at the same time on two browsers never creates colliding data.
- Tests must pass with `--repeat-each=3` and with the default worker count before they are merged.

---

## 13. Security Testing

- Security cases are ordinary specs, tagged with their feature tag and `@critical` when they protect data or accounts.
- Cover at minimum:
  - **Authentication**: protected routes and endpoints reject a missing, tampered or expired token (401, or a redirect to login).
  - **Token handling**: where the token is stored, that its `exp` claim is in the future, and that logout removes it.
  - **Account enumeration**: an unknown account gets the same response as a wrong password.
  - **Input handling**: injection payloads (XSS, SQL) from `src/data/static/injection-payloads.json` are rendered as text and never executed or reflected unescaped.
  - **Transport**: HTTPS only, and the password is masked.
- Destructive or abusive checks (lockout, brute force, load) run only against an account or environment provided for them. Never run them on a shared account.

---

## 14. Static Analysis

- ESLint (`eslint.config.mjs`, flat config) with `typescript-eslint` `strict-type-checked` and `eslint-plugin-playwright` is the automated enforcement of these rules. Prettier formats the code.
- Project rules encoded as lint errors:
  - in `tests/**`: no `page.locator`, `page.getBy*`, `page.click`, `page.fill`, or `page.waitForTimeout`; no imports from `@playwright/test`;
  - no `process.env` outside `src/utils/env.ts`;
  - no `test.only`, no `console.log`, no `any`, and no `@ts-ignore`;
  - in `src/pages/**`: no `expect`.
- `npm run check` (typecheck, `npm run lint`, `npm run format:check`) must pass before a commit. CI runs it before any test. `npm run lint:fix` and `npm run format` fix what can be fixed automatically.
- Prettier formats code and config, not Markdown: documentation tables are written by hand. `.gitattributes` keeps LF line endings on every platform.
- TypeScript is pinned to 6.0: `typescript-eslint` needs the TypeScript compiler API, which TypeScript 7 (the native compiler) does not ship. Upgrade when `typescript-eslint` supports it.
- A lookup a test cannot continue without (a seeded record, a stored token) goes through `defined(value, description)` from `src/utils/defined.ts`, so specs need no `if` guards (`playwright/no-conditional-in-test`).
- A lint rule is disabled only on one line with `// eslint-disable-next-line <rule> -- <reason>`, never for a whole file.

---

## 15. CI Pipelines

- `.github/workflows/e2e.yml` runs on push to `main`, on pull requests and manually: lint, typecheck, then the whole suite on every browser.
- `.github/workflows/nightly.yml` runs the full regression every night at 02:00 UTC (`cron`) and on `workflow_dispatch`, with inputs for the environment (`dev`, `staging`, `prod`) and the browsers (`all`, `chromium`, `firefox`):
  1. `static-analysis` runs `npm run check`; `plan` builds the shard matrix from the inputs;
  2. `test` runs one job per shard: the `api` project once, and each browser in 2 shards. Each shard sets `BLOB_REPORT=1` (blob report, redacted first), its own `RUN_ID` (so its global teardown sweeps only its own data), and uploads its blob and run log;
  3. `report` merges the blobs with `playwright merge-reports --config=playwright.merge.config.ts` into HTML, JUnit and Allure (with history), adds the run logs and the frozen beginner report, runs the leak check, uploads artifacts (14 days), and publishes the JUnit summary;
  4. `publish` deploys to GitHub Pages (`main` only).
- The reporter list lives in `src/reporters/reporters.ts`, so a normal run and a merge produce the same reports.
- Jobs that need secrets select a GitHub Environment named after `TEST_ENV`; repository secrets are the fallback.
- Workflows that deploy to Pages share one `concurrency` group, so deploys never overlap.
- Secrets are only read from GitHub secrets, never echoed, and passed to the step that needs them.

---

## 16. AI Usage

- Reusable prompts are in `docs/prompt-library.md`. Use them instead of writing new prompts from scratch, and add new ones there when a prompt proves useful.
- **Explore before writing.** Before you write a locator or an API client, open the page through the Playwright MCP server (or call the endpoint), and confirm the roles, names, validation text and responses. Never guess a locator from a screenshot or memory.
- Run every generated test against the app in the same task. Classify each failure as a **test defect** (fix it) or a **product defect** (log it in the test report with its evidence) before reporting the result.
- Record each prompt that produced a deliverable in `docs/prompt-history.md`, with what it produced.
- AI output follows these rules like any other code. Review it with the "review against the rules" prompt before committing.

---

## 17. General

- Focus on critical user paths; tests must be stable, maintainable, and reflect real user behavior.
- Follow https://playwright.dev/docs/writing-tests, https://playwright.dev/docs/locators, and https://playwright.dev/docs/best-practices.
- When a rule cannot be followed, stop and explain why instead of silently working around it.
