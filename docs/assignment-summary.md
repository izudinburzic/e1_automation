# Assignment Summary: AI-Accelerated Test Automation (Beginner)

Automated test suite for the **Login** and **New Test Case** features of the QA Sandbox app, built with **Claude Code** (used instead of Amazon Q) and the Playwright MCP server, in TypeScript with Playwright.

## What was done, by assignment step

| Step | Done |
|---|---|
| **1. Rules & framework setup** | [CLAUDE.md](../CLAUDE.md) serves as `rules.md`. It defines the Page Object Model architecture, the locator hierarchy (semantic first, CSS/XPath only as a documented fallback), test data rules (factories, seeded Faker, API cleanup), coding standards, fixtures and utilities, and reporting |
| **2. Planning** | [Test plan](test-plan.md) with 8 test cases: Login (valid, wrong password, empty fields, invalid email format) and New Test Case (create and listed, required-field errors), plus one Login API case and one Test Case API case |
| **3. AI-driven setup** | Claude Code generated the framework from the rules and the plan: dependencies, config, folder structure, page objects, fixtures, factories, API clients, UI and API tests, and reporting. It explored the app through Playwright and the MCP server ([`.mcp.json`](../.mcp.json)). Prompts are listed in [prompt-history.md](prompt-history.md) |
| **4. Execution & reporting** | The suite runs against the sandbox locally and in GitHub Actions. HTML, JUnit and Allure reports are published to GitHub Pages, with masked screenshots and run logs as evidence of passing and failing tests |

## Required deliverables

| Deliverable | Location |
|---|---|
| Rules (`rules.md`) | [CLAUDE.md](../CLAUDE.md) |
| Test plan (5–7+ cases) | [docs/test-plan.md](test-plan.md) (8 cases) |
| Repo with framework and tests (UI + API) | https://github.com/izudinburzic/e1_automation: `src/`, `tests/` |
| Scripts to run the tests | `package.json` scripts, explained in the [README](../README.md#running-tests) |
| Published report with run evidence | [Allure report](https://izudinburzic.github.io/e1_automation/) · [Playwright HTML report](https://izudinburzic.github.io/e1_automation/playwright/) · [CI run logs](https://github.com/izudinburzic/e1_automation/actions) |
| Test Strategy | [docs/test-strategy.md](test-strategy.md) |
| Test Plan | [docs/test-plan.md](test-plan.md) |
| Test Cases (minimum 5) | [docs/test-cases.md](test-cases.md) |
| Test Report | [docs/test-report.md](test-report.md) |
| Prompt history | [docs/prompt-history.md](prompt-history.md) |
| README with run instructions | [README.md](../README.md) |

## Results

| Test cases | Tests | Passed | Failed |
|---|---|---|---|
| 8 | 14 | 10 | 4 |

- **Positive and negative scenarios** are covered for both Login and New Test Case, through the UI and the API.
- **The 4 failures are one real product defect** (DEF-01): the login form has no email-format validation, so all 4 invalid email values reach the backend.
- **Further findings** from exploration (account enumeration through status codes, a server error on malformed login, the password stored by Remember me, unlabelled inputs) are documented in the [test report](test-report.md) for the intermediate assignment.

## Key decisions

- **Rules and plan first**: with them in place, the framework, tests and reporting came from 3 main prompts.
- **API for setup and cleanup**: tests create their own data through the API and delete it afterwards, so they can run in parallel on the shared account.
- **No personal data in public reports**: the published report is public, so the test account's email and name are masked in screenshots and redacted from the report text, and an automatic check blocks publishing if any remain.
- **Beginner scope**: 8 basic cases. The broader suite (28 tests) is kept on the [`intermediate`](https://github.com/izudinburzic/e1_automation/tree/intermediate) branch.
