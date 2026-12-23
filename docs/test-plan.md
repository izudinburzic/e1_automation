# Test Plan: Sandbox (Login and New Test Case)

Related documents: [Test Strategy](test-strategy.md) · [Test Cases](test-cases.md) · [Test Report](test-report.md) · Rules: [CLAUDE.md](../CLAUDE.md)

## 1. Overview

**Scope**: the Login feature and the New Test Case feature of the Sandbox application, through the UI and the REST API.

**Objectives**
- Verify the functional, validation, security and usability requirements of both features.
- Cover positive and negative paths for Login, including invalid credentials and lock/throttle behaviour.
- Cover create, validate and save errors for New Test Case, and confirm that saved test cases appear in the Test Case List.
- Verify the same rules at API level where the backend enforces them.

**Browser**: Chrome only (Playwright `chromium` project, `devices['Desktop Chrome']`).

## 2. Test approach

- **Tooling**: Playwright + TypeScript, Page Object Model, as defined in `CLAUDE.md`.
- **UI specs**: `tests/auth/login.spec.ts`, `tests/testcases/new-test-case.spec.ts`.
- **API specs**: `tests/api/auth.api.spec.ts`, `tests/api/test-cases.api.spec.ts`.
- **Tags**: `@smoke`, `@regression`, `@critical`, plus one feature tag (`@auth` or `@testcase`).
- **Data**:
  - each test creates its own data;
  - test cases created by a test are removed in fixture teardown through the API;
  - login credentials come from environment variables via `src/utils/env.ts`.
- **Sessions**: Login tests run with an empty `storageState`. New Test Case tests use the authenticated state stored by `tests/auth.setup.ts`.

## 3. Environment and confirmed facts

| Item | Value |
|---|---|
| Base URL | `https://qa-sandbox.ni.htec.rs` (set via `BASE_URL`) |
| Valid user | Provided out of band, through `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` (never committed) |
| Login route / endpoint | `/login` · `POST /api/candidate/login` (returns `token`, `refreshToken`) |
| Test Case List route | `/testcases` · `GET /api/candidate/testcases` |
| New Test Case route | `/new-testcase` · `POST /api/candidate/testcases` |
| Saved test case route | `/edit-testcase/:id` · `GET/DELETE /api/candidate/testcases/:id` |
| Session storage | JWT in `localStorage` (`jwtSandboxToken`, `jwtSandboxRefreshToken`), no session cookie |
| Lockout policy | Unconfirmed; TC-LOGIN-06 runs only with a dedicated user |

Confirmed during exploration:
- **Field validation copy**: "Email is required", "Password is required", "Title is required", "Expected result is required", "There must be at least one test step".
- **Login failure copy**: "`<email>` is not authorized or wrong email/password combination".
- **Assertion policy**: the UI tests assert that errors are visible, per the original plan, while the API tests assert the exact error bodies.

Changes from the first draft of this plan:
- **TC-LOGIN-06** is conditional. It runs only when `LOCKOUT_USER_EMAIL` / `LOCKOUT_USER_PASSWORD` are set, so the shared account is never locked.
- **TC-LOGIN-07** was reworked. The app keeps the session in `localStorage`, so there is no session cookie whose expiry could be compared. Remember me stores the email and an encrypted password and pre-fills the form on the next visit. The case now verifies that behaviour, and that a session restored from storage stays logged in.

## 4. Requirements traceability

| Requirement | Test case(s) |
|---|---|
| Log in with Email and Password | TC-LOGIN-01, TC-API-AUTH-01 |
| Login button submits and redirects to dashboard | TC-LOGIN-01 |
| Error message when login fails | TC-LOGIN-02, TC-LOGIN-03, TC-LOGIN-06, TC-API-AUTH-02, TC-API-AUTH-03 |
| Failure must not reveal whether an account exists | TC-LOGIN-03, TC-API-AUTH-03 |
| Remember me keeps user logged in longer | TC-LOGIN-07 |
| Forgot Password link | TC-LOGIN-08 |
| Admin link goes to admin login | TC-LOGIN-08 |
| Login link goes to /login or stays | TC-LOGIN-08 |
| Empty field triggers no backend call | TC-LOGIN-04 |
| Email valid format | TC-LOGIN-05 |
| Password required | TC-LOGIN-04, TC-API-AUTH-04 |
| Invalid input handled as a client error | TC-API-AUTH-04, TC-API-AUTH-05 |
| Clear error messages for invalid input | TC-LOGIN-04, TC-LOGIN-05 |
| HTTPS only | TC-LOGIN-09 |
| Password masked | TC-LOGIN-09 |
| Labels and placeholders | TC-LOGIN-09 |
| Remember me visible and easy to use | TC-LOGIN-09 |
| Create test case with Title, Description, Expected Result, Test Steps | TC-NTC-01, TC-NTC-03, TC-API-TC-01 |
| Add multiple steps with Add Test Step | TC-NTC-03 |
| Automated toggle (default off) | TC-NTC-03 |
| Submit saves test case in list | TC-NTC-01, TC-NTC-03, TC-API-TC-01 |
| Back arrow returns to list | TC-NTC-04 |
| Title, Expected Result, Test Steps mandatory | TC-NTC-02, TC-API-TC-02 |
| Empty required fields show errors on submit | TC-NTC-02 |
| Steps listed in order and preserved | TC-NTC-03, TC-API-TC-01 |
| Enter does not submit unless valid | TC-NTC-04 |
| Placeholders "Title", "Description", "Expected Result", "Test step" | TC-NTC-04 |
| Test case API requires authentication | TC-API-TC-03 |

## 5. Test case summary

| ID | Title | Level | Type | Priority | Tags |
|---|---|---|---|---|---|
| TC-LOGIN-01 | Valid login redirects to dashboard | UI | Positive | High | `@smoke @critical @auth` |
| TC-LOGIN-02 | Wrong password shows error | UI | Negative | High | `@regression @auth` |
| TC-LOGIN-03 | Unregistered email shows the same generic error | UI | Negative | Medium | `@regression @auth` |
| TC-LOGIN-04 | Empty fields blocked on frontend, no backend call | UI | Negative | High | `@regression @auth` |
| TC-LOGIN-05 | Invalid email format rejected (4 values) | UI | Negative | Medium | `@regression @auth` |
| TC-LOGIN-06 | Repeated failed attempts lock or throttle (conditional) | UI | Negative | Medium | `@regression @auth` |
| TC-LOGIN-07 | Remember me: session restored, email pre-filled only when on | UI | Positive | Medium | `@regression @auth` |
| TC-LOGIN-08 | Forgot Password, Admin and Login links navigate correctly | UI | Positive | Medium | `@regression @auth` |
| TC-LOGIN-09 | HTTPS, masked password, labels and Remember me | UI | Security/Usability | High | `@regression @auth` |
| TC-NTC-01 | Create test case with required fields and see it in the list | UI | Positive | High | `@smoke @critical @testcase` |
| TC-NTC-02 | Submit with empty required fields shows errors | UI | Negative | High | `@regression @testcase` |
| TC-NTC-03 | Multiple steps keep order, Automated toggle, optional Description | UI | Positive | High | `@regression @testcase` |
| TC-NTC-04 | Placeholders, Enter key and back arrow | UI | Usability | Medium | `@regression @testcase` |
| TC-API-AUTH-01 | Valid credentials return a token | API | Positive | High | `@smoke @critical @auth` |
| TC-API-AUTH-02 | Wrong password rejected with a generic error | API | Negative | High | `@regression @auth` |
| TC-API-AUTH-03 | Unregistered email gets the same response as a wrong password | API | Security | High | `@regression @auth` |
| TC-API-AUTH-04 | Request with no credentials rejected | API | Negative | Medium | `@regression @auth` |
| TC-API-AUTH-05 | Missing email returns a client error, not a server error | API | Negative | Medium | `@regression @auth` |
| TC-API-TC-01 | Create, list and delete a test case | API | Positive | High | `@smoke @critical @testcase` |
| TC-API-TC-02 | Missing Title / Expected Result / Test Steps rejected (3 variants) | API | Negative | High | `@regression @testcase` |
| TC-API-TC-03 | Requests without a token rejected | API | Security | High | `@regression @testcase` |

Detailed steps and expected results for every case are in [test-cases.md](test-cases.md).

## 6. Schedule and deliverables

| Activity | Output |
|---|---|
| Rules and plan | `CLAUDE.md`, this plan |
| Framework and test implementation | `src/`, `tests/`, `playwright.config.ts` |
| Execution and reporting | HTML, JUnit and Allure reports; [test-report.md](test-report.md) |
| CI publishing | `.github/workflows/e2e.yml`, GitHub Pages |

## 7. Entry and exit criteria

**Entry**: the sandbox is reachable over HTTPS, a valid test user exists, and `BASE_URL` and credentials are configured.

**Exit**:
- All Critical and High cases are executed in Chrome.
- Every failure is analysed and logged as a defect or fixed.
- No flaky tests: a test that passes only on retry is fixed or quarantined with a ticket.

## 8. Risks

| Risk | Mitigation |
|---|---|
| The lockout policy is unconfirmed | TC-LOGIN-06 is conditional and uses a dedicated user |
| Lockout testing could block the shared account | Only a dedicated account is used for TC-LOGIN-06 |
| The sandbox account is shared by several people | Unique titles per run and worker; teardown deletes only titles this run created |
| The app has no `data-testid` attributes and unlabelled inputs | Semantic locators where possible; documented CSS fallbacks for validation messages |
| Sandbox downtime or data reset | Setup failures are reported as setup errors, separate from product failures |

## 9. Out of scope

Cross-browser and mobile testing, performance and load testing, the internals of the Forgot Password and Admin login pages (only navigation to them is tested), and the other candidate modules.
