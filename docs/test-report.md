# Test Report: Sandbox (Login and New Test Case)

| | |
|---|---|
| Application | QA Sandbox, `https://qa-sandbox.ni.htec.rs` |
| Build under test | Production sandbox as of the run date (client bundle `main.b50fb18f`) |
| Run date | 2026-12-23 |
| Run type | Local, as CI runs it (`npm run test:public`): a screenshot for every test with personal data masked, no traces or videos, and the report text redacted. `npm run report:check` passed |
| Browser / runner | Chromium (Desktop Chrome profile), Playwright 1.65, Node.js 24, Windows 11, 8 workers |
| Published report | Allure: https://izudinburzic.github.io/e1_automation/ · Playwright HTML: https://izudinburzic.github.io/e1_automation/playwright/ |
| CI runs | https://github.com/izudinburzic/e1_automation/actions |

## 1. Summary

| Test cases | Tests | Passed | Failed | Duration |
|---|---|---|---|---|
| 8 | 14 | 10 | 4 | 24 s |

The 14 tests are the login setup, 9 UI tests and 4 API tests. TC-LOGIN-04 runs once per invalid email, and each API case has a positive and a negative test.

- **Failures**: all 4 are the same **product defect** (DEF-01, one per invalid email value). No test defects or flaky tests were found.
- **Core flows work**:
  - a valid user can log in through the UI and the API;
  - wrong passwords and empty fields are rejected;
  - test cases with the required fields are saved and listed;
  - missing required fields are reported without saving, in the UI and the API.
- **Data hygiene**: after the run, no test case created by the suite remained on the shared account.

## 2. Results by test case

| ID | Title | Level | Type | Result |
|---|---|---|---|---|
| Setup | Authenticate as candidate | UI | | ✅ Pass |
| TC-LOGIN-01 | Valid login opens the dashboard | UI | Positive | ✅ Pass |
| TC-LOGIN-02 | Wrong password shows an error, no session | UI | Negative | ✅ Pass |
| TC-LOGIN-03 | Empty fields blocked, no backend call | UI | Negative | ✅ Pass |
| TC-LOGIN-04 | Invalid email format rejected ×4 | UI | Negative | ❌ Fail ×4 (DEF-01) |
| TC-NTC-01 | Test case saved and listed | UI | Positive | ✅ Pass |
| TC-NTC-02 | Required-field errors, nothing saved | UI | Negative | ✅ Pass |
| TC-API-01 | Login API: token / wrong password | API | Positive + Negative | ✅ Pass ×2 |
| TC-API-02 | Test case API: create-list-delete / missing title | API | Positive + Negative | ✅ Pass ×2 |

## 3. Defects

### DEF-01 (Medium): no email-format validation on login
| | |
|---|---|
| Found by | TC-LOGIN-04 (all 4 values) |
| Steps | 1. Open `/login` 2. Enter `user@` as the email and any password 3. Click **Login** |
| Actual | No email-format message is shown. `POST /api/candidate/login` is sent and returns "user@ is not authorized or wrong email/password combination" |
| Expected | A clear email-format message, and no backend call |
| Evidence | Masked screenshot, and the `login-requests` attachment listing the backend call, in the published report |

### Additional findings from exploration

These were found while exploring the app and the API. They are not covered by this beginner suite. Tests for them are planned for the intermediate assignment and already exist on the `intermediate` branch.

| ID | Severity | Finding |
|---|---|---|
| DEF-02 | Medium (security) | The login API returns `400` for a wrong password but `401` for an unregistered email. The message is the same, but the status code reveals which accounts exist |
| DEF-03 | Medium | The login API returns `500 Internal Server Error` (an HTML page) when `email` is missing from the request, instead of a `400` field error |
| DEF-04 | High (security) | Remember me stores the password in `localStorage`, encrypted with a key that is hardcoded in the public JS bundle, so anyone with access to the browser profile can decrypt it |
| DEF-05 | Low (accessibility) | Login and form inputs have no programmatically associated labels; the Remember me and Automated switches have no accessible name |

## 4. Evidence

Every run produces:
- **Screenshots**:
  - published runs: one per test, with the account email and name blacked out;
  - local runs: of failures by default, or of every test with `npm run test:evidence`, in `test-results/<test>/`.
- **Traces and videos**: local runs only. Open a trace with `npx playwright show-trace test-results/<test>/trace.zip`. Published runs contain neither, because both capture personal data that cannot be masked.
- **Attachments**: `faker-seed` on every test, `login-requests` showing captured backend calls, and `existing-test-case` with the generated data.
- **Reports**:
  - HTML: `reports/html` (`npm run report`);
  - JUnit: `reports/junit/results.xml`;
  - Allure: `reports/allure-results` → `reports/allure-report` (`npm run allure`). Statistic of this run: `{ failed: 4, skipped: 0, passed: 10, total: 14 }`.

In CI, the same reports are uploaded as the `playwright-reports` artifact (14 days). On `main`, the Allure report (with history) and the Playwright HTML report (`/playwright/`) are published to GitHub Pages.

## 5. Coverage against the plan

- All 8 planned test cases are automated and were executed.
- **Login**: positive (valid login) and negative (wrong password, empty fields, invalid email format), in the UI and the API.
- **New Test Case**: positive (create, then listed with existing test cases) and negative (missing required fields), in the UI and the API.
- Items deliberately left for the intermediate assignment are listed in the [test plan, section 8](test-plan.md#8-out-of-scope-planned-for-the-intermediate-assignment).

## 6. Conclusion and recommendation

- **Release readiness**: the basic Login and New Test Case flows work. The only defect found by this suite (DEF-01) is Medium and does not block use.
- **Fix DEF-01**: add client-side email-format validation, so invalid emails never reach the backend.
- **Review the exploration findings**, DEF-04 and DEF-02 first because they are security issues, and cover them with tests in the intermediate suite.
- **Mark known failures**: once DEF-01 has a ticket, mark TC-LOGIN-04 `test.fail()` with the ticket in an annotation, so the CI status stays green while the defect is open.
