# Test Cases: Sandbox (Login and New Test Case)

Scope and priorities come from the [Test Plan](test-plan.md). Status reflects the latest run, recorded in the [Test Report](test-report.md).

- **Pass / Fail / Skip**: the result of the latest automated run.
- **Fail** means the test found a product defect (DEF-xx in the report). It does not mean the test is broken.

## Login: UI

### TC-LOGIN-01: Valid login redirects to dashboard
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @auth` |
| Preconditions | An active user exists; the browser has no session |
| Steps | 1. Open `/login` 2. Enter the valid email and password 3. Click **Login** |
| Expected | The user lands on `/dashboard` and the authenticated side menu (Test Cases link) is shown |
| Automation | `tests/auth/login.spec.ts:22` |
| Status | Pass |

### TC-LOGIN-02: Wrong password shows error
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Preconditions | An active user exists |
| Steps | 1. Open `/login` 2. Enter the valid email and a wrong password 3. Click **Login** |
| Expected | A login error is shown, the URL stays `/login`, and no session token is stored |
| Automation | `tests/auth/login.spec.ts:28` |
| Status | Pass |

### TC-LOGIN-03: Unregistered email shows the same generic error
| | |
|---|---|
| Priority / Type | Medium / Negative · `@regression @auth` |
| Steps | 1. Log in with a registered email and a wrong password; note the message 2. Log in with an unregistered email |
| Expected | The message is identical apart from the echoed email, so it does not reveal whether the account exists; the URL stays `/login` |
| Automation | `tests/auth/login.spec.ts:35` |
| Status | Pass (the UI text is the same; see TC-API-AUTH-03 for the status-code difference) |

### TC-LOGIN-04: Empty fields blocked on the frontend, no backend call
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Steps | 1. Open `/login` and record requests to `/api/candidate/login` 2. Submit with both fields empty 3. Submit with only the email 4. Submit with only the password |
| Expected | "Email is required" / "Password is required" are shown for the empty fields, the URL stays `/login`, and zero login requests are sent |
| Automation | `tests/auth/login.spec.ts:52` |
| Status | Pass |

### TC-LOGIN-05: Invalid email format rejected
| | |
|---|---|
| Priority / Type | Medium / Negative · `@regression @auth` (one test per value) |
| Data | `user`, `user@`, `user.com`, `@example.com` (`src/data/static/invalid-emails.json`) |
| Steps | 1. Open `/login` 2. Enter the invalid email and any password 3. Click **Login** |
| Expected | An email-format message is shown, no login request is sent, and the URL stays `/login` |
| Automation | `tests/auth/login.spec.ts:78` |
| Status | **Fail (4/4): DEF-01**. There is no format validation, the request reaches the backend, and only the generic login error is shown |

### TC-LOGIN-06: Repeated failed attempts lock or throttle (conditional)
| | |
|---|---|
| Priority / Type | Medium / Negative · `@regression @auth` |
| Preconditions | A dedicated user (`LOCKOUT_USER_EMAIL` / `LOCKOUT_USER_PASSWORD`); threshold `LOCKOUT_THRESHOLD` (default 5) |
| Steps | 1. Submit a wrong password N times 2. Submit the correct password |
| Expected | A lock or throttle message is shown and the valid login is rejected while the lock is active |
| Automation | `tests/auth/login.spec.ts:86` |
| Status | Skip (no dedicated user configured) |

### TC-LOGIN-07: Remember me
| | |
|---|---|
| Priority / Type | Medium / Positive · `@regression @auth` (3 tests) |
| Steps | a) Log in with Remember me on, restore the storage state in a new browser context, open `/dashboard` · b) Log in with Remember me on, end the session (tokens removed), open `/login` · c) Same as b) with Remember me off |
| Expected | a) The user is still logged in · b) The email is pre-filled and Remember me is on · c) The email is empty and Remember me is off |
| Automation | `tests/auth/login.spec.ts:110`, `:119`, `:129` |
| Status | Pass (3/3). Note: Remember me also stores the password; see DEF-04 |

### TC-LOGIN-08: Navigation links
| | |
|---|---|
| Priority / Type | Medium / Positive · `@regression @auth` |
| Steps | 1. Click **Forgot Password** 2. Back to `/login`, click **Admin** in the top menu 3. Back to `/login`, click **Login** in the top menu |
| Expected | `/forgot-password` with "Enter your email to receive instructions"; `/admin-login` with "Administration Log In"; Login stays on `/login` |
| Automation | `tests/auth/login.spec.ts:140` |
| Status | Pass |

### TC-LOGIN-09: Security and usability of the login form
| | |
|---|---|
| Priority / Type | High / Security-Usability · `@regression @auth` |
| Steps | 1. Open `/login` 2. Inspect the URL, password input, labels, placeholders and the Remember me switch; toggle it on and off |
| Expected | Served over HTTPS; password `type="password"`; "Email" and "Password" labels and placeholders visible; Remember me visible, off by default, and toggles |
| Automation | `tests/auth/login.spec.ts:162` |
| Status | Pass (labels are visible but not associated with their inputs; see DEF-05) |

## New Test Case: UI

All cases start logged in, on the New Test Case form opened from the Test Case List.

### TC-NTC-01: Create a test case with required fields and see it in the list
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @testcase` |
| Preconditions | One test case already exists (created through the API) |
| Steps | 1. Enter Title and Expected Result 2. Enter one test step 3. Click **Submit** |
| Expected | Redirect to `/testcases`; the new test case is listed; the existing test case is still listed |
| Automation | `tests/testcases/new-test-case.spec.ts:13` |
| Status | Pass |

### TC-NTC-02: Empty required fields show errors
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @testcase` |
| Steps | 1. Submit an empty form 2. Submit with only Title 3. Submit with only Expected Result 4. Submit with Title and Expected Result and an empty step 5. Leave with the back arrow |
| Expected | An error is shown for each missing field (Title, Expected Result, Test steps) and hidden for filled ones; the form stays on `/new-testcase`; nothing is added to the list |
| Automation | `tests/testcases/new-test-case.spec.ts:24` |
| Status | Pass |

### TC-NTC-03: Multiple steps keep order, Automated toggle, optional Description
| | |
|---|---|
| Priority / Type | High / Positive · `@regression @testcase` |
| Steps | 1. Check that Automated is off 2. Enter Title and Expected Result, leave Description empty 3. Add three steps 4. Turn Automated on and submit 5. Open the saved test case |
| Expected | Automated is off by default; the case saves without a Description; the three steps are shown in the entered order; Automated is on |
| Automation | `tests/testcases/new-test-case.spec.ts:64` |
| Status | Pass |

### TC-NTC-04: Placeholders, Enter key and back arrow
| | |
|---|---|
| Priority / Type | Medium / Usability · `@regression @testcase` |
| Steps | 1. Check the placeholders 2. Enter only a Title, press Enter in Title and in the first step 3. Fill all required fields and click the back arrow |
| Expected | Placeholders "Title", "Description", "Expected Result", "Test step"; Enter does not submit an invalid form; the back arrow returns to `/testcases` and nothing is saved |
| Automation | `tests/testcases/new-test-case.spec.ts:85` |
| Status | Pass |

## Login: API (`POST /api/candidate/login`)

| ID | Title | Request | Expected | Automation | Status |
|---|---|---|---|---|---|
| TC-API-AUTH-01 | Valid credentials return a token | Valid email and password | `200`, body has `token` and `refreshToken` | `tests/api/auth.api.spec.ts:7` | Pass |
| TC-API-AUTH-02 | Wrong password rejected | Valid email, wrong password | `400`, no token, `email` = generic "…is not authorized or wrong email/password combination" | `tests/api/auth.api.spec.ts:17` | Pass |
| TC-API-AUTH-03 | Unregistered email gets the same response | Unregistered email, any password | Same status (`400`) and generic message as TC-API-AUTH-02 | `tests/api/auth.api.spec.ts:27` | **Fail: DEF-02** (returns `401`) |
| TC-API-AUTH-04 | No credentials rejected | `{}` | `401`, no token | `tests/api/auth.api.spec.ts:35` | Pass |
| TC-API-AUTH-05 | Missing email is a client error | Password only | `4xx` | `tests/api/auth.api.spec.ts:42` | **Fail: DEF-03** (returns `500`) |

## Test cases: API (`/api/candidate/testcases`)

| ID | Title | Request | Expected | Automation | Status |
|---|---|---|---|---|---|
| TC-API-TC-01 | Create, list and delete | `POST` a full test case with 3 steps and `automated: true`; `GET` list; `DELETE /:id`; `GET /:id` | `200` on create; the list returns every field with step order kept; after delete, `GET /:id` returns `404` | `tests/api/test-cases.api.spec.ts:18` | Pass |
| TC-API-TC-02 | Required fields enforced (3 variants) | `POST` with an empty `title` / an empty `expected_result` / `test_steps: []` | `400` with `{"title":"Title is required"}` / `{"expected_result":"Expected result is required"}` / `{"test_steps":"There must be at least one test step"}`; nothing saved | `tests/api/test-cases.api.spec.ts:50` | Pass (3/3) |
| TC-API-TC-03 | Authentication required | `GET` and `POST` without a token | `401` for both | `tests/api/test-cases.api.spec.ts:62` | Pass |
