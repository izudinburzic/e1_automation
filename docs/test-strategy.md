# Test Strategy: QA Sandbox (Login and New Test Case), Intermediate

## 1. Purpose and scope

This strategy describes how the Login and New Test Case features of the QA Sandbox (`https://qa-sandbox.ni.htec.rs`) are tested at the intermediate level:
- basic and advanced flows;
- positive, negative, security and performance scenarios;
- UI, API and hybrid tests;
- two browsers in parallel;
- a nightly pipeline that publishes the report.

It sets the test levels, tools, data and environment rules, and the quality gates. The [test plan](test-plan.md) lists the cases, and [CLAUDE.md](../CLAUDE.md) holds the coding rules.

**In scope**
- **Candidate login**: credentials, input validation, Remember me, navigation links, form security.
- **Session**: bearer-token storage, refresh, logout, and protected routes and endpoints with missing, expired or forged tokens.
- **New Test Case**: create, required fields, length limits, injection input, the complete list, edit and delete.
- **REST endpoints**: `POST /api/candidate/login`, `POST /api/token`, and `/api/candidate/testcases` (list, create, get, update, delete).
- **Performance**: API response-time metrics and network anomalies on page load.
- **Data hygiene**: no test data or generated files left behind.

**Out of scope**: see the test plan, section 8. In short: lockout, load testing, mobile and WebKit, the other modules, and changing other candidates' data.

## 2. Test levels

| Level | What it verifies | Where |
|---|---|---|
| API | Backend rules: status codes, exact error bodies, validation, authorization, response times | `tests/api` (the `api` project, run once) |
| Hybrid | The UI and the backend agree: data arranged and verified through the API, only the behaviour under test in the UI | `*.hybrid.spec.ts`, hybrid tests in `tests/auth/session.spec.ts` |
| UI end-to-end | What the user sees: flows, validation messages, navigation, session handling | `tests/auth`, `tests/testcases` |
| Performance | API percentiles (in the API specs) and network anomalies in the browser | `tests/performance`, `*-06` API cases |
| Exploratory (AI-assisted) | Page structure, client logic, network behaviour, through the Playwright MCP server, the client bundle and API probes | Test plan, section 3 |

Each rule is verified at the cheapest level that proves it:
- **Validation matrices** (every field, every limit) run through the API.
- **The UI** checks each kind of message once.
- **Hybrid tests** replace long UI setup.

## 3. Risk-based priorities

| Risk | Impact | Coverage |
|---|---|---|
| A valid user cannot log in or reach their data | Critical | `@smoke @critical`: TC-LOGIN-01, TC-API-AUTH-01, TC-NTC-01 |
| Protected data reachable without a valid session | Critical (security) | TC-API-TC-03 (7 token variants), TC-LOGIN-12, TC-LOGIN-10 |
| A session survives logout | High (security) | TC-LOGIN-11 (browser and server) |
| A test case is lost, saved incomplete, or missing from the list | High | TC-NTC-01/07/08/09, TC-API-TC-01/04 |
| Invalid input saved, or injection executed | High | TC-NTC-02/05/06, TC-API-TC-02, TC-LOGIN-13 |
| Account enumeration, server errors on malformed input | Medium (security) | TC-API-AUTH-03/04/05, TC-API-TC-05 |
| Slow responses, or browser-specific network problems | Medium | TC-API-AUTH-06, TC-API-TC-06, TC-PERF-01 on both browsers |
| Test data left on the shared account | Medium (hygiene) | TC-DATA-01, global setup and teardown |
| Lockout or throttling missing | Medium (security) | Not covered (no lockable account) |

## 4. Approach and design rules

- **Framework**: Playwright Test with TypeScript (strict), Page Object Model, and fixtures. Every rule is in [CLAUDE.md](../CLAUDE.md), the project's `rules.md`, and is enforced where possible by ESLint (`npm run lint`).
- **Bearer-token sessions**:
  - The setup project logs in through the API and writes the token into the stored state.
  - UI tests start logged in, and only the login specs use the login form.
  - This cuts about 3.6 s (Chromium) and about 16 s (Firefox) of UI login from every new browser context.
- **Hybrid tests**: the API arranges and verifies, and the UI acts. The tests compare the API record with the factory object, never with values read from the UI.
- **Locators**: role, label, placeholder and text first. CSS only as a documented fallback. The app has no `data-testid` attributes, its inputs have no associated labels, and its dialog buttons have no `button` role, so a few fallbacks are needed.
- **Assertions**:
  - web-first for UI;
  - exact bodies for API;
  - `expect.soft` only for independent fields on one screen.
- **Known slow defects** (DEF-06, DEF-07: `502` after 30 s): those tests assert "responds within 5 s", so they fail quickly with a clear message. They are marked `test.slow()` with the reason.
- **Independence and parallelism**:
  - `fullyParallel` on both browsers at once;
  - no shared mutable state;
  - `uniqueKey` = run, project and worker.

## 5. Test data

- **Generated data**: factories in `src/data/factories` with a per-test seeded Faker. The seed is attached to every result, and `TEST_SEED` overrides it.
- **Static data**:
  - `src/data/static/invalid-emails.json`;
  - `src/data/static/injection-payloads.json`;
  - field limits (255 / 1000 / 255 / 300).
- **Ownership**:
  - Every record a test creates starts with `E2E-<RUN_ID>-<project>-w<worker>`.
  - The account is shared and already holds other people's records, so tests never count, change or delete records without that prefix.
- **Cleanup, at three levels**:
  1. Fixture teardown deletes what the test created, even when it fails.
  2. `global-teardown.ts` sweeps whatever the run left and fails CI if anything remained.
  3. `global-setup.ts` removes `E2E-` records older than 24 h, left behind by crashed runs.
- **Generated files**:
  - `npm test` first removes `reports/`, `test-results/`, `blob-report/` and `logs/`, so old results never mix with new ones.
  - Nothing generated is committed.
- **Secrets**: read only through `src/utils/env.ts` (`.env.<TEST_ENV>`, `.env`, or CI secrets). They are never committed, logged or attached; the logger and the report redaction replace them with `[redacted]`.

## 6. Environments, browsers and tools

| Item | Value |
|---|---|
| Environments | `TEST_ENV` = `dev` (default, the sandbox) or `staging` (template), from `config/environments/*.json`. A `readOnly` environment skips the tests that create data |
| Browsers | Chromium (`Desktop Chrome`) and Firefox (`Desktop Firefox`), in parallel. API tests run once, in the `api` project |
| Runner | Playwright Test 1.65, Node.js 24 |
| Static analysis | ESLint 9 (`typescript-eslint` strict-type-checked, `eslint-plugin-playwright`, project rules), Prettier, `tsc --noEmit` |
| Logging | JSON lines in `logs/run-<RUN_ID>.jsonl`, plus `api-log` and `network-log` attachments on each test |
| Reporting | List or GitHub console, HTML, JUnit XML, Allure, with a video of every test |
| Browser control for AI | Playwright MCP server (`.mcp.json`) |
| CI | GitHub Actions: `e2e.yml` (push and PR), `nightly.yml` (02:00 UTC and manual); report on GitHub Pages |

## 7. Entry and exit criteria

**Entry**:
- the sandbox is reachable over HTTPS;
- the credentials for `TEST_ENV` are configured;
- `npm run lint`, `npm run format:check` and `npm run typecheck` pass.

**Exit**:
- Every case is executed on both browsers.
- Every `@critical` and `@smoke` test passes, unless it is linked to an open product defect.
- Every failure is classified.
- No test is flaky under `--repeat-each=3`.
- No `E2E-` records remain, and `git status` is clean.

## 8. Defect management

- A failing test is first classified as a test defect, an environment issue or a product defect, using the trace, video, `api-log` and `network-log`.
- **Product defects** are logged in the [test report](test-report.md) with the failing test, steps, evidence and severity:
  - DEF-01..05 come from the earlier suite;
  - DEF-06..13 come from the intermediate exploration.
- **Tests stay red** while the defect is open, so the report shows the real state of the product. Once a ticket exists, a known failure can be marked `test.fail()` with the ticket in an annotation.
- **Performance anomalies** in ordinary tests are added as annotations and do not fail the test. Only `tests/performance` fails on them.

## 9. Execution and reporting

- **Local runs**:
  - `npm test` runs both browsers and the API project in parallel;
  - `npm run test:evidence` records a video, screenshots and a trace for every test.
- **Pull requests and `main`** (`e2e.yml`):
  - lint, format check and typecheck, then the whole suite;
  - uploads the reports and artifacts for 14 days and shows the JUnit results in the run summary;
  - on `main`, publishes Allure and the Playwright HTML report to GitHub Pages.
- **Nightly** (`nightly.yml`):
  - the whole regression, sharded per browser, using the `blob` reporter;
  - one job merges the shards into HTML, JUnit and Allure (with history);
  - the leak check runs before publishing;
  - the report is published to Pages, and the summary links it.
- **Personal data**:
  - **Text**: redacted from the report text.
  - **Screenshots**: masked.
  - **Traces**: off in public reports.
  - **Videos**: published raw, by the project owner's decision, so they show the test account's email and name.
- **Results**: the latest run is documented in the [test report](test-report.md).

## 10. Use of AI

The suite is built with **Claude Code** as the AI assistant, in place of Amazon Q, with the **Playwright MCP server** for browser control.
- **Rules and prompts first**:
  - [CLAUDE.md](../CLAUDE.md) holds the rules, and Claude Code loads it on every prompt.
  - [prompt-library.md](prompt-library.md) holds reusable prompts for future projects.
- **Explore before writing**: the facts in test plan section 3 came from the MCP browser, the client bundle and API probe scripts. Credentials and tokens were never shown in a prompt or in the output.
- **Generate, run, classify**: every generated test is run against the sandbox in the same step, and each failure is classified before the result is reported.
- **Prompt history**: in [prompt-history.md](prompt-history.md).
