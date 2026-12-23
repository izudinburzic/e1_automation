# QA Sandbox E2E Tests

Automated UI and API tests for the **Login** and **New Test Case** features of the [QA Sandbox](https://qa-sandbox.ni.htec.rs), built with Playwright and TypeScript using the Page Object Model.

| | |
|---|---|
| Tests | 29 (18 UI, 10 API, 1 auth setup) |
| Browser | Chromium (Desktop Chrome) |
| Reports | Console, HTML, JUnit, Allure, published to GitHub Pages from CI |
| Latest results | [docs/test-report.md](docs/test-report.md) |

## Documentation

| Document | Content |
|---|---|
| [CLAUDE.md](CLAUDE.md) | **Rules** (the assignment's `rules.md`): architecture, locators, test data, coding standards, fixtures, reporting |
| [docs/test-strategy.md](docs/test-strategy.md) | Scope, test levels, risks, tools, data, entry and exit criteria, use of AI |
| [docs/test-plan.md](docs/test-plan.md) | Requirements traceability and the test case summary |
| [docs/test-cases.md](docs/test-cases.md) | Steps, expected results and status for every case |
| [docs/test-report.md](docs/test-report.md) | Latest run results, defects and evidence |
| [docs/prompt-history.md](docs/prompt-history.md) | AI prompts used to build the solution |

## Prerequisites

- Node.js 24+
- Java 11+ (only to generate the Allure report)
- Google Chrome (only for the Playwright MCP server; the tests use Playwright's Chromium)
- Credentials for a QA Sandbox candidate account

## Setup

```bash
npm ci
npx playwright install chromium
cp .env.example .env      # then set TEST_USER_EMAIL and TEST_USER_PASSWORD
```

`.env` is git-ignored. Every variable is documented in [.env.example](.env.example):

| Variable | Required | Purpose |
|---|---|---|
| `BASE_URL` | No | App URL (default `https://qa-sandbox.ni.htec.rs`) |
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | Yes | Shared candidate account |
| `LOCKOUT_USER_EMAIL`, `LOCKOUT_USER_PASSWORD`, `LOCKOUT_THRESHOLD` | No | Dedicated account for the lockout test (TC-LOGIN-06); skipped when unset |
| `EVIDENCE` | No | `1` = screenshot and trace for every test |
| `PUBLIC_REPORT` | No | `1` = safe for publishing: no traces, and no raw Playwright action steps in Allure (both record typed values such as the password). CI sets it |
| `TEST_SEED` | No | Fixed Faker seed to reproduce a failure (the seed is attached to every result) |
| `RUN_ID` | No | Unique run id (CI sets it; defaults to a timestamp) |

## Running tests

| Command | What it runs |
|---|---|
| `npm test` | Whole suite (auth setup runs first automatically) |
| `npm run test:smoke` | `@smoke` tests only |
| `npm run test:api` | API tests (`tests/api`) |
| `npm run test:ui-tests` | UI tests (`tests/auth`, `tests/testcases`) |
| `npm run test:login` / `npm run test:testcase` | One feature |
| `npm run test:evidence` | Whole suite with screenshots and traces for every test |
| `npm run test:headed` | Visible browser, one worker |
| `npm run test:ui` | Playwright UI mode: pick, watch and time-travel through tests |
| `npm run typecheck` | TypeScript strict check |

More Playwright CLI examples:

```bash
npx playwright test -g "should save a test case"        # by title
npx playwright test --grep @critical                     # by tag
npx playwright test tests/auth/login.spec.ts --debug     # step through with the Inspector
```

## Reports

| Report | Location | Open with |
|---|---|---|
| HTML (traces, screenshots, videos) | `reports/html/` | `npm run report` |
| JUnit XML | `reports/junit/results.xml` | CI test summary |
| Allure | `reports/allure-results/` → `reports/allure-report/` | `npm run allure` |
| Raw artifacts | `test-results/` | `npx playwright show-trace test-results/<test>/trace.zip` |

**Published report**: in CI, every run on `main` publishes the Allure report (with history) to GitHub Pages at `https://<owner>.github.io/<repo>/`, and the Playwright HTML report at `https://<owner>.github.io/<repo>/playwright/`. The link also appears in each run's summary.

## CI (GitHub Actions)

The workflow is [.github/workflows/e2e.yml](.github/workflows/e2e.yml). It runs on push to `main`, on pull requests, and manually.

1. It installs dependencies, typechecks, and runs the suite in evidence mode.
2. It uploads `reports/html`, `reports/junit` and `test-results` as the `playwright-reports` artifact for 14 days, even when tests fail.
3. It publishes the JUnit results as a check and in the run summary.
4. On `main`, it generates Allure with the previous run's history and deploys it to GitHub Pages.

Repository setup:
1. **Settings → Secrets and variables → Actions → Secrets**: add `TEST_USER_EMAIL` and `TEST_USER_PASSWORD`, and optionally `LOCKOUT_USER_EMAIL` and `LOCKOUT_USER_PASSWORD`.
2. Optional variable: `BASE_URL`.
3. **Settings → Pages → Source**: select **GitHub Actions**.

## Project layout

```
.
├── CLAUDE.md                  # rules (POM, locators, data, standards, reporting)
├── playwright.config.ts       # single source of global settings
├── .mcp.json                  # Playwright MCP server (browser control for the AI)
├── .github/workflows/e2e.yml  # CI + report publishing
├── docs/                      # strategy, plan, cases, report, prompt history
├── src/
│   ├── pages/                 # page objects (extend BasePage)
│   │   └── components/        # shared UI parts: form fields, switch, test case form, menus
│   ├── fixtures/              # test.extend fixtures, merged in index.ts
│   ├── api/                   # typed API clients (setup, teardown, API tests)
│   ├── data/
│   │   ├── factories/         # buildTestCase, buildUnregisteredCredentials (seeded faker)
│   │   └── static/            # read-only reference data
│   └── utils/                 # env (only place reading process.env), hash, storage-state
└── tests/
    ├── auth.setup.ts          # logs in once, saves playwright/.auth/user.json
    ├── auth/                  # Login UI tests
    ├── testcases/             # New Test Case UI tests
    └── api/                   # Login and Test Cases API tests
```

## Browser control through the MCP server

[.mcp.json](.mcp.json) registers the [Playwright MCP server](https://github.com/microsoft/playwright-mcp). It is installed locally as a dev dependency and uses the installed Google Chrome with a fresh profile per session. Claude Code picks it up automatically (`.claude/settings.json` enables it). You can then ask the assistant to open the sandbox, inspect pages, or replay a flow, and watch it in the Chrome window. To run it standalone: `npm run mcp`.

## Known failing tests

6 tests fail on purpose because they detect product defects. They are not test bugs. Details are in the [test report](docs/test-report.md#3-defects).
- TC-LOGIN-05 ×4: no email-format validation.
- TC-API-AUTH-03: different status codes reveal which accounts exist.
- TC-API-AUTH-05: `500` when the email is missing.
