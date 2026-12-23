# Test Strategy: QA Sandbox (Login and New Test Case)

## 1. Purpose and scope

This strategy describes how the basic positive and negative flows of the Login and New Test Case features of the QA Sandbox application (`https://qa-sandbox.ni.htec.rs`) are tested. It sets the test levels, tools, data and environment rules, and the quality gates for the automated suite.

**In scope**
- Candidate login: valid credentials, wrong password, empty fields and email format.
- New Test Case: create with the required fields, required-field validation, and the Test Case List.
- The REST endpoints behind both features: `POST /api/candidate/login` and `/api/candidate/testcases` (create, list, get, delete), with one positive and one negative test each.

**Out of scope**: the wider coverage planned for the intermediate assignment (listed in the test plan, section 8), cross-browser and mobile, performance and load, the internals of the Forgot Password and Admin pages, and the other candidate modules (Playground, Reports, Exam).

## 2. Test levels

| Level | What it verifies | Where |
|---|---|---|
| UI end-to-end | Real user flows in Chrome: what the user sees, validation, persistence in the list | `tests/auth`, `tests/testcases` |
| API | Rules of the backend: status codes, error bodies, validation, persistence | `tests/api` |
| Exploratory (AI-assisted) | Page structure, network calls, client-side logic. Done through the Playwright MCP server and by reading the app's JS bundle | Findings in the test report |

Each rule is verified at the cheapest level that proves it. Required-field rules are checked through the API (fast and precise) and once through the UI (the user sees the errors).

## 3. Risk-based priorities

| Risk | Impact | Coverage |
|---|---|---|
| A valid user cannot log in | Critical: blocks everything | `@smoke @critical` UI + API |
| Wrong credentials are accepted | Critical (security) | UI + API negative tests |
| A test case is lost or saved incomplete | High: core feature | UI create and validation, API create-list-delete and validation |
| Invalid input reaches the backend | Medium | Network-level check that no login request is sent |
| Account enumeration and crashes on malformed requests | Medium (security) | Not covered by the beginner suite; found during exploration and recorded in the test report (DEF-02, DEF-03) |
| Lockout or throttling missing | Medium (security) | Not covered: needs a dedicated account that can safely be locked, and none is available |

## 4. Approach and design rules

- **Framework**: Playwright Test with TypeScript (strict), Page Object Model, and fixtures. The full rule set is in [`CLAUDE.md`](../CLAUDE.md), which serves as this project's `rules.md`. It covers architecture, the locator hierarchy, test data, coding standards, the framework structure and reporting.
- **Locators**: role, label, placeholder and text first. CSS is used only as a documented fallback (`// LOCATOR-FALLBACK:` comment). The app has no `data-testid` attributes and its inputs have no associated labels, so a few validation-message locators use stable class names.
- **Assertions**: web-first assertions for UI, generic matchers for API bodies. Custom messages are added where a failure would otherwise be unclear.
- **Independence**: every test creates its own data and runs in parallel (`fullyParallel`). There are no ordering assumptions.

## 5. Test data

- **Generated data**: factories in `src/data/factories` with a per-test seeded Faker. The seed is a hash of the test title, attached to every result as `faker-seed`, and can be overridden with `TEST_SEED`.
- **Uniqueness**: titles and emails carry `RUN_ID` and the worker index, so parallel runs and CI runs never collide.
- **Static data**: `src/data/static/invalid-emails.json`.
- **Setup and teardown through the API**: preconditions such as "a test case already exists" are created through the API. Every test case created through the UI is registered with the `testCaseCleanup` fixture and deleted after the test, even when the test fails.
- **Credentials**: read only from environment variables through `src/utils/env.ts` (`.env` locally, repository secrets in CI). They are never committed or attached to reports.
- **Report hygiene**: the published report is public, but it must never contain the test account's email, password or name. Reports built for publishing (CI, `PUBLIC_REPORT=1`):
  - contain no traces and no videos;
  - mask personal data in screenshots;
  - redact the values from every error, step and text attachment.

  A leak check (`npm run report:check`) scans every report file and blocks publishing if anything remains. See the README section "Personal data in published reports".

## 6. Environments and tools

| Item | Value |
|---|---|
| Application | `https://qa-sandbox.ni.htec.rs` (shared sandbox) |
| Browser | Chromium (Playwright `Desktop Chrome` device) |
| Runner | Playwright Test 1.65, Node.js 24 |
| Reporting | List or GitHub console, HTML, JUnit XML, Allure |
| Browser control for AI | Playwright MCP server (`.mcp.json`), using the installed Google Chrome |
| CI | GitHub Actions; report published to GitHub Pages |

## 7. Entry and exit criteria

**Entry**: the sandbox is reachable over HTTPS, the test account credentials are configured, and `npm run typecheck` passes.

**Exit**:
- Every `@critical` and `@smoke` test passes.
- Every failure is analysed and either fixed (test defect) or logged (product defect).
- No test passes only on retry. A flaky test is fixed or quarantined with a ticket.

## 8. Defect management

A failing test is first classified as a test defect, an environment issue or a product defect.
- **Product defects** are logged with the failing test, steps, evidence (screenshot, trace, request and response) and a severity.
- **Tests stay red** while the defect is open, so the report shows the real state of the product.
- **Known failures**: once a ticket exists, the test can be marked `test.fail()` with the ticket in an annotation.

## 9. Execution and reporting

- **Local runs**: `npm test`. `npm run test:evidence` captures a screenshot and trace for every test.
- **CI runs**: the workflow runs on every push and pull request. It:
  - uploads the HTML report, JUnit results and raw artifacts for 14 days;
  - shows the JUnit results in the run summary;
  - on `main`, publishes the Allure report (with run history) and the Playwright HTML report to GitHub Pages.
- **Results**: the latest run is documented in the [test report](test-report.md).

## 10. Use of AI

The suite was built with Claude Code as the AI assistant, in place of Amazon Q.
- **Rules and plan first**: `CLAUDE.md` and the test plan define the rules and the scope before any code was generated.
- **Exploring the app**: the AI explored the app with Playwright, and later through the MCP server. It read the client bundle to find routes, validation rules and API endpoints, and probed the API.
- **Generating code**: page objects, fixtures, tests, the CI workflow and these documents were generated from those inputs. Every result was verified by running it against the live sandbox.
- **Prompt history**: the prompts used are listed in [prompt-history.md](prompt-history.md).
