# Test Cases: Sandbox (Login and New Test Case), Intermediate

Scope, priorities and traceability are in the [Test Plan](test-plan.md). Results of the latest run are in the [Test Report](test-report.md).

- **Expected outcome** is the result predicted by exploration. **Fail (DEF-xx)** means the test is expected to find that product defect; the test itself is not broken. The defects are described in the test plan, section 3, and the test report.
- **Sessions**:
  - **No session**: Login cases start with an empty storage state.
  - **Token**: New Test Case cases start logged in with the stored bearer token. They never log in through the UI.
  - **API**: API cases use the worker-scoped token.
- **Data**:
  - Every record created starts with `E2E-<RUN_ID>-<project>-w<worker>` and is deleted in teardown.
  - "Seeded" means the record is created through the API by a fixture before the test.
- **Removed**: TC-LOGIN-06 (lockout) is out of scope, and the ID is not reused.

## Login: UI

### TC-LOGIN-01: Valid login opens the dashboard
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @auth` |
| Steps | 1. Open `/login` 2. Enter the valid email and password 3. Click **Login** |
| Expected | `/dashboard` opens, and the authenticated side menu with the Test Cases link is shown |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass |

### TC-LOGIN-02: Wrong password shows an error and creates no session
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Steps | 1. Open `/login` 2. Enter the valid email and a wrong password 3. Click **Login** |
| Expected | The login error is shown, the URL stays `/login`, and no token is stored in `localStorage` |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass |

### TC-LOGIN-03: Unregistered email shows the same generic error
| | |
|---|---|
| Priority / Type | Medium / Negative, Security · `@regression @auth` |
| Steps | 1. Log in with the registered email and a wrong password; note the message 2. Log in with an unregistered email (factory) |
| Expected | Apart from the email it repeats, the message is identical ("… is not authorized or wrong email/password combination"). The URL stays `/login` |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass. The status code does differ: see TC-API-AUTH-03 |

### TC-LOGIN-04: Empty fields are blocked without a backend call
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Steps | 1. Open `/login` and record requests to `/api/candidate/login` 2. Submit with both fields empty 3. Submit with only the email 4. Submit with only the password |
| Expected | "Email is required" and "Password is required" are shown for the empty fields. The URL stays `/login`, and no login request is sent |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass |

### TC-LOGIN-05: Invalid email format is rejected
| | |
|---|---|
| Priority / Type | Medium / Negative · `@regression @auth`, one test per value |
| Data | `user`, `user@`, `user.com`, `@example.com` (`src/data/static/invalid-emails.json`) |
| Steps | 1. Open `/login` 2. Enter the invalid email and any password 3. Click **Login** |
| Expected | An email-format message is shown, no login request is sent, and the URL stays `/login` |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | **Fail ×4: DEF-01**. There is no format validation: the request reaches the backend and only the generic error is shown |

### TC-LOGIN-07: Remember me
| | |
|---|---|
| Priority / Type | Medium / Positive · `@regression @auth`, 3 tests |
| Steps | a) Log in with Remember me on. Restore the storage state in a new browser context and open `/dashboard` · b) Log in with Remember me on. Remove the session tokens and open `/login` · c) Same as b), with Remember me off |
| Expected | a) The user is still logged in · b) The email is pre-filled and Remember me is on · c) The email is empty and Remember me is off |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass ×3. Note: Remember me also stores the password (DEF-04) |

### TC-LOGIN-08: Navigation links
| | |
|---|---|
| Priority / Type | Medium / Positive · `@regression @auth` |
| Steps | 1. Click **Forgot Password** 2. Go back to `/login` and click **Admin** in the top menu 3. Go back to `/login` and click **Login** in the top menu |
| Expected | Forgot Password opens `/forgot-password`, showing "Enter your email to receive instructions". Admin opens `/admin-login`, showing "Administration Log In". Login stays on `/login` |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass |

### TC-LOGIN-09: Security and usability of the login form
| | |
|---|---|
| Priority / Type | High / Security, Usability · `@regression @auth` |
| Steps | 1. Open `/login` 2. Check the URL, the password input, the labels, the placeholders and the Remember me switch; turn the switch on and off |
| Expected | Served over HTTPS. The password input has `type="password"`. The "Email" and "Password" labels and placeholders are visible. Remember me is visible, off by default, and can be turned on and off |
| Automation | `tests/auth/login.spec.ts` |
| Expected outcome | Pass. Note: the labels are not associated with their inputs (DEF-05) |

### TC-LOGIN-10: Bearer token is stored after login and accepted by the API
| | |
|---|---|
| Priority / Type | High / Security, Hybrid · `@critical @auth` |
| Steps | 1. Log in through the UI 2. Read `jwtSandboxToken` and `jwtSandboxRefreshToken` from `localStorage` 3. Decode the access token (`src/utils/jwt.ts`) 4. Call `GET /api/candidate/testcases` with `Authorization: Bearer <stored token>` |
| Expected | Both keys are present. The access token is a 3-part HS256 JWT, its `email` claim is the user's email, `exp` is in the future, and `exp − iat` = 3600 s. The API returns `200` with the stored token. The token is never attached to the report |
| Automation | `tests/auth/session.spec.ts` |
| Expected outcome | Pass |

### TC-LOGIN-11: Logout
| | |
|---|---|
| Priority / Type | High / Positive, Security · `@regression @auth`, 3 tests |
| Preconditions | Logged in with a token from an API login, planted in `localStorage` (no UI login) |
| Steps | a) On `/testcases`, click **Logout**, then **Logout** in the "Logout?" dialog. Open `/testcases` and `/new-testcase` · b) Click **Logout**, then **Cancel** · c) **Hybrid**: note the token, log out as in a), then call `GET /api/candidate/testcases` with the old token |
| Expected | a) The dialog says "Are you sure you want to log out?". After confirming, `/login` opens, both keys are removed from `localStorage`, and both protected routes redirect to `/login` · b) The dialog closes, the user stays on `/testcases`, and the tokens are kept · c) The API returns `401` |
| Automation | `tests/auth/session.spec.ts` |
| Expected outcome | a, b Pass · **c Fail: DEF-10** (the old token still gets `200`) |

### TC-LOGIN-12: Invalid sessions
| | |
|---|---|
| Priority / Type | High / Security · `@critical @auth` (`@regression` for b2 and c2), 6 tests |
| Steps | a) No token: open `/testcases` and `/new-testcase` · b) **Expired access token with a valid refresh token**: plant a token with `exp` in the past and the real refresh token, then open `/testcases` · c) **Expired access token with an invalid refresh token**: open `/testcases` and count requests to `/api/token` · d) **Forged token**: plant an unexpired token with a changed payload (invalid signature), then open `/testcases` |
| Expected | a) Both routes redirect to `/login` · b1) The expired token is replaced by a new valid token and the user stays logged in · b2) The user stays on `/testcases`, the page they opened · c1) `localStorage` is cleared and `/login` opens · c2) Exactly one refresh request is sent · d) The list request gets `401` and the user is redirected to `/login` (no data is shown) |
| Automation | `tests/auth/session.spec.ts` |
| Expected outcome | a, b1, c1 Pass · **b2 Fail: DEF-15** (the app redirects to `/dashboard`) · **c2 Fail: DEF-13** (2 refresh requests) · **d Fail: DEF-11** (endless "Loading..." spinner) |

### TC-LOGIN-13: Injection payloads in the login form are handled safely
| | |
|---|---|
| Priority / Type | Medium / Security · `@regression @auth`, one test per value |
| Data | `' OR '1'='1' --`, `<script>alert(1)</script>@x.io`, `"><img src=x onerror=alert(1)>@x.io`, from `src/data/static/injection-payloads.json` |
| Steps | 1. Open `/login` and listen for dialogs 2. Enter the payload as the email and `' OR '1'='1` as the password 3. Click **Login** |
| Expected | The login API returns `401`. The URL stays `/login`, no dialog opens, no session is stored, and the error shows the payload as literal text (no injected element in the DOM) |
| Automation | `tests/auth/session.spec.ts` |
| Expected outcome | Pass |

## Login: API

`POST /api/candidate/login` and `POST /api/token`; spec `tests/api/auth.api.spec.ts`.

| ID | Title | Request | Expected | Expected outcome |
|---|---|---|---|---|
| TC-API-AUTH-01 | Valid credentials return tokens | Valid email and password | `200`, `success: true`. `token` is an HS256 JWT with the user's `email` and `exp − iat` = 3600. `refreshToken` is a non-empty string | Pass |
| TC-API-AUTH-02 | Wrong password is rejected | Valid email, wrong password | `400`, no token, `email` = "… is not authorized or wrong email/password combination" | Pass |
| TC-API-AUTH-03 | Unregistered email gets the same response | Unregistered email, any password | The same status (`400`) and generic message as TC-API-AUTH-02 | **Fail: DEF-02** (`401`) |
| TC-API-AUTH-04 | Malformed requests are client errors (2 tests) | a) `{}` · b) Password only | a) `401`, no token · b) A `4xx` status | a Pass · **b Fail: DEF-03** (`500`) |
| TC-API-AUTH-05 | Token refresh (3 tests) | a) `POST /api/token` with the refresh token from a login · b) Refresh token `"invalid-refresh-token"` · c) An empty body | a) `200` with a new `token` and `refreshToken`; the new token gets `200` on `GET /api/candidate/testcases` · b, c) `401` | a Pass · **b, c Fail: DEF-08** (`500`, HTML) |
| TC-API-AUTH-06 | Login response time | `perf.samples` (20) sequential valid logins | Every call returns `200`. Min, avg, p95 and max are attached as `api-metrics`. p95 < `perf.apiP95Ms` (1000 ms) | Pass (observed p95: 169 ms) |

## New Test Case: UI

All cases start logged in with the stored token, on the New Test Case form opened from the Test Case List, unless stated otherwise.

### TC-NTC-01: A test case with the required fields is saved and listed
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @testcase` |
| Preconditions | One seeded test case |
| Steps | 1. Enter a Title and an Expected Result 2. Enter one test step 3. Click **Submit** |
| Expected | `/testcases` opens. The new test case is listed, and the seeded one is still listed |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-02: Empty required fields show errors
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @testcase` |
| Steps | 1. Submit an empty form 2. Submit with only a Title 3. Submit with only an Expected Result 4. Submit with a Title, an Expected Result and an empty step 5. Leave with the back arrow |
| Expected | Each missing field shows its error ("Title is required", "Expected result is required", "There must be at least one test step"), and filled fields show none. The form stays on `/new-testcase`, and nothing is added to the list |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-03: Multiple steps keep their order, Automated toggle, optional Description
| | |
|---|---|
| Priority / Type | High / Positive · `@regression @testcase` |
| Steps | 1. Check that Automated is off 2. Enter a Title and an Expected Result, and leave Description empty 3. Add three steps 4. Turn Automated on and submit 5. Open the saved test case |
| Expected | Automated is off by default. The test case saves without a Description, the three steps appear in the order entered, and Automated is on |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-04: Placeholders, Enter key and back arrow
| | |
|---|---|
| Priority / Type | Medium / Usability · `@regression @testcase` |
| Steps | 1. Check the placeholders 2. Enter only a Title, then press Enter in Title and in the first step 3. Fill all required fields and click the back arrow |
| Expected | The placeholders are "Title", "Description", "Expected Result" and "Test step". Enter does not submit an invalid form. The back arrow returns to `/testcases`, and nothing is saved |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-05: Length limits and whitespace-only values
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @testcase`, 2 tests |
| Steps | a) Enter a 256-character Title, a 1001-character Description, a 256-character Expected Result and a 301-character step, then submit · b) Enter only spaces in Title, Expected Result and the step, then submit |
| Expected | a) Each field shows its limit message: "Title can not have more than 255 character (256)", "Description can not have more than 1000 character (1001)", "Expected result can not have more than 255 characters (256)", "Test step can not have more than 300 characters (301)" · b) The three "required" messages are shown · In both: the URL stays `/new-testcase`, and no record with the title is returned by the API |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass. The client-side message uses the right count; DEF-09 is in the API only |

### TC-NTC-06: HTML and script input is shown as plain text
| | |
|---|---|
| Priority / Type | Medium / Security · `@regression @testcase` |
| Steps | 1. Listen for dialogs 2. Create a test case whose Title ends with `<img src=x onerror=alert(1)>`, whose Description is `<script>alert(2)</script>`, and whose step is `<b>bold</b>` 3. Open the list, the preview and the saved test case |
| Expected | The values are saved exactly as typed (checked through the API). In the list and the edit form they are shown as literal text. No dialog opens, and no `<img>`, `<script>` or `<b>` element is created from them |
| Automation | `tests/testcases/new-test-case.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-07: All test cases are listed (Hybrid)
| | |
|---|---|
| Priority / Type | High / Positive · `@critical @testcase` |
| Preconditions | 3 test cases seeded through the API, with different field values |
| Steps | 1. Open `/testcases` 2. Get `GET /api/candidate/testcases` |
| Expected | Each seeded test case has exactly one card, showing its title, expected result, Automated (Yes/No) and step count. The number of cards equals the number of records the API returns, read at the same time |
| Automation | `tests/testcases/test-case-list.hybrid.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-08: A test case created in the UI is saved with every field (Hybrid)
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @testcase` |
| Steps | 1. Create a test case in the UI with a Title, a Description, an Expected Result, 3 steps and Automated on 2. Find it with `GET /api/candidate/testcases` |
| Expected | The API record matches the factory object: `title`, `description`, `expected_result`, `automated: true`, and `test_steps[].value` in the order entered |
| Automation | `tests/testcases/test-case-list.hybrid.spec.ts` |
| Expected outcome | Pass |

### TC-NTC-09: Edit and delete a test case seeded through the API (Hybrid)
| | |
|---|---|
| Priority / Type | High / Positive · `@regression @testcase`, 2 tests |
| Preconditions | One seeded test case (no UI steps to create it) |
| Steps | a) Open it from the list, change the Title, Expected Result and the first step, and click **Submit** · b) Open it and delete it from the edit page, confirming if asked |
| Expected | a) "Test case updated successfully" is shown and `/testcases` opens with the new title. `GET /:id` returns the changed fields · b) The card disappears from the list, and `GET /:id` returns `404` |
| Automation | `tests/testcases/test-case-list.hybrid.spec.ts` |
| Expected outcome | Pass. Delete is the trash-icon button on the edit page; it asks "Remove this test case?" with Cancel and Remove |

## Test cases: API

`/api/candidate/testcases`; specs `tests/api/test-cases.api.spec.ts` and `tests/api/data-cleanup.api.spec.ts`.

| ID | Title | Request | Expected | Expected outcome |
|---|---|---|---|---|
| TC-API-TC-01 | Create, list, get and delete | `POST` a full test case (3 steps, `automated: true`); `GET` the list; `GET /:id`; `DELETE /:id`; `GET /:id` | `200` on create, with the record in the response. The list and `GET /:id` return every field, with the step order kept. `DELETE` returns `200` and "Test case successfully removed". After that, `GET /:id` returns `404` | Pass |
| TC-API-TC-02 | Field validation (one test per variant) | `POST` with: an empty title / empty expected result / `test_steps: []`; whitespace-only title / expected result / step; title 255 (boundary) / 256; description 1001; step 301; expected result 256 | Every invalid variant gets `400` with its exact message (test plan, section 3) and saves nothing. The 255-character title gets `200` and is deleted afterwards. The expected-result message reports `(256)` | **Fail ×1: DEF-09** (the expected-result message reports the title's length); the rest pass |
| TC-API-TC-03 | Authentication is required (one test per variant) | `GET` the list and `POST` a test case with: no token; `abc.def.ghi`; a changed payload; a changed `exp`; `alg: none`; a valid token without `Bearer`; the refresh token as the access token | `401` for every variant, and nothing is saved | Pass |
| TC-API-TC-04 | Update (2 tests) | a) `PUT /:id` with the body the app sends (existing step ids, `testcaseId`, `candidate_scenario_id`), changing the title, `automated` and the step values · b) `PUT /:id` with new step ids | a) `200`; `GET /:id` returns the changes · b) A response within 5 s, with `200` or a `4xx` | a Pass · **b Fail: DEF-06** (`502` after 30 s, though the change is saved; sent with a 5 s timeout, so it fails at 5 s) |
| TC-API-TC-05 | Unknown and invalid ids (4 tests: c runs once per id) | a) `GET`, `PUT` and `DELETE` on `999999999` · b) `GET` on an id close to the candidate's own that is not in their list · c) `GET` on `abc` and `1.5` | a) `404` with "Test case not found" / "Test case does not exist" · b) `404`, with no other candidate's data in the body · c) `400` or `404` within 5 s | a, b Pass · **c Fail: DEF-07** (`502` after 30 s; sent with a 5 s timeout, so it fails at 5 s) |
| TC-API-TC-06 | CRUD response times | `perf.samples` (20) sequential runs of create → list → get → delete | Every call succeeds. Min, avg, p95 and max per operation are attached as `api-metrics`. Every p95 < `perf.apiP95Ms` (1000 ms) | Pass (observed p95 list/get: 62 / 55 ms) |

## Data cleanup

### TC-DATA-01: The cleanup sweep removes only this suite's stale records, and a run leaves no data
| | |
|---|---|
| Priority / Type | High / Data hygiene · `@regression @testcase` |
| Steps | 1. Note the IDs of the account's records without the `E2E-` prefix 2. Seed 2 records with this test's own prefix 3. Run the sweep (`sweepTestCases`, the function `global-setup.ts` and `global-teardown.ts` use), limited to that prefix 4. `GET` the list |
| Expected | Neither seeded record remains, and every record without the prefix is still there with its ID unchanged. Separately, at the end of every run, `global-teardown.ts` checks that no record with the run's prefix is left, and logs the count. A non-zero count fails the run in CI |
| Automation | `tests/api/data-cleanup.api.spec.ts`, `src/global-teardown.ts` |
| Expected outcome | Pass |

## Performance

### TC-PERF-01: No network anomalies when the dashboard and the list load
| | |
|---|---|
| Priority / Type | Medium / Performance · `@regression @performance`, 2 tests, runs on each browser |
| Preconditions | Logged in with the stored token; network monitor on; `socket.io` and the static-asset cache **not** bypassed (a first visit with the real-time channel on). Page data is awaited up to `perf.dataWaitMs` (40 s), so a stall is measured |
| Steps | 1. Open `/dashboard` and wait until it has loaded 2. Open `/testcases` and wait until the list is shown |
| Expected | a) **API requests**: none to `/api/` gets a 4xx or 5xx response, fails, takes longer than `perf.slowRequestMs` (3000 ms), or is sent twice in one page load · b) **Static assets**: no response is larger than `perf.largeResponseBytes` (1 MB) · In both: the `network-summary` table (count, status, max duration and size per request) and the `network-log` are attached. Long polling (`/socket.io/`) and requests the browser cancelled are excluded |
| Automation | `tests/performance/network.spec.ts` |
| Expected outcome | a) Chromium Pass · Firefox **Fail: DEF-12** if the stall recurs (seen once in exploration: `/api/candidate/dashboard` about 14 s) · b) **Fail on both: DEF-14** (`/static/js/2.*.chunk.js` is 2.2 MB, uncompressed) |
