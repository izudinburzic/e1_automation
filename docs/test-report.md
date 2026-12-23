# Test Report: Sandbox (Login and New Test Case)

| | |
|---|---|
| Application | QA Sandbox, `https://qa-sandbox.ni.htec.rs` |
| Build under test | Production sandbox as of the run date (client bundle `main.b50fb18f`) |
| Run date | 2026-12-23 |
| Run type | Local, as CI runs it (`npm run test:public`): a screenshot for every test with personal data masked, no traces or videos, and the report text redacted. `npm run report:check` passed |
| Browser / runner | Chromium (Desktop Chrome profile), Playwright 1.65, Node.js 24, Windows 11, 8 workers |
| Published report | Allure: https://izudinburzic.github.io/e1_automation/ · Playwright HTML: https://izudinburzic.github.io/e1_automation/playwright/ |
| CI run | https://github.com/izudinburzic/e1_automation/actions/runs/51452340760 (29 tests: 22 passed, 6 failed, 1 skipped, the same as the local run) |

## 1. Summary

| Total | Passed | Failed | Skipped | Duration |
|---|---|---|---|---|
| 29 | 22 | 6 | 1 | 40 s |

The 29 tests are 1 setup, 18 UI and 10 API tests.

- **Failures**: all 6 are **product defects**. No test defects or flaky tests were found, and no test passed only on retry.
- **Skipped**: TC-LOGIN-06 (lockout), because no dedicated lockout account is configured.
- **Critical paths are healthy**:
  - login through the UI and the API works;
  - test cases are created, listed, kept in step order and deleted correctly;
  - required-field validation works in the UI and the API.
- **Data hygiene**: after the run, no test case created by the suite remained on the shared account.

## 2. Results by test case

| ID | Level | Result | Note |
|---|---|---|---|
| Setup: authenticate as candidate | UI | ✅ Pass | |
| TC-LOGIN-01 Valid login | UI | ✅ Pass | |
| TC-LOGIN-02 Wrong password | UI | ✅ Pass | |
| TC-LOGIN-03 Unregistered email, same message | UI | ✅ Pass | |
| TC-LOGIN-04 Empty fields, no backend call | UI | ✅ Pass | |
| TC-LOGIN-05 Invalid email format ×4 | UI | ❌ Fail ×4 | DEF-01 |
| TC-LOGIN-06 Lockout (conditional) | UI | ⏭ Skip | No dedicated user |
| TC-LOGIN-07 Remember me ×3 | UI | ✅ Pass ×3 | See DEF-04 |
| TC-LOGIN-08 Navigation links | UI | ✅ Pass | |
| TC-LOGIN-09 HTTPS, masking, labels, switch | UI | ✅ Pass | See DEF-05 |
| TC-NTC-01 Create and see in list | UI | ✅ Pass | |
| TC-NTC-02 Required-field errors | UI | ✅ Pass | |
| TC-NTC-03 Steps order, Automated, no Description | UI | ✅ Pass | |
| TC-NTC-04 Placeholders, Enter, back arrow | UI | ✅ Pass | |
| TC-API-AUTH-01 Valid login returns token | API | ✅ Pass | |
| TC-API-AUTH-02 Wrong password | API | ✅ Pass | |
| TC-API-AUTH-03 Unregistered email, same response | API | ❌ Fail | DEF-02 |
| TC-API-AUTH-04 No credentials | API | ✅ Pass | |
| TC-API-AUTH-05 Missing email | API | ❌ Fail | DEF-03 |
| TC-API-TC-01 Create, list, delete | API | ✅ Pass | |
| TC-API-TC-02 Required fields ×3 | API | ✅ Pass ×3 | |
| TC-API-TC-03 Authentication required | API | ✅ Pass | |

## 3. Defects

| ID | Severity | Title | Found by | Evidence |
|---|---|---|---|---|
| DEF-01 | Medium | No email-format validation on login; invalid emails are sent to the backend | TC-LOGIN-05 | Screenshot, `login-requests` attachment showing `POST /api/candidate/login` |
| DEF-02 | Medium (security) | Login API returns `400` for a wrong password but `401` for an unregistered email, so the status code reveals which accounts exist | TC-API-AUTH-03 | Assertion `Expected: 400, Received: 401` |
| DEF-03 | Medium | Login API returns `500 Internal Server Error` (HTML error page) when `email` is missing | TC-API-AUTH-05 | Assertion `Received: 500` |
| DEF-04 | High (security) | Remember me stores the password in `localStorage`, encrypted with a key that is hardcoded in the public JS bundle, so it can be decrypted by anyone with access to the browser profile | Code inspection during TC-LOGIN-07 design | Client bundle (`localStorage.password`, `remember_me`) |
| DEF-05 | Low (accessibility) | Login and form inputs have no programmatically associated labels; the Remember me and Automated switches have no accessible name | Exploration, TC-LOGIN-09 | Accessibility snapshot |

Observation: the login error echoes the entered email back to the page ("`<email>` is not authorized…"). It is not exploitable in the tests run, but echoing user input is worth reviewing.

### DEF-01 details
- **Steps**:
  1. Open `/login`.
  2. Enter `user@` as the email and any password.
  3. Click **Login**.
- **Actual**: no email-format message is shown. `POST /api/candidate/login` is sent and returns "user@ is not authorized or wrong email/password combination".
- **Expected**: a clear email-format message, and no backend call.

### DEF-02 details
| Request | Status | Body |
|---|---|---|
| Registered email + wrong password | `400` | `{"email":"<email> is not authorized or wrong email/password combination"}` |
| Unregistered email | `401` | Same message |

The message text is the same, but the status code lets an attacker enumerate accounts.

### DEF-03 details
- **Request**: `POST /api/candidate/login` with body `{"password":"x"}`.
- **Actual**: `500` with an HTML "Internal Server Error" page.
- **Expected**: `400` with a field error.

## 4. Evidence

Every run produces:
- **Screenshots**:
  - local runs: of every test in evidence mode and of failures by default, in `test-results/<test>/`;
  - published runs: one per test, with the account email and name blacked out.
- **Traces and videos**: local runs only; open a trace with `npx playwright show-trace test-results/<test>/trace.zip`. Published runs contain neither, because both capture personal data that cannot be masked.
- **Attachments**: `faker-seed` on every test, `login-requests` showing captured backend calls, and `existing-test-case` with the generated data.
- **Reports**:
  - HTML: `reports/html` (`npm run report`);
  - JUnit: `reports/junit/results.xml`;
  - Allure: `reports/allure-results` → `reports/allure-report` (`npm run allure`). Statistic of this run: `{ failed: 6, skipped: 1, passed: 22, total: 29 }`.

In CI, the same reports are uploaded as the `playwright-reports` artifact (14 days). On `main`, the Allure report (with history) and the Playwright HTML report (`/playwright/`) are published to GitHub Pages.

## 5. Coverage against the plan

- All 21 planned case IDs are automated; 29 tests in total, with parameterised variants.
- Login is covered with positive and negative paths through the UI and the API: valid, wrong password, unregistered, empty, bad format and malformed requests. Lockout is covered conditionally.
- New Test Case is covered for create, required-field validation (UI and API), step order, the Automated flag, an optional Description, back navigation and the list. Authorization is covered at API level.

## 6. Conclusion and recommendation

- **Release readiness**: the core flows work, and no Critical defect blocks the Login or New Test Case features.
- **Fix before release**:
  - **DEF-04**: stop storing the password; Remember me should only keep the email or use a long-lived refresh token;
  - **DEF-02**: return the same status for every failed login.
- **Fix next**: DEF-01, DEF-03 and DEF-05.
- **Confirm the lockout policy** with the product owner and provide a dedicated account, so TC-LOGIN-06 can run.
- **Mark known failures**: once tickets exist, mark the failing tests `test.fail()` with the ticket in an annotation, so the CI status stays meaningful while the defects are open.
