# QA Sandbox E2E Tests

Automated UI, API and hybrid tests for the **Login** and **New Test Case** features of the [QA Sandbox](https://qa-sandbox.ni.htec.rs), built with Playwright and TypeScript using the Page Object Model.

| | |
|---|---|
| Tests | 35 test cases, automated as 115 tests: 39 browser tests on each browser, 36 API tests, 1 auth setup |
| Browsers | Chromium and Firefox, in parallel; API tests run once in the `api` project |
| Reports | Console, HTML, JUnit, Allure, with a video of every test, published to GitHub Pages from CI |
| Latest results | [docs/test-report.md](docs/test-report.md) |
| Published report | [Allure](https://izudinburzic.github.io/e1_automation/) · [Playwright HTML](https://izudinburzic.github.io/e1_automation/playwright/) · [Run logs](https://izudinburzic.github.io/e1_automation/logs/) · [Beginner report (frozen)](https://izudinburzic.github.io/e1_automation/beginner/) · [CI runs](https://github.com/izudinburzic/e1_automation/actions) |

## Documentation

| Document | Content |
|---|---|
| [docs/assignment-summary.md](docs/assignment-summary.md) | **Start here**: every assignment requirement and where it is met |
| [CLAUDE.md](CLAUDE.md) | **Rules** (the assignment's `rules.md`): architecture, locators, data, coding standards, hybrid tests, logging, performance, data hygiene, environments, security, static analysis, CI, AI usage |
| [docs/prompt-library.md](docs/prompt-library.md) | Reusable AI prompts for future projects |
| [docs/test-strategy.md](docs/test-strategy.md) | Scope, test levels, risks, data, environments, tools, entry and exit criteria, use of AI |
| [docs/test-plan.md](docs/test-plan.md) | Approach, confirmed facts about the app, traceability, the 35 cases, risks |
| [docs/test-cases.md](docs/test-cases.md) | Steps, data and expected results for every case |
| [docs/test-report.md](docs/test-report.md) | Results, defects (DEF-01..15), performance figures, evidence |
| [docs/prompt-history.md](docs/prompt-history.md) | The prompts used to build the solution |

## Prerequisites

- **Node.js 24+**.
- **Java 11+**: only needed to generate the Allure report.
- **Google Chrome**: only needed for the Playwright MCP server. The tests use Playwright's own Chromium and Firefox.
- **Credentials** for a QA Sandbox candidate account.

## Setup

```bash
npm ci
npx playwright install chromium firefox
cp .env.example .env      # then set TEST_USER_EMAIL and TEST_USER_PASSWORD
```

`.env` and `.env.<environment>` are git-ignored. Every variable is documented in [.env.example](.env.example):

| Variable | Required | Purpose |
|---|---|---|
| `TEST_USER_EMAIL`, `TEST_USER_PASSWORD` | Yes | The shared candidate account |
| `TEST_ENV` | No | `dev` (default), `staging` or `prod`; see [Environments](#environments) |
| `BASE_URL` | No | Overrides the environment's URL for one run |
| `EVIDENCE` | No | `1` = video, screenshot and trace for every test |
| `PUBLIC_REPORT` | No | `1` = safe to publish (CI sets it); see [Personal data](#personal-data-in-published-reports) |
| `REDACT_VALUES` | No | Extra comma-separated values to redact, for example the account holder's name |
| `LOG_LEVEL` | No | `debug`, `info` (default), `warn` or `error` for the run log |
| `TEST_SEED` | No | Fixed Faker seed to reproduce a failure (the seed is attached to every result) |
| `RUN_ID` | No | Unique run id (CI sets it; defaults to the run start time) |

## Running tests

| Command | What it runs |
|---|---|
| `npm test` | Whole suite: auth setup, then the `api`, `chromium` and `firefox` projects in parallel |
| `npm run test:chromium` / `test:firefox` | One browser (with the setup) |
| `npm run test:api` | API tests only |
| `npm run test:ui-tests` | Browser tests on both browsers |
| `npm run test:login` / `test:testcase` | One feature (`tests/auth`, `tests/testcases`) |
| `npm run test:smoke` / `test:performance` | `@smoke` / `@performance` tests |
| `npm run test:dev` / `test:staging` | Whole suite against one environment |
| `npm run test:evidence` | Whole suite with a video, screenshot and trace for every test |
| `npm run test:public` | Whole suite as CI runs it: videos, masked screenshots, redacted report text |
| `npm run report:check` | Scans `reports/`, `test-results/` and `logs/` for the account email, password and `REDACT_VALUES`; fails if any is found |
| `npm run test:headed` | Chromium, visible browser, one worker |
| `npm run test:ui` | Playwright UI mode: pick, watch and time-travel through tests |
| `npm run check` | Static analysis: typecheck, ESLint and Prettier |
| `npm run lint:fix` / `format` | Fix lint findings and formatting automatically |
| `npm run clean` | Remove generated output (`npm test` and every `test:*` script run it first) |

More Playwright CLI examples:

```bash
npx playwright test -g "should store a bearer token"           # by title
npx playwright test --grep @critical                            # by tag
npx playwright test tests/auth/session.spec.ts --project=firefox
npx playwright test --project=chromium --repeat-each=3          # flakiness check
npx playwright test tests/auth/login.spec.ts --debug            # step through with the Inspector
```

## How the suite works

- **Bearer-token sessions**:
  - The `setup` project logs in once through the API and stores the token in `localStorage` in `playwright/.auth/user.json`. Browser tests start logged in.
  - API tests reuse one token per worker.
  - Only the login specs use the login form. This saves about 3.6 s per new browser context in Chromium and about 16 s in Firefox.
- **Hybrid tests** (`*.hybrid.spec.ts`, and some session tests): the API creates the data and checks the result, and the browser does only the behaviour under test.
- **Logging**:
  - Every API call is logged by `src/api/base.client.ts`, with method, path, status, duration and bodies.
  - Every browser response, console error and page error is logged by the network monitor.
  - Each test gets `api-log`, `network-log` and `network-summary` attachments, and the whole run is in `logs/run-<RUN_ID>.jsonl`.
  - Tokens, passwords and the account email are always replaced by `[redacted]`.
- **Network analysis**: error responses, failed requests, slow or oversized responses, and API calls repeated within one page load are added to each test as `network-anomaly` annotations. `tests/performance` asserts on them. API performance tests attach `api-metrics` (min, avg, p95, max).
- **Network options for functional tests**: by default, functional tests:
  - block the app's `socket.io` channel, which makes Firefox page loads stall for 10–26 s (DEF-12);
  - serve static assets from a cache shared by the run's workers, like a returning user's browser cache.

  The performance spec turns both off.
- **No leftover data**:
  - Every record is titled `E2E-<UTC stamp>-<run>-<project>-w<worker> …`.
  - Fixtures delete what they create, even when a test fails.
  - Global teardown sweeps anything left from the run, and fails CI if it finds any.
  - Global setup removes `E2E-` records more than 24 h old, left behind by crashed runs.
  - Records without the prefix are never touched.
- **Parallelism**: `fullyParallel` with 4 workers. More overloads the shared sandbox, which serves 2.2 MB of uncompressed JavaScript (DEF-14).

## Environments

`TEST_ENV` selects `config/environments/<name>.json`: `baseURL`, performance thresholds and a `readOnly` flag. Secrets are loaded from `.env.<TEST_ENV>` first, then `.env`.

| Environment | URL | Notes |
|---|---|---|
| `dev` (default) | `https://qa-sandbox.ni.htec.rs` | The real sandbox |
| `staging` | template | Set its `baseURL` when a staging sandbox exists |
| `prod` | template | `readOnly: true`: tests that create data are skipped |

## Static analysis

[eslint.config.mjs](eslint.config.mjs) uses `typescript-eslint` strict type-checked rules, `eslint-plugin-playwright`, and the project rules from `CLAUDE.md` as errors. For example:
- no page access or `@playwright/test` imports in specs;
- no assertions, API calls or env access in page objects;
- no `process.env` outside `src/utils/env.ts`;
- no `Math.random`/`Date.now` in tests and factories;
- no fixed sleeps, `console` or `test.only`.

Prettier formats code and config, and `.gitattributes` keeps LF line endings. TypeScript is pinned to 6.0, because `typescript-eslint` does not support TypeScript 7 yet.

## Reports and logs

| Output | Location | Open with |
|---|---|---|
| HTML (videos, screenshots, traces, attachments) | `reports/html/` | `npm run report` |
| JUnit XML | `reports/junit/results.xml` | CI test summary |
| Allure | `reports/allure-results/` → `reports/allure-report/` | `npm run allure` |
| Run log (JSON lines) | `logs/run-<RUN_ID>.jsonl` | Any text editor, or `jq` |
| Raw artifacts | `test-results/` | `npx playwright show-trace test-results/<test>/trace.zip` |

All of these are git-ignored and removed by `npm run clean` before every run.

## CI (GitHub Actions)

**[e2e.yml](.github/workflows/e2e.yml)** runs on push to `main`, on pull requests, and on demand:
1. Static analysis (`npm run check`).
2. The whole suite on both browsers, with `EVIDENCE=1 PUBLIC_REPORT=1`.
3. Allure with history, the frozen `/beginner/` report, the run logs, and the leak check. **If personal data is found, nothing is uploaded or published.**
4. The `playwright-reports` artifact (14 days) and the JUnit summary.
5. On `main`, deployment to GitHub Pages.

**[nightly.yml](.github/workflows/nightly.yml)** runs every night at 02:00 UTC, and on demand through **Actions → Nightly regression → Run workflow**, where you choose the environment and the browsers:
1. Static analysis, and a shard plan: the `api` project once, and each browser in 2 shards.
2. One job per shard, in parallel. Each writes a blob report, has its own `RUN_ID`, and uploads its run log.
3. A merge job that builds HTML, JUnit and Allure, adds the logs, runs the leak check, uploads the artifacts and publishes the JUnit summary.
4. Deployment to Pages from `main`. Both workflows share one deployment queue.

**Repository setup**:
1. **Settings → Secrets and variables → Actions → Secrets**: add `TEST_USER_EMAIL` and `TEST_USER_PASSWORD`. Adding `REDACT_VALUES` with the account holder's name is recommended.
2. **Optional variable**: `BASE_URL`. Optional GitHub Environments `dev`, `staging`, `prod` can hold per-environment secrets, which override the repository ones.
3. **Settings → Pages → Source**: select **GitHub Actions**.

## Personal data in published reports

The published report is public: a free GitHub account only offers public Pages. With `PUBLIC_REPORT=1`:

| Source | Protection |
|---|---|
| Report text: errors, step titles, console output, text attachments, logs | Redacted to `[redacted]` by `src/reporters/redaction.reporter.ts` and the logger |
| Screenshots | Taken with the email field, the login error and the dashboard name blacked out |
| Playwright traces (they record typed values and request bodies) | Turned off |
| Raw Allure action steps (`Fill "<value>"`) | Turned off |
| Anything missed | `npm run report:check` scans every report and log file, including zipped data, and blocks publishing |
| **Videos** | **Published as recorded, by the project owner's decision.** They show the account email (typed on login) and name (on the dashboard). The password field is masked by the browser |

## Project layout

```
.
├── CLAUDE.md                     # rules
├── playwright.config.ts          # projects, timeouts, reporters (single source of settings)
├── playwright.merge.config.ts    # merges nightly shards
├── eslint.config.mjs             # static analysis with the project rules
├── config/environments/          # dev, staging, prod
├── .github/workflows/            # e2e.yml, nightly.yml
├── .mcp.json                     # Playwright MCP server (browser control for the AI)
├── docs/                         # strategy, plan, cases, report, prompts
├── scripts/                      # clean, report leak check
├── src/
│   ├── api/                      # logging base client, auth and test case clients, cleanup sweep
│   ├── data/                     # factories (seeded faker) and static data (limits, payloads)
│   ├── fixtures/                 # data → api → network → pages, merged in index.ts
│   ├── pages/                    # page objects (extend BasePage)
│   │   └── components/           # form, dialog, menus, switch, personal-data masks
│   ├── reporters/                # reporter list, redaction reporter
│   ├── utils/                    # env, logger, jwt, metrics, network analysis, storage state
│   ├── global-setup.ts           # sweeps stale test data
│   └── global-teardown.ts        # sweeps and verifies the run's data
└── tests/
    ├── auth.setup.ts             # API login, stores the bearer token
    ├── auth/                     # login and session UI tests
    ├── testcases/                # New Test Case UI and hybrid tests
    ├── api/                      # Login and Test Case API tests, data cleanup
    └── performance/              # network analysis
```

## Browser control through the MCP server

[.mcp.json](.mcp.json) registers the [Playwright MCP server](https://github.com/microsoft/playwright-mcp). It runs the installed Google Chrome with a fresh profile per session, and Claude Code picks it up automatically. You can then ask the assistant to open the sandbox, inspect a page or replay a flow, and watch it in the Chrome window. To run it standalone: `npm run mcp`.

## Known failing tests

27 tests fail on purpose. Each detects an open product defect, and none is a test bug:

| Project | Failures |
|---|---|
| API | 8: DEF-02, 03, 06, 07 ×2, 08 ×2, 09 |
| Chromium | 9: DEF-01 ×4, 10, 11, 13, 15, 14 |
| Firefox | 10: the same 9, plus DEF-12 |

Details are in the [test report](docs/test-report.md#3-defects).
