# Assignment Summary: AI-Accelerated Test Automation (Intermediate)

An automated UI, API and hybrid test suite for the **Login** and **New Test Case** features of the QA Sandbox. It was built with **Claude Code** (used in place of Amazon Q) and the Playwright MCP server, in TypeScript with Playwright. It follows the beginner assignment, whose frozen report stays published at [/beginner/](https://izudinburzic.github.io/e1_automation/beginner/).

## Goals

| Goal | Where it is met |
|---|---|
| Basic and advanced flows, positive and negative | 35 cases: login, Remember me, links, bearer token, logout, invalid sessions, injection input, create, validation, limits, list, edit, delete ([test plan](test-plan.md#5-test-case-summary)) |
| UI + API tests | `tests/auth`, `tests/testcases` (UI) · `tests/api` (API) |
| Hybrid flow with API inside UI tests | `tests/testcases/test-case-list.hybrid.spec.ts`, TC-LOGIN-10/11: the API seeds data and checks results, and the UI does only the behaviour under test |
| Bearer token to speed up UI tests | `tests/auth.setup.ts` logs in through the API and stores the token; no feature test logs in through the UI. Saves 3.6 s per new browser in Chromium and 15.8 s in Firefox ([report §4](test-report.md#4-performance)) |
| Browser network analysis for performance anomalies | `networkMonitor` in `src/fixtures/network.fixture.ts` and `src/utils/network-analysis.ts`; TC-PERF-01 found DEF-12 (Firefox stall) and DEF-14 (uncompressed bundle) |
| API used to skip slow steps | Seeding, verification, cleanup and login all go through the API (`src/api/`, `src/fixtures/api.fixture.ts`) |
| No junk data, tests or report | Fixture teardown, a teardown sweep that fails CI if anything is left, a 24 h stale sweep, `npm run clean` before every run ([CLAUDE.md §10](../CLAUDE.md)) |
| Logging of all API and UI responses | `src/api/base.client.ts` (API) and the network monitor (browser) → `logs/run-<RUN_ID>.jsonl` and per-test `api-log`, `network-log` |
| Reusable rules and prompts | [CLAUDE.md](../CLAUDE.md) (rules) and [prompt-library.md](prompt-library.md) (9 prompt templates) |
| Nightly pipeline YAML | [.github/workflows/nightly.yml](../.github/workflows/nightly.yml): 02:00 UTC, sharded, merged reports, Pages |
| Static code analysis | ESLint with `typescript-eslint`, `eslint-plugin-playwright` and the project rules, plus Prettier: `npm run check`, run in CI |
| Multiple environments | `TEST_ENV` → `config/environments/{dev,staging,prod}.json`; `.env.<env>` secrets; a read-only flag; a nightly input |
| MCP server for browser control | [.mcp.json](../.mcp.json), used to explore the app (test plan §3) |

## What was done, by assignment step

| Step | Done |
|---|---|
| **1. Rules and framework setup** | [CLAUDE.md](../CLAUDE.md) serves as `rules.md`. It extends the beginner rules with: hybrid tests and bearer tokens, logging, network and performance checks, data hygiene, environments, cross-browser and parallel runs, security testing, static analysis, CI pipelines, and AI usage. Reusable prompts are in [prompt-library.md](prompt-library.md) |
| **2. Planning** | [Test plan](test-plan.md) with **35 cases** and [test cases](test-cases.md). It covers: login (positive and negative), storing the bearer token, security checks (tokens, logout, injection, enumeration), New Test Case (create, validation, limits, save errors, all listed), data cleanup, API tests with a hybrid approach, and API performance metrics. The facts behind it come from exploring the app (plan §3) |
| **3. AI-driven setup** | Claude Code built the framework and the tests from the rules and the plan: config, page objects, fixtures, API clients, logging, network monitor, environments, reporting, lint and pipelines. Each piece was run against the sandbox before moving on ([prompt-history.md](prompt-history.md)) |
| **4. Execution and reporting** | Run locally and in GitHub Actions on Chromium and Firefox. HTML, JUnit and Allure reports with a video of every test, the run logs and masked screenshots are published to GitHub Pages. Results and defects are in the [test report](test-report.md) |

## Required deliverables

| Deliverable | Location |
|---|---|
| `rules.md` | [CLAUDE.md](../CLAUDE.md) |
| Test plan (25 cases minimum) | [docs/test-plan.md](test-plan.md) (35 cases) and [docs/test-cases.md](test-cases.md) |
| Repo with framework + UI and API tests | https://github.com/izudinburzic/e1_automation: `src/`, `tests/` |
| Executable scripts | `package.json` scripts, explained in the [README](../README.md#running-tests) |
| Published report with run evidence | [Allure](https://izudinburzic.github.io/e1_automation/) · [Playwright HTML](https://izudinburzic.github.io/e1_automation/playwright/) · [Run logs](https://izudinburzic.github.io/e1_automation/logs/) · [CI runs](https://github.com/izudinburzic/e1_automation/actions) |
| Video recording in the report | A `video` attachment on every browser test (`EVIDENCE=1`) |
| Ready-to-use YAML pipelines | [e2e.yml](../.github/workflows/e2e.yml) (push and PR), [nightly.yml](../.github/workflows/nightly.yml) (nightly) |
| Tests on at least 2 browsers | Chromium and Firefox projects |
| Tests in parallel | `fullyParallel`, 4 workers; nightly shards run as parallel jobs |
| Prompt history or summary | [docs/prompt-history.md](prompt-history.md) |
| Documentation and README | [README.md](../README.md), [test strategy](test-strategy.md), this summary |

## Results

| Test cases | Tests | Passed | Failed | Flaky |
|---|---|---|---|---|
| 35 | 115 | 88 | 27 | 0 |

- **Every failure is a product defect.** The 27 failures come from 12 defects, DEF-01..03 and DEF-06..15. The suite has no known test defects, and repeated runs fail only on the same defects.
- **Highest risks**:
  - logout does not revoke the token (DEF-10);
  - the status code of a failed login reveals whether an account exists (DEF-02);
  - updates and invalid ids get a 502 after 30 s (DEF-06, DEF-07);
  - Firefox page data stalls for 10–26 s (DEF-12).
- **Healthy**:
  - API response times: p95 279 ms for login and under 200 ms for test case calls;
  - every bad token is rejected;
  - injection input is handled safely;
  - the UI list always matches the API.

## Key decisions

- **`CLAUDE.md` as `rules.md`, Claude Code instead of Amazon Q.** The rules load automatically on every prompt, so prompts stay short.
- **API first, UI for the behaviour.** Login, setup, verification and cleanup go through the API, so the browser tests are fast and independent, and they run in parallel on a shared account.
- **Exploring before planning.** The facts behind the plan were checked in the MCP browser, the client bundle and API probes. These include the token format, validation limits and the logout dialog, and they produced most of the defects.
- **Failures stay red.** Tests that find a product defect keep failing, so the report shows the real state of the product.
- **Workarounds measured, not hidden.** Functional tests block `socket.io` and cache static assets to avoid DEF-12 and DEF-14, and the performance spec turns both off so the defects stay visible.
- **Personal data.** The public report text is redacted, and an automatic check blocks publishing if personal data remains. Videos are published as recorded, by the project owner's choice.
- **TypeScript 6.0.** `typescript-eslint` does not support TypeScript 7 yet.
