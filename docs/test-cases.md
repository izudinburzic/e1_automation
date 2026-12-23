# Test Cases: Sandbox (Login and New Test Case)

Scope and priorities come from the [Test Plan](test-plan.md). Status reflects the latest run, recorded in the [Test Report](test-report.md).

- **Pass / Fail**: the result of the latest automated run.
- **Fail** means the test found a product defect (DEF-xx in the report). It does not mean the test is broken.

## Login: UI

### TC-LOGIN-01: Valid login opens the dashboard
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @auth` |
| Preconditions | An active user exists; the browser has no session |
| Steps | 1. Open `/login` 2. Enter the valid email and password 3. Click **Login** |
| Expected | The user lands on `/dashboard` and the side menu (Test Cases link) is shown |
| Automation | `tests/auth/login.spec.ts:15` |
| Status | Pass |

### TC-LOGIN-02: Wrong password shows an error and creates no session
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Preconditions | An active user exists |
| Steps | 1. Open `/login` 2. Enter the valid email and a wrong password 3. Click **Login** |
| Expected | A login error is shown, the URL stays `/login`, and no session token is stored |
| Automation | `tests/auth/login.spec.ts:21` |
| Status | Pass |

### TC-LOGIN-03: Empty fields are blocked without a backend call
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @auth` |
| Steps | 1. Open `/login` and record requests to `/api/candidate/login` 2. Submit with both fields empty 3. Submit with only the email 4. Submit with only the password |
| Expected | "Email is required" / "Password is required" are shown for the empty fields, the URL stays `/login`, and no login request is sent |
| Automation | `tests/auth/login.spec.ts:28` |
| Status | Pass |

### TC-LOGIN-04: Invalid email format is rejected
| | |
|---|---|
| Priority / Type | Medium / Negative · `@regression @auth` (one test per value) |
| Data | `user`, `user@`, `user.com`, `@example.com` (`src/data/static/invalid-emails.json`) |
| Steps | 1. Open `/login` 2. Enter the invalid email and any password 3. Click **Login** |
| Expected | An email-format message is shown, no login request is sent, and the URL stays `/login` |
| Automation | `tests/auth/login.spec.ts:54` |
| Status | **Fail (4/4): DEF-01**. There is no format validation; the request reaches the backend and only the generic login error is shown |

## New Test Case: UI

Both cases start logged in, on the New Test Case form opened from the Test Case List.

### TC-NTC-01: Test case with required fields is saved and listed
| | |
|---|---|
| Priority / Type | High / Positive · `@smoke @critical @testcase` |
| Preconditions | One test case already exists (created through the API) |
| Steps | 1. Enter Title and Expected Result 2. Enter one test step 3. Click **Submit** |
| Expected | Redirect to `/testcases`; the new test case is listed; the existing test case is still listed |
| Automation | `tests/testcases/new-test-case.spec.ts:13` |
| Status | Pass |

### TC-NTC-02: Empty required fields show errors and nothing is saved
| | |
|---|---|
| Priority / Type | High / Negative · `@regression @testcase` |
| Steps | 1. Submit an empty form 2. Submit with only Title 3. Submit with only Expected Result 4. Submit with Title and Expected Result and an empty step 5. Leave with the back arrow |
| Expected | An error is shown for each missing field (Title, Expected Result, Test steps) and hidden for filled ones; the form stays on `/new-testcase`; nothing is added to the list |
| Automation | `tests/testcases/new-test-case.spec.ts:24` |
| Status | Pass |

## API

### TC-API-01: Login API
| | |
|---|---|
| Priority / Type | High / Positive + Negative · `@auth` |
| Endpoint | `POST /api/candidate/login` |
| Checks | **a) Positive**: valid email and password → `200` with `token` and `refreshToken` · **b) Negative**: valid email and a wrong password → `400`, no token, body `email` = "…is not authorized or wrong email/password combination" |
| Automation | `tests/api/auth.api.spec.ts:6` (a), `:16` (b) |
| Status | Pass (2/2) |

### TC-API-02: Test case API
| | |
|---|---|
| Priority / Type | High / Positive + Negative · `@testcase` |
| Endpoint | `POST`, `GET`, `DELETE /api/candidate/testcases` |
| Checks | **a) Positive**: create a full test case → `200`; the list returns it with every field and step; after `DELETE`, `GET /:id` returns `404` · **b) Negative**: create with an empty title → `400` with `{"title":"Title is required"}`, and nothing is saved |
| Automation | `tests/api/test-cases.api.spec.ts:6` (a), `:37` (b) |
| Status | Pass (2/2) |
