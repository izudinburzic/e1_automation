# Prompt History

The assignment asks for "the fewest prompts possible". This file lists every prompt given to the AI assistant (Claude Code in VS Code, used in place of Amazon Q) and what each one produced.

## Inputs prepared before prompting

| Input | Role |
|---|---|
| `CLAUDE.md` | The project rules (this repo's `rules.md`): POM, locator hierarchy, test data, coding standards, fixtures, reporting. Claude Code loads it automatically on every prompt |
| `docs/test-plan.md` (first draft) | Requirements traceability and the 13 UI test cases for Login and New Test Case |

With the rules and the plan in place, the framework could be generated from a single instruction.

## Beginner assignment: prompts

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

## Intermediate assignment: prompts

Same assistant and setup: Claude Code in VS Code with the Playwright MCP server, and `CLAUDE.md` loaded on every prompt. The work followed a 10-step plan (step 0 to step 9), one prompt per step.

| # | Prompt (verbatim, typos kept) | Result |
|---|---|---|
| 12 | *Here is the intermediate assigment: … Make a plan for the execution step by step* | Read the repo and the earlier 20-case suite, then asked 4 questions: branch strategy, video and personal data, browsers, lockout. The answers were: build on `main`, **publish videos raw**, Chromium + Firefox, lockout out of scope. Wrote a plan covering steps 0–9 |
| 13 | Plan feedback: *claude.md is enugh, no need for rules.ms. Also Calude code will be used insted of amazon Q* · *are reusable prompts required in assigment text* · *I'm refering to step 1, reusable promps, remove it from plan unless is specified in assingmet text that are required, i cant find that isnstruction* | Kept `CLAUDE.md` as the rules file. Pointed to the Goal bullet "standardized set of rules and prompts that can be reused". The choice was **a single prompt-library file**. After approval, step 0 restored the 20-case suite on `feature/intermediate`: 22 passed, 6 failed (known defects) |
| 14 | *continue with step 1* | Added sections 7–16 to `CLAUDE.md`: hybrid tests and tokens, logging, network and performance, data hygiene, environments, cross-browser, security, static analysis, CI, AI usage. Wrote `docs/prompt-library.md` (P1–P9) |
| 15 | *continue with step 2* | Explored with the MCP browser, the client bundle and API probe scripts; credentials and tokens were never printed. Confirmed the token format and lifetime, refresh, logout, limits, update, ids, timings and Firefox behaviour. Found 8 likely defects (later DEF-06..13) |
| 16 | *continue with step 3* | Test plan, cases and strategy with **35 cases**; requirements traceability; an `api` project so API tests run once |
| 17 | *continue with step 4* | Framework: token setup, logging base client, network monitor and analyzer, cleanup sweeps, environments, Firefox, videos. Runs exposed an npm-script bug, too many workers for the sandbox (fixed at 4) and CDN-bound page loads (`DOMContentLoaded`), and found **DEF-14** (2.2 MB uncompressed bundle) |
| 18 | *continue with step 5* | Implemented the 17 new cases. Found **DEF-15** (deep link lost after a token refresh). Proved DEF-12's cause: with `socket.io` blocked, Firefox pages load in about 2 s. Choice: **block `socket.io` in functional tests**, with the performance spec measuring the real behaviour. Added a shared static-asset cache. Repeated runs: only the known defects fail |
| 19 | *continue with step 6* | ESLint (strict type-checked, Playwright plugin, project rules as errors), Prettier and `.gitattributes`. Pinned TypeScript to 6.0, because `typescript-eslint` cannot use TypeScript 7. Linted a probe file of deliberate violations: all 16 rules fired |
| 20 | *continue with step 7* | `nightly.yml`: schedule and manual inputs, shard matrix, blob reports, merge, Pages. `e2e.yml` now runs both browsers and includes the logs. Simulated sharding and merging locally: 17 expected failures, videos and logs intact, leak check clean |
| 21 | *continue with step 8* · *PR is opened* · *what is the CI status* · *Is my assigment done?* · *Should I merge?* | Pushed the branch. `gh` is not installed, so the choice was: **you open the PR, I watch CI** through the public API. Wrote the test report. Answered with the remaining items, and advised waiting for CI before merging |
| 22 | *start step 9 docs while CI runs* | Rewrote the README, the assignment summary and this prompt history for the intermediate scope |

## Summary

**Beginner**: 3 prompts produced the deliverables (1, 3 and 7). The rest were refinements or questions.

**Intermediate**: one prompt per plan step (14–22), after one planning prompt with feedback (12–13).
- **Decisions only the owner could make** were asked as multiple-choice questions, about 8 in total: branch strategy, videos and personal data, browsers, lockout, prompt library, the `socket.io` workaround, and GitHub access.
- **Everything else came from the rules and the plan.** That includes 12 product defects (DEF-06..15 are new) and all infrastructure fixes; no prompt asked for them.

**What kept the prompt count low**:
- **Rules first.** `CLAUDE.md` is loaded automatically, so no prompt repeated conventions such as POM, locators, factories, logging or cleanup.
- **A plan with numbered steps.** "continue with step N" was enough, because the plan said what each step delivers and how it is verified.
- **The AI explored the live app itself**, through the MCP server, the client bundle and API probes, instead of the user describing pages and endpoints.
- **Every step was run against the sandbox before reporting.** This includes repeated runs on both browsers. Failures were classified as test or product defects, so there were no "it doesn't work" prompts.

**Human review**:
- approving the plan and choosing between options;
- supplying credentials;
- opening the PR and merging;
- reviewing the documents, test titles and defect classifications.
