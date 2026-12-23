# Test Plan: Sandbox (Login and New Test Case)

Related documents: [Test Strategy](test-strategy.md) · [Test Cases](test-cases.md) · [Test Report](test-report.md) · Rules: [CLAUDE.md](../CLAUDE.md)

## 1. Overview

**Scope**: the basic positive and negative flows of the Login and New Test Case features of the Sandbox application, through the UI and the REST API. This is the beginner-level suite. Further coverage is planned for the intermediate assignment (see section 8).

**Objectives**
- Login: a valid user can log in, and invalid credentials or invalid input are rejected with an error.
- New Test Case: a test case with the required fields is saved and listed, and missing required fields are reported without saving.
- API: the same core rules hold at API level, for login and for creating test cases.

**Browser**: Chrome only (Playwright `chromium` project, `devices['Desktop Chrome']`).

## 2. Test approach

- **Tooling**: Playwright + TypeScript, Page Object Model, as defined in `CLAUDE.md`.
- **UI specs**: `tests/auth/login.spec.ts`, `tests/testcases/new-test-case.spec.ts`.
- **API specs**: `tests/api/auth.api.spec.ts`, `tests/api/test-cases.api.spec.ts`.
- **Tags**: `@smoke`, `@regression`, `@critical`, plus one feature tag (`@auth` or `@testcase`).
- **Data**:
  - each test creates its own data;
  - test cases created by a test are removed through the API in fixture teardown;
  - credentials come from environment variables via `src/utils/env.ts`.
- **Sessions**: Login tests start with no session. New Test Case tests use the session saved by `tests/auth.setup.ts`.

## 3. Environment

| Item | Value |
|---|---|
| Base URL | `https://qa-sandbox.ni.htec.rs` (set via `BASE_URL`) |
| Valid user | Provided out of band, through `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` (never committed) |
| Login | `/login` · `POST /api/candidate/login` (returns `token`, `refreshToken`) |
| Test Case List | `/testcases` · `GET /api/candidate/testcases` |
| New Test Case | `/new-testcase` · `POST /api/candidate/testcases` |
| Delete / get a test case | `DELETE` / `GET /api/candidate/testcases/:id` |

Confirmed during exploration:
- **Validation messages**: "Email is required", "Password is required", "Title is required", "Expected result is required", "There must be at least one test step".
- **Login failure message**: "`<email>` is not authorized or wrong email/password combination".
- **Assertion policy**: UI tests assert that the error is visible; API tests assert the exact error body.

## 4. Requirements traceability

| Requirement | Test case(s) |
|---|---|
| Log in with Email and Password; Login redirects to the dashboard | TC-LOGIN-01, TC-API-01 |
| Error message when login fails | TC-LOGIN-02, TC-API-01 |
| Empty fields are blocked without a backend call; password is required | TC-LOGIN-03 |
| Email must have a valid format | TC-LOGIN-04 |
| Create a test case with Title, Expected Result and Test Steps; it is saved in the list | TC-NTC-01, TC-API-02 |
| All previously created test cases are still listed | TC-NTC-01 |
| Title, Expected Result and Test Steps are mandatory; empty fields show errors on submit | TC-NTC-02, TC-API-02 |

## 5. Test case summary

| ID | Title | Level | Type | Priority | Tags |
|---|---|---|---|---|---|
| TC-LOGIN-01 | Valid login opens the dashboard | UI | Positive | High | `@smoke @critical @auth` |
| TC-LOGIN-02 | Wrong password shows an error and creates no session | UI | Negative | High | `@regression @auth` |
| TC-LOGIN-03 | Empty fields are blocked without a backend call | UI | Negative | High | `@regression @auth` |
| TC-LOGIN-04 | Invalid email format is rejected (4 values) | UI | Negative | Medium | `@regression @auth` |
| TC-NTC-01 | Test case with required fields is saved and listed | UI | Positive | High | `@smoke @critical @testcase` |
| TC-NTC-02 | Empty required fields show errors and nothing is saved | UI | Negative | High | `@regression @testcase` |
| TC-API-01 | Login API: valid credentials return a token; wrong password is rejected | API | Positive + Negative | High | `@smoke @critical @auth`, `@regression @auth` |
| TC-API-02 | Test case API: create, list, delete; missing title is rejected | API | Positive + Negative | High | `@smoke @critical @testcase`, `@regression @testcase` |

That is 8 test cases with 4 positive and 6 negative scenarios, automated as 13 tests plus the login setup. TC-LOGIN-04 has one test per invalid value, and each API case has one positive and one negative test. Steps and expected results are in [test-cases.md](test-cases.md).

## 6. Entry and exit criteria

**Entry**: the sandbox is reachable over HTTPS, a valid test user exists, and `BASE_URL` and the credentials are configured.

**Exit**:
- All 8 cases are executed in Chrome, and all `@critical` tests pass.
- Every failure is analysed and logged as a defect or fixed.
- No flaky tests.

## 7. Risks

| Risk | Mitigation |
|---|---|
| The sandbox account is shared by several people | Unique titles per run and worker; teardown deletes only what this run created |
| The app has no `data-testid` attributes and unlabelled inputs | Semantic locators where possible; documented CSS fallbacks for validation messages |
| The published report is public | Personal data is masked and redacted, and a leak check blocks publishing (see README) |

## 8. Out of scope (planned for the intermediate assignment)

- **Login**:
  - an unregistered email shows the same message as a wrong password;
  - Remember me;
  - the navigation links (Forgot Password, Admin);
  - HTTPS, password masking and labels;
  - lockout or throttling.
- **New Test Case**:
  - step order;
  - the Automated toggle;
  - placeholders, the Enter key and the back arrow.
- **API**:
  - status codes for unregistered emails and malformed requests;
  - the other required fields;
  - requests without a token.
- **Not planned**: cross-browser, mobile, performance and load testing.

The full intermediate suite is kept on the `intermediate` branch.
