# Test Report: Sandbox (Login and New Test Case), Intermediate

Related documents: [Test Strategy](test-strategy.md) · [Test Plan](test-plan.md) · [Test Cases](test-cases.md)

| | |
|---|---|
| Application | QA Sandbox, `https://qa-sandbox.ni.htec.rs` (`TEST_ENV=dev`) |
| Build under test | Production sandbox as of the run date (client bundle `main.b50fb18f`, vendor bundle `2.d6fab934`) |
| Run date | 2026-12-24 |
| Run type | Local, as CI runs it (`npm run test:public`): video, masked screenshot and logs for every test, report text redacted, traces off. `npm run report:check` passed |
| Browsers / runner | Chromium 1254 and Firefox 159 (Playwright 1.65), plus the `api` project; Node.js 24, Windows 11, 4 workers |
| Published report | Allure: https://izudinburzic.github.io/e1_automation/ · Playwright HTML: https://izudinburzic.github.io/e1_automation/playwright/ · Run logs: https://izudinburzic.github.io/e1_automation/logs/ |
| CI runs | Section 7 · all runs: https://github.com/izudinburzic/e1_automation/actions |

## 1. Summary

| Test cases | Tests | Passed | Failed | Flaky | Duration |
|---|---|---|---|---|---|
| 35 | 115 | 88 | 27 | 0 | 2.9 min |

The 115 tests are the auth setup, 39 browser tests on each of Chromium and Firefox, and 36 API tests that run once.

- **Every failure is a product defect**: the 27 failures come from 12 defects (section 3). There are no test defects. Repeating the browser projects twice (`--repeat-each=2`) failed only on the same defects, so no test is flaky.
- **Core flows work on both browsers**:
  - a valid user can log in;
  - the bearer token is stored, accepted by the API, refreshed when expired, and removed by logout;
  - test cases are created, listed in full, edited and deleted, and the UI and the API agree on every field;
  - required fields, length limits and whitespace-only values are rejected in the UI and the API;
  - SQL and script input is shown as text and never runs.
- **Main risks found**:
  - **Security**:
    - logout does not revoke the token on the server (DEF-10);
    - a forged token leaves the user on a page that never loads, instead of redirecting to login (DEF-11);
    - the status code of a failed login reveals whether an account exists (DEF-02).
  - **Robustness**: three endpoints answer bad input with a 500 or a 30-second 502 instead of a 4xx (DEF-03, DEF-06, DEF-07, DEF-08).
  - **Performance**:
    - in Firefox, the app's real-time channel stalls page data for 10–26 s (DEF-12);
    - the 2.2 MB JavaScript bundle is served uncompressed (DEF-14).
- **Data hygiene**: global teardown logged "run left 0 test case(s) behind" for every run, and the account holds no `E2E-` records afterwards.

## 2. Results by test case

| ID | Title | Level | Chromium | Firefox | API |
|---|---|---|---|---|---|
| Setup | Store a session from an API login | API | | | ✅ |
| TC-LOGIN-01 | Valid login opens the dashboard | UI | ✅ | ✅ | |
| TC-LOGIN-02 | Wrong password: error, no session | UI | ✅ | ✅ | |
| TC-LOGIN-03 | Unregistered email: same generic error | UI | ✅ | ✅ | |
| TC-LOGIN-04 | Empty fields blocked, no backend call | UI | ✅ | ✅ | |
| TC-LOGIN-05 | Invalid email format rejected ×4 | UI | ❌ ×4 DEF-01 | ❌ ×4 DEF-01 | |
| TC-LOGIN-07 | Remember me ×3 | UI | ✅ ×3 | ✅ ×3 | |
| TC-LOGIN-08 | Forgot Password, Admin and Login links | UI | ✅ | ✅ | |
| TC-LOGIN-09 | HTTPS, masked password, labels, switch | UI | ✅ | ✅ | |
| TC-LOGIN-10 | Bearer token stored and accepted by the API | Hybrid | ✅ | ✅ | |
| TC-LOGIN-11 | Logout: confirm, cancel, token revoked | UI + Hybrid | ✅ ✅ ❌ DEF-10 | ✅ ✅ ❌ DEF-10 | |
| TC-LOGIN-12 | Invalid sessions ×6 | UI | ✅ ×3, ❌ DEF-11, DEF-13, DEF-15 | ✅ ×3, ❌ DEF-11, DEF-13, DEF-15 | |
| TC-LOGIN-13 | SQL and script input in the login form ×3 | UI | ✅ ×3 | ✅ ×3 | |
| TC-API-AUTH-01 | Valid credentials return a JWT and refresh token | API | | | ✅ |
| TC-API-AUTH-02 | Wrong password: generic error | API | | | ✅ |
| TC-API-AUTH-03 | Unregistered email: same response | API | | | ❌ DEF-02 |
| TC-API-AUTH-04 | Malformed requests ×2 | API | | | ✅, ❌ DEF-03 |
| TC-API-AUTH-05 | Token refresh ×3 | API | | | ✅, ❌ ×2 DEF-08 |
| TC-API-AUTH-06 | Login response time | API | | | ✅ |
| TC-NTC-01 | Saved with required fields and listed | UI | ✅ | ✅ | |
| TC-NTC-02 | Empty required fields: errors, nothing saved | UI | ✅ | ✅ | |
| TC-NTC-03 | Step order, Automated, optional Description | UI | ✅ | ✅ | |
| TC-NTC-04 | Placeholders, Enter key, back arrow | UI | ✅ | ✅ | |
| TC-NTC-05 | Length limits and whitespace-only values ×2 | UI | ✅ ×2 | ✅ ×2 | |
| TC-NTC-06 | HTML and script input shown as text | UI | ✅ | ✅ | |
| TC-NTC-07 | The list shows exactly what the API returns | Hybrid | ✅ | ✅ | |
| TC-NTC-08 | Created in the UI, every field saved | Hybrid | ✅ | ✅ | |
| TC-NTC-09 | Edit and delete a case seeded through the API ×2 | Hybrid | ✅ ×2 | ✅ ×2 | |
| TC-API-TC-01 | Create, list, get, delete | API | | | ✅ |
| TC-API-TC-02 | Field validation ×11 | API | | | ✅ ×10, ❌ DEF-09 |
| TC-API-TC-03 | Invalid tokens rejected ×7 | API | | | ✅ ×7 |
| TC-API-TC-04 | Update ×2 | API | | | ✅, ❌ DEF-06 |
| TC-API-TC-05 | Unknown and invalid ids ×4 | API | | | ✅ ×2, ❌ ×2 DEF-07 |
| TC-API-TC-06 | CRUD response times | API | | | ✅ |
| TC-DATA-01 | Cleanup sweep removes only the suite's records | API | | | ✅ |
| TC-PERF-01 | a) API health · b) static asset budget | UI | ✅, ❌ DEF-14 | ❌ DEF-12, ❌ DEF-14 | |

Failures per project: Chromium 9, Firefox 10, API 8.

## 3. Defects

| ID | Severity | Summary | Found by | Evidence |
|---|---|---|---|---|
| DEF-01 | Medium | No email-format validation on login; invalid emails are sent to the backend | TC-LOGIN-05 | Screenshot, `login-requests` attachment |
| DEF-02 | Medium (security) | Login returns `400` for a wrong password but `401` for an unregistered email, so the status code reveals which accounts exist | TC-API-AUTH-03 | Assertion `Expected: 400, Received: 401`, `api-log` |
| DEF-03 | Medium | Login returns `500` (HTML error page) when `email` is missing | TC-API-AUTH-04 | `Received: 500`, `api-log` |
| DEF-04 | High (security) | Remember me stores the password in `localStorage`, encrypted with a key that is in the public JS bundle | Code inspection (earlier suite) | Client bundle |
| DEF-05 | Low (accessibility) | Inputs have no associated labels; the switches and the delete button have no accessible name | Exploration | Accessibility snapshot |
| DEF-06 | High | `PUT /api/candidate/testcases/:id` with new step ids saves the change but responds `502` after a 30 s gateway timeout | TC-API-TC-04 b | "got no response within 5000 ms", `api-log` |
| DEF-07 | Medium | A non-numeric id (`abc`, `1.5`) gets `502` after 30 s instead of `400`/`404` (`GET` and `DELETE`) | TC-API-TC-05 c ×2 | "got no response within 5000 ms" |
| DEF-08 | Medium | `POST /api/token` with an invalid or missing refresh token returns `500` (HTML) instead of `401` | TC-API-AUTH-05 b, c | `Received: 500` |
| DEF-09 | Low | The "Expected result can not have more than 255 characters (n)" message reports the **title's** length as n | TC-API-TC-02 | Body `… (43)` for a 256-character expected result |
| DEF-10 | Medium (security) | Logout does not revoke tokens on the server; the old access and refresh tokens stay valid until they expire | TC-LOGIN-11 c | `Expected: 401, Received: 200` after logout |
| DEF-11 | Low | A forged or rejected token leaves the user on an endless "Loading..." page instead of redirecting to login | TC-LOGIN-12 d | Screenshot, video, `401` in `network-log` |
| DEF-12 | Medium (performance) | In Firefox, the `socket.io` long polling stalls page data for 10–26 s; with `socket.io` blocked, every page loads in about 2 s | TC-PERF-01 a (Firefox) | `slow: GET /api/candidate/testcases (20101 ms > 3000 ms)`, `network-summary` |
| DEF-13 | Low | An expired session sends the refresh request twice | TC-LOGIN-12 c2 | `Expected: 1, Received: 2` |
| DEF-14 | Medium (performance) | The 2.2 MB vendor bundle is served **uncompressed** (no gzip or brotli even when accepted), over HTTP/1.1 | TC-PERF-01 b | `large: GET /static/js/2.d6fab934.chunk.js (2225206 bytes)`; `curl -H "Accept-Encoding: gzip"` downloads 2,222,700 bytes |
| DEF-15 | Low | After a silent token refresh, the user is sent to the dashboard instead of the page they opened (the deep link is lost) | TC-LOGIN-12 b2 | `Received: …/dashboard` |

### Selected defect details

**DEF-10: the token works after logout**
1. Log in through the API and plant the token in the browser.
2. On `/testcases`, click **Logout** and confirm.
3. Call `GET /api/candidate/testcases` with the old token.

- **Actual**: `200` with the candidate's test cases.
- **Expected**: `401`. The server should revoke the session, or at least the refresh token, on logout.

**DEF-12: the Firefox stall**

Opening the list and the dashboard 8 times in a row in one browser:

| Browser | Time until the page shows its data |
|---|---|
| Chromium | 1.0–1.5 s every time |
| Firefox | 1.4–1.9 s, but 10–26 s on 3 of 8 loads (5 of 8 with a raised connection limit) |
| Firefox with `socket.io` blocked | 1.7–2.4 s every time |

Raising Firefox's connection limit per host does not help, so the cause is the real-time channel itself. In Firefox its WebSocket upgrade fails (`POST /socket.io` gets `400`), so it stays on long polling.

**DEF-06: an update that times out but is saved**
1. Send `PUT /api/candidate/testcases/:id` with `test_steps: [{ id: 1, value: "…" }]`, using ids that are not the stored step ids.
2. The response is `502 Bad Gateway` after 30 s, from nginx.
3. `GET /:id` shows the change was saved.

The app's own update, which sends the stored step ids, returns `200` in about 90 ms.

## 4. Performance

**API response times**, measured locally (10 sequential samples per operation)

| Operation | min | avg | p95 | max |
|---|---|---|---|---|
| `POST /api/candidate/login` | 160 ms | 197 ms | 279 ms | 279 ms |
| `POST /api/candidate/testcases` | 75 ms | 93 ms | 197 ms | 197 ms |
| `GET /api/candidate/testcases` | 61 ms | 66 ms | 71 ms | 82 ms |
| `GET /api/candidate/testcases/:id` | 53 ms | 55 ms | 59 ms | 59 ms |
| `DELETE /api/candidate/testcases/:id` | 56 ms | 59 ms | 62 ms | 62 ms |

From the GitHub runner of the first CI run, every call is about 110–130 ms slower (network distance): login min 267, avg 305, p95 594 ms; the slowest test case operation p95 620 ms. The first limit, 500 ms, was set from local runs only, and with 10 samples p95 was the single slowest sample, so both timing tests failed on CI without a product problem. The limit is now **1000 ms** with **20 samples** (`config/environments/*.json`), which still fails on a real slowdown. The `api-metrics` attachment of TC-API-AUTH-06 and TC-API-TC-06 holds the numbers of each run.

**Bearer-token login instead of UI login** (time from a new browser context to the Test Case List)

| | UI login | Token injected | Saved per new context |
|---|---|---|---|
| Chromium | 5.5 s | 1.9 s | 3.6 s |
| Firefox | 18.0 s | 2.2 s | 15.8 s |

Feature tests never log in through the UI. The setup project logs in once through the API, and API tests reuse one token per worker.

**Network analysis**: the network monitor records every browser request, and anomalies appear as `network-anomaly` annotations on each test. Besides DEF-12 and DEF-14 it showed:
- **Real-time channel**: about 24 `socket.io` requests per page load, from about 5 parallel sessions.
- **Third-party resources**: six CDN resources (Google Fonts, Font Awesome, Google `platform.js`, Bootstrap, jQuery, Popper) are loaded on every page. A slow CDN delays the page's `load` event, so the tests wait for `DOMContentLoaded` instead.
- **Load sensitivity**: with 8 parallel workers per browser on a 2.3 MB/s connection, Firefox pages timed out. The suite uses 4 workers and a static-asset cache shared by the run's workers, like a returning user's browser cache. TC-PERF-01 runs without the cache and without blocking `socket.io`, so it measures what a first-time user gets.

**Observation, not logged as a defect**: in Firefox, navigating again to the URL the page is already on sometimes aborts the list request (`NS_BINDING_ABORTED`), and the list then shows no cards and no error. It could not be linked to a user action, so TC-NTC-07 reloads the list through the menu.

## 5. Evidence

| Evidence | Where |
|---|---|
| Video of every browser test | Allure and Playwright HTML report, attachment `video` |
| Masked screenshot of every browser test | Attachment `screenshot` (email, name and the login error's email blacked out) |
| API calls with status, duration and bodies (redacted) | Attachment `api-log` on each test; `logs/run-<RUN_ID>.jsonl` |
| Browser responses, console and page errors | Attachments `network-log` and `network-summary`; annotation `network-anomaly` |
| Faker seed to reproduce generated data | Attachment `faker-seed` |
| Seeded data | Attachment `seeded-test-cases` |
| Response-time metrics | Attachment `api-metrics` (TC-API-AUTH-06, TC-API-TC-06) |
| Run logs of CI | Pages `/logs/` and the `playwright-reports` artifact (14 days) |

**Personal data**:
- **Text**: the published report text, the logs and every attachment are redacted, and `npm run report:check` blocks publishing if the account email, password or name remain.
- **Videos**: published as they are, by the project owner's decision, so they show the account email (typed on login) and name (on the dashboard). The password field is masked by the browser.

## 6. Coverage against the plan

- **All 35 planned cases are automated**, on both browsers where they test the UI.
- **Changes during automation**:
  - TC-LOGIN-12 split the expired-token checks into separate tests, so DEF-13 and DEF-15 fail without hiding the parts that work.
  - TC-PERF-01 became two tests (API health, static budget).
  - The HAR attachment was dropped, because it would contain the bearer token and the password; `network-log` holds the same timings.
- **Not covered**:
  - lockout or throttling (no lockable account, TC-LOGIN-06);
  - load testing;
  - mobile and WebKit;
  - the other modules.

## 7. CI runs

All runs are on GitHub-hosted Ubuntu runners, with `TEST_ENV=dev`, `EVIDENCE=1` and `PUBLIC_REPORT=1`.

| Run | Trigger | Commit | Tests | Failed | Result |
|---|---|---|---|---|---|
| [51589479317](https://github.com/izudinburzic/e1_automation/actions/runs/51589479317) | PR #1 | `799cd28` | 115 | 28 | Static analysis and leak check passed. 26 failures were known defects; 2 were the API timing tests, whose limit was set from local runs only (section 4). The limit was recalibrated |
| [51590941314](https://github.com/izudinburzic/e1_automation/actions/runs/51590941314) | PR #1 | `3c1b07f` | 115 | 26 | **Only known defects** (API 8, Chromium 9, Firefox 9). Leak check passed. Firefox did not show the DEF-12 stall in this run |
| [51594246306](https://github.com/izudinburzic/e1_automation/actions/runs/51594246306) | Push to `main` (merge of PR #1) | `0296e7a` | 115 | 26 | **Published to GitHub Pages**: 89 passed, 26 failed (known defects), videos on every browser test, run log at `/logs/`, frozen beginner report at `/beginner/` |
| [51594493533](https://github.com/izudinburzic/e1_automation/actions/runs/51594493533) | Nightly regression (manual) | `0296e7a` | 5 shards | see note | Static analysis, the shard plan and all 5 shards ran (API, Chromium ×2, Firefox ×2), and blob reports and logs were uploaded. **The merge job stopped**: `playwright merge-reports` exits with 1 when the merged results contain failed tests, even though it builds the reports. Fixed in `nightly.yml`: the step now fails only if the reports are missing. Verified locally |
| [51601967560](https://github.com/izudinburzic/e1_automation/actions/runs/51601967560) | Nightly regression (manual) | `da71d83` | 115 (5 shards) | 26 | **Merged and published**: 89 passed, 26 failed (known defects); 5 shard logs at `/logs/`; Allure history carried over from earlier runs; leak check passed |

**What CI confirmed**:
- **Same results as local runs**: the suite behaves the same on Linux runners as on Windows. The only difference is network distance, which adds about 120 ms per API call.
- **Leak check**: passed on every run, so the published text and logs contain no account email, password or name.
- **Firefox stall**: DEF-12 is intermittent, as expected. It appeared locally but not in the CI runs.
- **Static analysis**: `npm run check` passed on every run.
- **Nightly pipeline**: the sharded nightly run builds the same report as a single run (115 tests, the same 26 failures) and publishes it.

## 8. Conclusion and recommendation

The features work for the main user flows on both browsers. The suite is stable and leaves no data behind.

**Not ready from a security and robustness point of view.** Fix first:
- **DEF-10**: revoke tokens on logout.
- **DEF-04**: stop storing the password for Remember me.
- **DEF-02**: return the same status for every failed login.
- **DEF-06, DEF-07, DEF-03, DEF-08**: return `4xx` for bad input instead of `5xx` or a 30-second timeout.

**Fix next**:
- **DEF-12**: make Firefox use WebSocket or fewer polling sessions.
- **DEF-14**: enable gzip or brotli and HTTP/2 for static files.
- **DEF-11** and **DEF-15**: handle a rejected token and keep the deep link after a refresh.
- **The rest**: DEF-01, DEF-05, DEF-09, DEF-13.
