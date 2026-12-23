# QA Sandbox E2E Tests

Automated UI and API tests for the **Login** and **New Test Case** features of the [QA Sandbox](https://qa-sandbox.ni.htec.rs), built with Playwright and TypeScript using the Page Object Model.

| | |
|---|---|
| Tests | 8 test cases: 14 tests (9 UI, 4 API, 1 auth setup) |
| Browser | Chromium (Desktop Chrome) |
| Reports | Console, HTML, JUnit, Allure, published to GitHub Pages from CI |
| Latest results | [docs/test-report.md](docs/test-report.md) |
| Published report | [Allure](https://izudinburzic.github.io/e1_automation/) · [Playwright HTML](https://izudinburzic.github.io/e1_automation/playwright/) · [CI runs](https://github.com/izudinburzic/e1_automation/actions) |

## Documentation

| Document | Content |
|---|---|
| [docs/assignment-summary.md](docs/assignment-summary.md) | **Start here**: what was done for each assignment step, with links to every deliverable |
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
| `EVIDENCE` | No | `1` = screenshot and trace for every test |
| `PUBLIC_REPORT` | No | `1` = safe for publishing (CI sets it). See [Personal data in published reports](#personal-data-in-published-reports) |
| `REDACT_VALUES` | No | Extra comma-separated values to redact, for example the account holder's name |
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
| `npm run test:public` | Whole suite as CI runs it: masked screenshot for every test, personal data redacted |
| `npm run report:check` | Scans `reports/` and `test-results/` for the account email, password and `REDACT_VALUES`; fails if any is found |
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

1. It installs dependencies, typechecks, and runs the suite with `EVIDENCE=1 PUBLIC_REPORT=1`.
2. It generates Allure, using the previous run's history on `main`.
3. It runs `npm run report:check`. **If any personal data is found, nothing is uploaded or published.**
4. It uploads the HTML, JUnit and Allure reports and `test-results` as the `playwright-reports` artifact for 14 days, even when tests fail.
5. It publishes the JUnit results as a check and in the run summary.
6. On `main`, it deploys the reports to GitHub Pages.

Repository setup:
1. **Settings → Secrets and variables → Actions → Secrets**:
   - add `TEST_USER_EMAIL` and `TEST_USER_PASSWORD`;
   - recommended: add `REDACT_VALUES` with the account holder's name;
2. Optional variable: `BASE_URL`.
3. **Settings → Pages → Source**: select **GitHub Actions**.

## Personal data in published reports

The published report is public: a free GitHub account only offers public Pages. The test account's email, password and name must therefore never reach it. With `PUBLIC_REPORT=1`:

| Source of personal data | Protection |
|---|---|
| Playwright traces (record typed values and API request bodies) | Turned off |
| Videos (cannot be masked) | Turned off |
| Screenshots (the login error repeats the email; the email field shows it; the dashboard shows the name) | Taken by the `page` fixture with those areas blacked out (`src/pages/components/personal-data.component.ts`) |
| Error messages, step titles, console output, text attachments (for example the page snapshot of a failed test) | Redacted to `[redacted]` by `src/reporters/redaction.reporter.ts`, which runs before the HTML, JUnit and Allure reporters |
| Raw Playwright action steps in Allure (`Fill "<value>"`) | Turned off (`detail: false`) |
| Anything missed | `npm run report:check` scans every report file, including the zipped data inside the HTML report, and blocks publishing |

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
│   ├── reporters/             # redaction reporter for public reports
│   └── utils/                 # env (only place reading process.env), hash, redact, storage-state
├── scripts/
│   └── check-report-leaks.ts  # blocks publishing a report that contains personal data
└── tests/
    ├── auth.setup.ts          # logs in once, saves playwright/.auth/user.json
    ├── auth/                  # Login UI tests
    ├── testcases/             # New Test Case UI tests
    └── api/                   # Login and Test Cases API tests
```

## Browser control through the MCP server

[.mcp.json](.mcp.json) registers the [Playwright MCP server](https://github.com/microsoft/playwright-mcp). It is installed locally as a dev dependency and uses the installed Google Chrome with a fresh profile per session. Claude Code picks it up automatically (`.claude/settings.json` enables it). You can then ask the assistant to open the sandbox, inspect pages, or replay a flow, and watch it in the Chrome window. To run it standalone: `npm run mcp`.

## Known failing tests

4 tests fail on purpose: TC-LOGIN-04 runs once for each of 4 invalid email formats, and each run detects product defect DEF-01 (no email-format validation). These are not test bugs. Details are in the [test report](docs/test-report.md#3-defects).

The wider intermediate suite (28 tests, including checks for DEF-02 and DEF-03) is kept on the [`intermediate`](https://github.com/izudinburzic/e1_automation/tree/intermediate) branch.
