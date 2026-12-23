# Test Plan: Sandbox (Login and New Test Case)

Related documents: [Test Strategy](test-strategy.md) · [Test Cases](test-cases.md) · [Test Report](test-report.md) · Rules: [CLAUDE.md](../CLAUDE.md)

## 1. Overview

**Scope**: the basic positive and negative flows of the Login and New Test Case features of the Sandbox application, through the UI and the REST API. Items not covered are listed in section 8.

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

## 3. Environment and confirmed facts

| Item | Value |
|---|---|
| Base URL | `https://qa-sandbox.ni.htec.rs` (set via `BASE_URL`) |
| Valid user | Provided out of band, through `TEST_USER_EMAIL` / `TEST_USER_PASSWORD` (never committed) |
| Login | `/login` · `POST /api/candidate/login` → `200 { success, token, refreshToken }` |
| Token refresh | `POST /api/token { refreshToken }` → `200 { success, token, refreshToken }` |
| Test Case List | `/testcases` · `GET /api/candidate/testcases` |
| New Test Case | `/new-testcase` · `POST /api/candidate/testcases` |
| Edit test case | `/edit-testcase/:id` · `GET` / `PUT` / `DELETE /api/candidate/testcases/:id` |
| Dashboard data | `GET /api/candidate/dashboard` |
| Browsers | Chromium 1254 and Firefox 159 (Playwright 1.65) |

Confirmed during exploration (Playwright MCP server, client bundle, API probes; 2026-12-24):

**Session and bearer token**
- **Storage**: after login, the app stores `jwtSandboxToken` and `jwtSandboxRefreshToken` in `localStorage`. There is no session cookie.
- **Access token**: an HS256 JWT valid for **3600 s**, with claims `id`, `first_name`, `last_name`, `email`, `img`, `active`, `candidate_scenario_id`, `type`, `first_login`, `iat` and `exp`. The refresh token is an opaque string, not a JWT.
- **The API requires `Authorization: Bearer <token>`**, and returns `401 Unauthorized` for each of these:
  - no token;
  - a malformed token;
  - a token with a changed payload or a changed `exp`;
  - `alg: none`;
  - the token without the `Bearer` prefix;
  - the refresh token sent as the access token.
- **Client checks**: the client does not verify the token signature. On start, if `exp` is more than 10 s in the past, it calls `/api/token`. If the refresh fails, it clears `localStorage` and redirects to `/login`.
- **Expired token**: the app sends the refresh request **twice**. Both return `500` because the refresh token is invalid. The user ends up on `/login`.
- **Forged, unexpired token**: the app renders the authenticated layout, including the menu and Logout. The list request gets `401` and the page shows a **"Loading..." spinner forever**, with no redirect to login. No data is exposed.
- **Logout**: clicking **Logout** opens a confirmation dialog: "Logout?", "Are you sure you want to log out?", with **Cancel** and **Logout**. These buttons are not exposed with the `button` role. Confirming clears both keys from `localStorage` and redirects to `/login`. After that, protected routes redirect to `/login`.
- **Logout is client-side only**: after logout, the old access token and the old refresh token are still accepted by the API (`200`).
- **Token login is faster than UI login**. Time to the Test Case List in a new context:

  | | UI login | Token injected |
  |---|---|---|
  | Chromium | 5.5 s | 1.9 s |
  | Firefox | 18.0 s | 2.2 s |

**Login form**
- **Validation messages**: "Email is required", "Password is required"; the password must be 6–30 characters long.
- **Login failure message**: "`<email>` is not authorized or wrong email/password combination".
- **Injection payloads are handled safely**: SQL and HTML/script payloads in the email field (`' OR '1'='1' --`, `<script>…`, `"><img onerror…>`) get `401`. The error repeats the payload as **escaped text**, nothing executes, and no dialog opens.

**Test cases**
- **Validation, client and server**: the same rules apply in the app and the API. A whitespace-only value counts as empty.

  | Field | Rule | Message |
  |---|---|---|
  | `title` | required, ≤ 255 | "Title is required" / "Title can not have more than 255 character (n)" |
  | `description` | optional, ≤ 1000 | "Description can not have more than 1000 character (n)" |
  | `expected_result` | required, ≤ 255 | "Expected result is required" / "Expected result can not have more than 255 characters (n)" |
  | `test_steps` | ≥ 1 non-blank step, each ≤ 300 | "There must be at least one test step" / `stepErrors: [{ id, error: "Test step can not have more than 300 characters (n)" }]` |

- **Create**: `POST` returns `200` with an array containing the new record. A record has `id`, `candidate_id`, `title`, `expected_result`, `description`, `automated`, `candidate_scenario_id`, and `test_steps[{ id, testcase_id, value }]`.
- **Not found**: `GET`, `PUT` or `DELETE` on an id that does not exist returns `404` (`"Test case not found"` / `"Test case does not exist"`). The id of another candidate's test case also returns `404` on `GET`, so the record is not exposed.
- **Update**: `PUT` with the body the app sends (the existing step ids, `testcaseId`, `candidate_scenario_id`) returns `200` in about 90 ms.
- **The list is complete**: the UI shows one card per record the API returns (46 of 46, 47 of 47). There is no pagination.
- **Shared account**: the account already holds about 46 test cases from other people (titles starting with `AUTO` and `QA`). Tests must touch only records with the `E2E-` prefix.
- **XSS is handled safely**: HTML in the title, description and steps is stored as-is and rendered as **escaped text** in the list, the preview and the edit form. Nothing executes and no `<img>` is injected.
- **`automated` is coerced**: the API accepts `"yes"` for the boolean `automated` field and stores it as `true`.

**Performance** (10 sequential samples from the API, local network)

| Call | min | avg | p95 | max |
|---|---|---|---|---|
| `POST /api/candidate/login` | 154 ms | 159 ms | 169 ms | 169 ms |
| `GET /api/candidate/testcases` | 55 ms | 58 ms | 62 ms | 62 ms |
| `GET /api/candidate/testcases/:id` | 48 ms | 50 ms | 55 ms | 55 ms |

- **Many `socket.io` requests**: loading the dashboard and then the list makes about **24 `socket.io` long-polling requests**, from about 5 parallel sessions. Several are aborted, and in Firefox `POST /socket.io` returns `400`.
- **Firefox is held up by these requests**: they take up the browser's connections to the host, so `GET /api/candidate/dashboard` and `logo192.png` take about **14 s** in Firefox, against about 0.2 s in Chromium.

**Defects found during exploration** (to be confirmed by automated tests and logged in the test report)

| # | Finding | Severity |
|---|---|---|
| D-a | `PUT /api/candidate/testcases/:id` with new step ids (no `id` of an existing step) saves the change but responds **`502` after a 30 s gateway timeout** | High |
| D-b | A non-numeric id (`/testcases/abc`, `/testcases/1.5`) gets **`502` after 30 s** instead of `400` or `404`, for both `GET` and `DELETE` | Medium |
| D-c | `POST /api/token` with an invalid or missing refresh token returns **`500` (HTML)** instead of `401` | Medium |
| D-d | The "Expected result can not have more than 255 characters (n)" message reports the **title's** length as n, not the length of the expected result | Low |
| D-e | Logout does not revoke tokens on the server: the old access and refresh tokens stay valid until they expire | Medium (security) |
| D-f | A forged or rejected token leaves the user on an endless spinner instead of redirecting to login | Low |
| D-g | Duplicate `socket.io` sessions on each page load make Firefox about 14 s slower | Medium (performance) |
| D-h | An expired session sends the refresh call twice | Low |

**Test-design consequences**
- **Cases that hit the 30 s `502`**: API tests for D-a and D-b would exceed the default 30 s test timeout. Each of those tests gets a `test.slow()` annotation with its reason (CLAUDE.md §4).
- **Logout confirm buttons**: they have no `button` role, so the page object needs a documented locator fallback or `getByText` scoped to the dialog.
- **Performance thresholds**: about 3× the observed p95, so normal variance doesn't fail the suite. That gives `apiP95Ms` = 500 and `slowRequestMs` = 3000.
- **PERF-01**: it is expected to flag D-g in Firefox.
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

## 8. Out of scope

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
