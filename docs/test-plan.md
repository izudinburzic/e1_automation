# Test Plan: Sandbox (Login and New Test Case), Intermediate

Related documents: [Test Strategy](test-strategy.md) · [Test Cases](test-cases.md) · [Test Report](test-report.md) · Rules: [CLAUDE.md](../CLAUDE.md) · Prompts: [prompt-library.md](prompt-library.md)

## 1. Overview

**Scope**: the Login and New Test Case features of the Sandbox application, through the UI, the REST API, and hybrid flows that combine both. The plan adds to the beginner suite:
- session and bearer-token security;
- logout;
- length limits;
- XSS and SQL injection input;
- updates and invalid ids;
- data cleanup;
- API response times;
- network analysis in the browser.

**Objectives**
- **Login**: valid users get in; invalid credentials, invalid input and malformed requests are rejected safely, and the failure messages don't reveal which accounts exist.
- **Session**: the bearer token is stored, sent, refreshed and removed correctly. Protected routes and endpoints reject a missing, forged or expired token.
- **New Test Case**: every required field and length limit is enforced in the UI and the API. Saved test cases keep every field, are all listed, and can be edited and deleted.
- **Hybrid**: the API arranges data and verifies results, and the UI is used only for the behaviour under test. This is faster, and it checks that the UI and the backend agree.
- **Performance**: API response times stay within the limits set for each environment, and page loads raise no network anomalies.
- **Hygiene**: a run leaves no test data and no generated files behind.

**Size**: 35 test cases, automated as 115 tests: 39 browser tests on each of 2 browsers, 36 API tests (run once) and the auth setup.

**Browsers**: Chromium (`Desktop Chrome`) and Firefox (`Desktop Firefox`), in parallel.

## 2. Test approach

### 2.1 Levels and specs

| Level | Specs | What runs in the browser |
|---|---|---|
| UI | `tests/auth/login.spec.ts`, `tests/auth/session.spec.ts`, `tests/testcases/new-test-case.spec.ts` | The full user flow |
| Hybrid | `tests/testcases/test-case-list.hybrid.spec.ts`, plus the hybrid tests in `session.spec.ts` | Only the behaviour under test; setup and verification go through the API |
| API | `tests/api/auth.api.spec.ts`, `tests/api/test-cases.api.spec.ts`, `tests/api/data-cleanup.api.spec.ts` | Nothing (they run in the `api` project, once and not per browser) |
| Performance | `tests/performance/network.spec.ts` (browser), plus the metrics cases in the API specs | Page loads with network monitoring |

### 2.2 Hybrid approach

- **Arrange through the API**: seeded test cases come from fixtures that create them with `POST /api/candidate/testcases` and delete them in teardown.
- **Log in with a token**:
  - `auth.setup.ts` logs in through the API once and writes the token into `localStorage` in the stored state. No test case spec logs in through the UI.
  - Measured: reaching the Test Case List takes 1.9 s with an injected token instead of 5.5 s with a UI login in Chromium (Firefox: 2.2 s instead of 18 s).
- **Verify through the API**: after a UI action (create, edit, delete, logout), the test reads the backend state through the API and compares it with the factory object.
- **Hybrid cases**: TC-LOGIN-10, TC-LOGIN-11, TC-NTC-07, TC-NTC-08 and TC-NTC-09.

### 2.3 Tags, data, sessions, logging

- **Tags**: `@smoke`, `@regression`, `@critical`, plus one feature tag: `@auth`, `@testcase` or `@performance`.
- **Data**:
  - Every created record starts with `E2E-<RUN_ID>-<project>-w<worker>`.
  - Records are created through factories with a per-test seeded Faker.
  - They are deleted in fixture teardown, swept by `global-teardown.ts`, and records more than 24 h old are removed by `global-setup.ts`.
  - Records without the prefix are never touched, because the account is shared.
- **Sessions**:
  - Login and session specs start with an empty storage state, and some plant their own token in `localStorage`.
  - Test case specs use the stored token.
  - API specs get the token from a worker-scoped `authToken` fixture.
- **Logging**:
  - Every API call is logged by the base API client, and every UI response by the `networkLogger` fixture.
  - Logs go to `logs/run-<RUN_ID>.jsonl`, and each test's entries are attached to it as `api-log` and `network-log`.
  - Tokens and credentials are redacted.

### 2.4 Environments and thresholds

| Setting | Source | `dev` value |
|---|---|---|
| `baseURL` | `config/environments/<TEST_ENV>.json`, overridable with `BASE_URL` | `https://qa-sandbox.ni.htec.rs` |
| `perf.samples` | environment config | 20 (p95 is then the 19th sample, so one outlier does not decide it) |
| `perf.apiP95Ms` | environment config | 1000 ms (observed p95: up to 279 ms locally, up to 620 ms from GitHub runners) |
| `perf.slowRequestMs` | environment config | 3000 ms |
| `perf.largeResponseBytes` | environment config | 1 MB |
| `readOnly` | environment config | `false` (`true` skips the tests that create data) |

Only one sandbox exists today, so `dev` is the real target. The `staging` config is a template.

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

**Defects found during exploration** (numbered after DEF-01..05 from the earlier suite; each is confirmed by an automated test and logged in the test report)

| # | Finding | Severity |
|---|---|---|
| DEF-06 | `PUT /api/candidate/testcases/:id` with new step ids (no `id` of an existing step) saves the change but responds **`502` after a 30 s gateway timeout** | High |
| DEF-07 | A non-numeric id (`/testcases/abc`, `/testcases/1.5`) gets **`502` after 30 s** instead of `400` or `404`, for both `GET` and `DELETE` | Medium |
| DEF-08 | `POST /api/token` with an invalid or missing refresh token returns **`500` (HTML)** instead of `401` | Medium |
| DEF-09 | The "Expected result can not have more than 255 characters (n)" message reports the **title's** length as n, not the length of the expected result | Low |
| DEF-10 | Logout does not revoke tokens on the server: the old access and refresh tokens stay valid until they expire | Medium (security) |
| DEF-11 | A forged or rejected token leaves the user on an endless spinner instead of redirecting to login | Low |
| DEF-12 | Duplicate `socket.io` sessions on each page load make Firefox about 14 s slower | Medium (performance) |
| DEF-13 | An expired session sends the refresh call twice | Low |
| DEF-15 | After a silent token refresh, the user is sent to the dashboard instead of the page they opened (the deep link is lost). Found while automating TC-LOGIN-12 | Low |
| DEF-14 | The 2.2 MB vendor bundle (`/static/js/2.*.chunk.js`) is served **without compression** (no gzip or brotli even when the browser accepts it) over HTTP/1.1. Found by the network monitor while building the framework | Medium (performance) |

**Test-design consequences**
- **Cases that hit the 30 s `502`**: the API tests for DEF-06 and DEF-07 send the request with a 5 s timeout, so they fail after 5 s with "got no response" instead of waiting for the gateway (CLAUDE.md §4).
- **Logout confirm buttons**: they have no `button` role, so the page object needs a documented locator fallback or `getByText` scoped to the dialog.
- **Performance thresholds**: `slowRequestMs` = 3000 is about 3× the slowest normal request. `apiP95Ms` was first set to 500 ms from local measurements (p95 ≤ 279 ms). The first CI run measured p95 594 ms (login) and 620 ms (worst test case call): GitHub runners add about 110–130 ms of network latency per call, and with 10 samples p95 was the single slowest sample. The limit is now 1000 ms, about 3× the CI average, with 20 samples.
- **PERF-01**: test b) is expected to flag DEF-14 on both browsers. Test a) is expected to flag DEF-12 in Firefox. It was seen once during exploration (about 14 s) but not in later framework runs, so it may be intermittent.
- **Parallel load**: with 8 workers per browser, Firefox pages stalled past the 30 s timeout (the bundle in DEF-14 is downloaded by every worker). The suite runs with **4 workers**, set in the config.
- **Network options for functional tests** (decided after confirming DEF-12): functional tests block the app's `socket.io` channel, which Login and Test Cases do not use; with it, Firefox page data stalls for 10–26 s. They also serve static assets from a cache shared by the run's workers, like a returning user's browser cache. TC-PERF-01 turns both off and measures a first visit with the real-time channel on.
- **Third-party resources**: the page loads Google Fonts, Font Awesome, Google `platform.js`, Bootstrap, jQuery and Popper from CDNs. Navigation waits for `DOMContentLoaded`, not `load`, so a slow CDN does not fail a test.
- **Assertion policy**: UI tests assert that the error is visible; API tests assert the exact error body.

## 4. Requirements traceability

| Requirement | Test case(s) |
|---|---|
| Log in with Email and Password; Login redirects to the dashboard | TC-LOGIN-01, TC-API-AUTH-01 |
| An error message is shown when login fails | TC-LOGIN-02, TC-LOGIN-03, TC-API-AUTH-02 |
| A failed login does not reveal whether an account exists | TC-LOGIN-03, TC-API-AUTH-03 |
| Empty fields are blocked without a backend call; password is required | TC-LOGIN-04 |
| Email must have a valid format | TC-LOGIN-05 |
| Malformed login requests are rejected as client errors | TC-API-AUTH-04 |
| Remember me keeps the user logged in longer | TC-LOGIN-07 |
| Forgot Password, Admin and Login links | TC-LOGIN-08 |
| HTTPS only, masked password, labels and placeholders | TC-LOGIN-09 |
| **The bearer token is stored after login and accepted by the API** | TC-LOGIN-10, TC-API-AUTH-01 |
| **Logout ends the session in the browser and on the server** | TC-LOGIN-11 |
| **Protected routes reject a missing, expired or forged session; an expired token is refreshed** | TC-LOGIN-12, TC-API-AUTH-05 |
| **Protected endpoints require a valid bearer token** | TC-API-TC-03 |
| **Injection input is handled safely** | TC-LOGIN-13, TC-NTC-06 |
| Create a test case with Title, Description, Expected Result, Test Steps | TC-NTC-01, TC-NTC-03, TC-API-TC-01 |
| Add multiple steps, kept in order; Automated toggle (off by default) | TC-NTC-03, TC-NTC-08 |
| Title, Expected Result and Test Steps are mandatory; errors on submit | TC-NTC-02, TC-API-TC-02 |
| **Length limits (255 / 1000 / 255 / 300) and whitespace-only values** | TC-NTC-05, TC-API-TC-02 |
| Enter does not submit an invalid form; placeholders; back arrow | TC-NTC-04 |
| **All test cases are listed** | TC-NTC-01, TC-NTC-07 |
| **A saved test case keeps every field (UI and backend agree)** | TC-NTC-08, TC-API-TC-01 |
| **A test case can be edited and deleted** | TC-NTC-09, TC-API-TC-04, TC-API-TC-01 |
| **Unknown and invalid ids are handled** | TC-API-TC-05 |
| **Data cleanup: no test data is left behind** | TC-DATA-01 (and every fixture) |
| **API performance metrics** | TC-API-AUTH-06, TC-API-TC-06 |
| **No network anomalies on page load** | TC-PERF-01 |

## 5. Test case summary

35 test cases: 12 Login UI, 6 Login API, 9 New Test Case UI and hybrid, 6 Test Case API, 1 data cleanup and 1 network performance. **New** marks the cases added in this plan. The rest come from the earlier suite and may have new tests.

**Expected outcome** is the result predicted from the exploration (section 3). The actual results are in the [test report](test-report.md).

| ID | Title | Level | Type | Priority | Tags | Expected outcome |
|---|---|---|---|---|---|---|
| TC-LOGIN-01 | Valid login opens the dashboard | UI | Positive | High | `@smoke @critical @auth` | Pass |
| TC-LOGIN-02 | Wrong password shows an error and creates no session | UI | Negative | High | `@regression @auth` | Pass |
| TC-LOGIN-03 | Unregistered email shows the same generic error | UI | Negative / Security | Medium | `@regression @auth` | Pass |
| TC-LOGIN-04 | Empty fields are blocked without a backend call | UI | Negative | High | `@regression @auth` | Pass |
| TC-LOGIN-05 | Invalid email format is rejected (4 values) | UI | Negative | Medium | `@regression @auth` | Fail ×4: DEF-01 |
| TC-LOGIN-07 | Remember me: session restored, email pre-filled only when on (3 tests) | UI | Positive | Medium | `@regression @auth` | Pass |
| TC-LOGIN-08 | Forgot Password, Admin and Login links navigate correctly | UI | Positive | Medium | `@regression @auth` | Pass |
| TC-LOGIN-09 | HTTPS, masked password, labels, Remember me switch | UI | Security / Usability | High | `@regression @auth` | Pass |
| TC-LOGIN-10 **New** | Bearer token is stored after login and accepted by the API | Hybrid | Security | High | `@critical @auth` | Pass |
| TC-LOGIN-11 **New** | Logout: confirm ends the session; cancel keeps it; old token revoked (3 tests) | UI + Hybrid | Positive / Security | High | `@regression @auth` | Pass ×2, Fail ×1: DEF-10 |
| TC-LOGIN-12 **New** | Invalid sessions: no token, expired token (valid or invalid refresh token), forged token (6 tests) | UI | Security | High | `@critical @auth` | Pass ×3, Fail ×3: DEF-11, DEF-13, DEF-15 |
| TC-LOGIN-13 **New** | SQL and script payloads in the login form are handled safely (3 values) | UI | Security | Medium | `@regression @auth` | Pass |
| TC-API-AUTH-01 | Valid credentials return a JWT access token and a refresh token | API | Positive | High | `@smoke @critical @auth` | Pass |
| TC-API-AUTH-02 | Wrong password is rejected with a generic error | API | Negative | High | `@regression @auth` | Pass |
| TC-API-AUTH-03 | Unregistered email gets the same response as a wrong password | API | Security | High | `@regression @auth` | Fail: DEF-02 |
| TC-API-AUTH-04 | Malformed login requests are client errors (2 tests) | API | Negative | Medium | `@regression @auth` | Pass ×1, Fail ×1: DEF-03 |
| TC-API-AUTH-05 **New** | Token refresh: a valid refresh token gives a working token; an invalid or missing one is rejected (3 tests) | API | Positive / Negative | High | `@regression @auth` | Pass ×1, Fail ×2: DEF-08 |
| TC-API-AUTH-06 **New** | Login response time: p95 within the limit | API | Performance | Medium | `@regression @performance` | Pass |
| TC-NTC-01 | A test case with the required fields is saved and listed | UI | Positive | High | `@smoke @critical @testcase` | Pass |
| TC-NTC-02 | Empty required fields show errors and nothing is saved | UI | Negative | High | `@regression @testcase` | Pass |
| TC-NTC-03 | Multiple steps keep their order, Automated toggle, optional Description | UI | Positive | High | `@regression @testcase` | Pass |
| TC-NTC-04 | Placeholders, Enter key and back arrow | UI | Usability | Medium | `@regression @testcase` | Pass |
| TC-NTC-05 **New** | Over-length and whitespace-only values show errors and nothing is saved (2 tests) | UI | Negative | High | `@regression @testcase` | Pass |
| TC-NTC-06 **New** | HTML and script input is saved and shown as plain text | UI | Security | Medium | `@regression @testcase` | Pass |
| TC-NTC-07 **New** | All test cases are listed: the list matches the API | Hybrid | Positive | High | `@critical @testcase` | Pass |
| TC-NTC-08 **New** | A test case created in the UI is saved with every field (checked through the API) | Hybrid | Positive | High | `@smoke @testcase` | Pass |
| TC-NTC-09 **New** | A test case seeded through the API can be edited and deleted in the UI (2 tests) | Hybrid | Positive | High | `@regression @testcase` | Pass |
| TC-API-TC-01 | Create, list, get and delete a test case | API | Positive | High | `@smoke @critical @testcase` | Pass |
| TC-API-TC-02 | Field validation: required, whitespace-only, length limits (11 tests) | API | Negative | High | `@regression @testcase` | Fail ×1: DEF-09; the rest pass |
| TC-API-TC-03 | Missing, malformed, tampered, expired and unsigned tokens are rejected (7 variants) | API | Security | High | `@critical @testcase` | Pass |
| TC-API-TC-04 **New** | Update: the change is saved and the response is prompt (2 tests) | API | Positive | High | `@regression @testcase` | Pass ×1, Fail ×1: DEF-06 |
| TC-API-TC-05 **New** | Unknown, other candidates' and non-numeric ids (4 tests) | API | Negative / Security | Medium | `@regression @testcase` | Pass ×2, Fail ×2: DEF-07 |
| TC-API-TC-06 **New** | CRUD response times: p95 within the limit | API | Performance | Medium | `@regression @performance` | Pass |
| TC-DATA-01 **New** | The cleanup sweep removes only this suite's stale records, and a run leaves no data | API | Data hygiene | High | `@regression @testcase` | Pass |
| TC-PERF-01 **New** | Network health of the dashboard and list page loads: a) API requests, b) static asset budget (2 tests) | UI | Performance | Medium | `@regression @performance` | a) Chromium Pass, Firefox Fail if DEF-12 recurs · b) Fail on both: DEF-14 |

**Totals**: 35 cases; 17 new, 18 from the earlier suite. Each feature has positive, negative, security and performance cases. Steps, data and expected results are in [test-cases.md](test-cases.md).

## 6. Entry and exit criteria

**Entry**:
- the sandbox is reachable over HTTPS;
- the credentials are configured for the selected `TEST_ENV`;
- `npm run lint` and `npm run typecheck` pass.

**Exit**:
- All 35 cases are executed on Chromium and Firefox.
- Every `@critical` and `@smoke` test passes, except tests linked to an open product defect.
- Every failure is analysed and either fixed (test defect) or logged (product defect, DEF-xx).
- No flaky tests: the suite passes with `--repeat-each=3`, and a test that passes only on retry is fixed or quarantined.
- After the run, the account holds no `E2E-` test cases, and `git status` is clean.

## 7. Risks

| Risk | Mitigation |
|---|---|
| The account is shared by several people and holds their data | Every record has the `E2E-` prefix; tests touch, count and delete only their own records. TC-NTC-07 compares the UI with the API at the same moment, not with a fixed number |
| Chromium and Firefox run in parallel against the same account | `uniqueKey` includes the project name |
| DEF-06 and DEF-07 hang for 30 s | Those requests are sent with a 5 s timeout, so the tests fail fast and clearly |
| The Firefox `socket.io` delay (DEF-12) and the uncompressed bundle (DEF-14) slow every page load, especially in parallel | 4 workers; navigation waits for `DOMContentLoaded`; only TC-PERF-01 asserts on network performance |
| Response times on the shared sandbox vary | Limits at about 3× the observed p95, and sequential samples only |
| The app has no `data-testid` attributes, the inputs have no associated labels, and the dialog buttons have no `button` role | Semantic locators where possible; documented CSS fallbacks |
| The published report is public | Text redaction and masked screenshots, with traces off. **Videos are published raw (decided by the project owner): they show the account email and name** |

## 8. Out of scope

- **Lockout or throttling after repeated failed logins**: there is no dedicated account that can safely be locked. Running it on the shared account could lock the only test user. TC-LOGIN-06 stays unused.
- **Load and stress testing**: performance cases measure single-user response times, not capacity.
- **Server-side session management beyond logout**: token lifetime is checked from its claims, without waiting 1 h for it to expire.
- **Mobile viewports and WebKit**.
- **Other candidate modules** (Profile, Playground, Reports, Exam) and the admin area. Only navigation to Forgot Password and Admin login is tested.
- **Changing or deleting other candidates' data**: TC-API-TC-05 only reads with an id that is not the candidate's own.
