# Prompt Library

Reusable prompts for building and maintaining a Playwright test suite with an AI coding assistant (Claude Code with the Playwright MCP server). They are project-agnostic: replace each `{{placeholder}}` and use them on any web application.

## How to reuse on a new project

1. Copy `CLAUDE.md` (the rules) and this file into the new repository. Change the project-specific parts of the rules: the file layout examples, the feature tags and the environments.
2. Configure the Playwright MCP server (`.mcp.json`) so the assistant can open and inspect the app.
3. Use the prompts in order: **P1 → P2 → P3** builds the framework; **P4–P7** add coverage; **P8–P9** keep it healthy.
4. The prompts reference the rules instead of repeating them. Because the assistant loads `CLAUDE.md` automatically, a short prompt is enough.
5. Record each prompt that produced a deliverable in `docs/prompt-history.md`.

| # | Prompt | Use when |
|---|---|---|
| P1 | Explore the application | Before writing any locator, client or plan |
| P2 | Generate the test plan | After exploration, before code |
| P3 | Scaffold the framework | Once per project |
| P4 | Page Object | A new page or component |
| P5 | UI tests | Cases that test a user flow |
| P6 | API tests | Cases that test an endpoint |
| P7 | Hybrid test | Cases that combine API setup or verification with a UI flow |
| P8 | Triage a failure | A test fails locally or in CI |
| P9 | Review against the rules | Before every commit of generated code |

---

## P1. Explore the application

```text
Using the Playwright MCP server, explore {{base_url}}, focusing on {{features}}.
Log in with the credentials from .env (never print them).

For each page, record:
- the route, the page title, and the main headings;
- every interactive element with its accessible role and name, labels, placeholders,
  and any data-testid attributes;
- the validation messages for empty and invalid input, word for word;
- the network calls each action makes: method, path, status, request and response shape,
  and timing;
- where the session is stored (cookies, localStorage, sessionStorage) and the token format.

Also check: protected routes without a session, logout, field length limits,
and the behaviour in {{second_browser}}.

Do not write test code yet. Output a "confirmed facts" list I can paste into the test plan,
and list anything you could not confirm.
```

## P2. Generate the test plan

```text
Write docs/test-plan.md for {{features}} from these requirements:
{{requirements_or_link}}
Use the confirmed facts from the exploration.

Include:
- scope, approach, environments, browsers ({{browsers}}), entry and exit criteria,
  risks, and out of scope;
- a requirements traceability table (requirement → test case IDs);
- {{min_cases}}–{{max_cases}} test cases with ID, title, level (UI / API / hybrid),
  type (positive / negative / security / performance), priority, and tags allowed by CLAUDE.md;
- for each feature: positive and negative paths, security checks, data cleanup,
  API cases, at least one hybrid case, and API performance metrics.

Put the steps, data and expected results for each case in docs/test-cases.md.
Mark anything that depends on an unconfirmed fact as an open question, not as an expected result.
```

## P3. Scaffold the framework

```text
Scaffold the test framework from CLAUDE.md and docs/test-plan.md:
- dependencies, playwright.config.ts, tsconfig (strict), eslint and prettier config,
  .gitignore, and .env.example;
- src/utils/env.ts with the environment selection (TEST_ENV) and
  config/environments/{{env_names}}.json;
- BasePage, the logger, the API base client, fixtures (faker, uniqueKey, API clients, pages,
  network monitor), and global setup and teardown for data hygiene;
- an auth setup that logs in through the API and stores the bearer token;
- HTML, JUnit and Allure reporters, and package.json scripts;
- .github/workflows/e2e.yml and nightly.yml as described in CLAUDE.md section 15.

Then implement the test cases in the plan (P4–P7 rules apply).
Run lint, typecheck and the whole suite on every browser.
Report the results with every failure classified as a test defect or a product defect.
```

## P4. Page Object

```text
Create a Page Object for {{page_name}} at {{route}}, following CLAUDE.md sections 1–2.
First open the page with the MCP server and take a snapshot.
Locators must follow the locator hierarchy. Any CSS or XPath fallback needs the
LOCATOR-FALLBACK comment with a reason.
Name actions after user intent ({{actions}}); an action that navigates returns the next page object.
Put shared parts ({{components}}) in components.
Register the fixture in pages.fixture.ts.
No assertions in the page object.
```

## P5. UI tests

```text
Implement UI test cases {{case_ids}} from docs/test-cases.md in tests/{{feature}}/{{feature}}.spec.ts.
- Arrange through fixtures (API-seeded data, stored bearer token). Act through page objects.
  Assert in the spec with web-first assertions.
- Use test.step for each phase, the case's tags, and behaviour-style titles.
- Negative cases: also assert that nothing was saved or sent (network or API check).
Run the new tests on every browser with --repeat-each=3 and fix any flakiness before reporting.
```

## P6. API tests

```text
Implement API test cases {{case_ids}} in tests/api/{{feature}}.api.spec.ts for {{endpoints}}.
- Confirm the real status codes and bodies first by calling the endpoints.
- Use the typed client in src/api/ (extending the logging base client). Add raw methods
  for negative cases.
- Assert the status, body shape and exact error messages. For security cases, cover a missing,
  tampered and expired token.
- Performance case: call the endpoint perf.samples times and attach min, avg, p95 and max.
  Assert p95 < perf.apiP95Ms.
- Clean up everything created, in fixture teardown.
```

## P7. Hybrid test

```text
Implement hybrid case {{case_id}} in tests/{{feature}}/{{name}}.hybrid.spec.ts:
- Arrange through the API: {{api_setup}}, provided by a fixture that cleans up after itself.
- Act and assert in the UI only for: {{ui_behaviour}}.
- Verify through the API: {{api_verification}}, comparing with the factory object.
- Skip every UI step that the API can do faster, including logging in (use the stored token).
Report how long the test takes, compared with a pure-UI version of the same flow.
```

## P8. Triage a failure

```text
Test "{{test_title}}" fails on {{browser}} / {{environment}}. Evidence: {{error_or_report_link}}.
1. Reproduce it locally with the same seed (TEST_SEED from the faker-seed attachment).
2. Read the trace, video, api-log and network-log.
3. Classify the failure: test defect (locator, timing, data, environment) or product defect.
4. Test defect: fix the root cause. No retries, sleeps or try/catch.
   Product defect: keep the test failing, and add a defect entry
   (ID, steps, expected, actual, evidence) to docs/test-report.md.
5. Rerun with --repeat-each=3 and report the outcome.
```

## P9. Review against the rules

```text
Review the uncommitted changes against CLAUDE.md. List each violation with file:line, the rule,
and the fix. Check in particular:
- locators outside page objects, the locator hierarchy, and fallbacks without a reason;
- assertions in page objects; non-web-first assertions; fixed waits; per-test timeouts;
- data not cleaned up, data without the E2E- prefix, Math.random or Date.now;
- secrets or tokens logged or attached;
- process.env outside env.ts, missing JSDoc, and missing return types.
Then run npm run lint, typecheck and the affected tests, and fix what you found.
```
