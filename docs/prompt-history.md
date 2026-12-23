# Prompt History

The assignment asks for "the fewest prompts possible". This file lists every prompt given to the AI assistant (Claude Code in VS Code, used in place of Amazon Q) and what each one produced.

## Inputs prepared before prompting

| Input | Role |
|---|---|
| `CLAUDE.md` | The project rules (this repo's `rules.md`): POM, locator hierarchy, test data, coding standards, fixtures, reporting. Claude Code loads it automatically on every prompt |
| `docs/test-plan.md` (first draft) | Requirements traceability and the 13 UI test cases for Login and New Test Case |

With the rules and the plan in place, the framework could be generated from a single instruction.

## Prompts

| # | Prompt (verbatim, typos kept) | Result |
|---|---|---|
| 1 | *Create test framework based on CLAUDE.md and test plan. Configure MCP server to control the browser (playwright)* | Explored the sandbox with Playwright: the login page, validation and the network calls. Read the client JS bundle for the authenticated pages, routes, validation messages and API endpoints. Generated the whole framework: config, `BasePage`, 7 page objects, 6 components, fixtures, factories, API clients, the auth setup and 19 UI tests. Configured `.mcp.json` for `@playwright/mcp` with Chrome. Ran the public tests; 1 real defect found (DEF-01) |
| 2 | *Copy .env example to .env* | Created `.env`; flagged that real credentials had been typed into the committed `.env.example` |
| 3 | *Fix error from terminal* | Reproduced the failing setup. The menu and back-arrow links include an icon glyph in their accessible names; fixed the locators in two components. Result: 14 pass, 4 fail (DEF-01), 1 skip |
| 4 | *How can I see automation on chrome browser?* | Explained headed, UI and debug modes, the report, and how to switch to branded Chrome |
| 5 | *Gdje smo stali* ("where did we stop") | Status summary and open items |
| 6 | *npx playwright test --headed* | Ran the suite headed; same results |
| 7 | *Here is my full assignemt: … Chek what is already done and create a plan for what is left. Insted of amayon Q I will use claude code. Gude me step by step how to comple this assignemt* (plan feedback: *Insted of rules.md it is ok to have claude.md, so we can skip step 1*) | Gap analysis and a 7-step plan. After approval: probed the API and added 10 API tests (2 new defects: DEF-02, DEF-03), an evidence mode, the GitHub Actions workflow with Pages publishing, the strategy / plan / cases / report / prompt-history documents and the README. Ran the full suite: 22 pass, 6 fail (all product defects), 1 skip |
| 8 | *Can you remove email from public reports, paid account is not an option* | Public-report mode: masked screenshots, no traces or videos, a redaction reporter in front of HTML/JUnit/Allure, and a leak-check script that blocks CI publishing. Verified by scanning a full run and inspecting screenshots |
| 9 | *push to https://github.com/izudinburzic/e1_automation.git and publish* | Pushed; followed the CI run. Tests ran in CI with the same results as locally, the leak check passed, and the report was deployed to GitHub Pages. Re-scanned the public report for personal data and added the links to the report and README | Commit, push, CI run, Pages link added to the report and README |
| 10 | *delete lockout test it is unrelevant for this case, i cant get a user for that* | Removed TC-LOGIN-06 with its fixtures, env variables and CI secrets; marked it out of scope in the plan, cases, strategy and report (ID not reused). Reran the suite: 28 tests, 22 passed, 6 failed (product defects), leak check clean |
| 11 | *this assigment was biginner, and it should countain 7-8 basic positive and negative cases, so remove the rest, we will add rest in intermediate assignment* (choices: 6 UI + 2 API cases; keep the full suite on a branch) | Saved the full suite on the `intermediate` branch. Trimmed `main` to 8 cases (14 tests), removed the page objects and fixtures only the removed tests used, and rewrote the plan, cases and report for the beginner scope. Reran: 10 passed, 4 failed (DEF-01), leak check clean |

## Summary

- **Prompts that produced the deliverables**: 3 (prompts 1, 3 and 7). Prompts 8 to 11 were refinements: protecting personal data in the public report, publishing, and narrowing the scope to the beginner level. The rest were questions or status checks.
- **What kept the prompt count low**:
  - **Rules first.** `CLAUDE.md` is loaded automatically, so no prompt had to repeat conventions such as POM, the locator order, factories or the reporters.
  - **The AI explored the live app itself**, through Playwright scripts, the MCP server, the client bundle and API probing, instead of the user describing the page structure.
  - **Every generated test was run against the sandbox in the same prompt.** Failures were analysed and classified (test defect vs. product defect) before results were reported, so there were no follow-up "it doesn't work" prompts.
- **Human review**:
  - approving the plan;
  - deciding that `CLAUDE.md` serves as the rules file;
  - supplying credentials;
  - reviewing the documents, test titles and defect classifications.
