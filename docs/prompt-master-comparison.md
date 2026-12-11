# What prompt-master teaches Master prompt

A comparison of [nidhinjs/prompt-master](https://github.com/nidhinjs/prompt-master) (MIT, read at SKILL.md v1.8.2) with Master prompt's enhancer, and what changed as a result. The ideas are adapted in our own words. No text was copied.

## Sources

- **The video:** the 43-second demo in the author's [LinkedIn post](https://www.linkedin.com/posts/nidhin-jn_a-few-months-ago-i-released-a-free-open-source-activity-7516391527494008832-csY1). I reviewed frames every 1.5 to 3.5 seconds at full resolution, zooming in on the on-screen text, plus LinkedIn's transcript of the narration. The transcript has no timestamps, so narration times below come from the burned-in captions on each frame.
- **The repo:** `SKILL.md` (the skill itself), `references/patterns.md` (37 failure patterns), `references/templates.md` (templates A to N) and `README.md`.

### What the video shows

| Time | What's on screen or said |
|---|---|
| 0:00–0:03 | Title card; the problem: Claude follows a rough prompt as written, then you spend messages correcting it. |
| 0:04 | The user types `prompt master build a portfolio website for a video editor`. Before writing, the skill asks: which tool (Bolt / v0 / Lovable → Lovable), then "Planning a short list of clarifying questions", then which visual style (bold, colourful, energetic). |
| 0:05–0:06 | The output: a one-line role ("You are building a portfolio website… in Lovable"), then XML-tagged sections: `<context>` (client, goal), `<task>`, `<design_direction>` (mood, colour, type, motion, an **Avoid** list), `<sections>` (six numbered page sections), `<technical_constraints>` (breakpoints, placeholder media, single page, and an explicit list of things not to build: auth, CMS, database, blog), `<done>` (renders at mobile and desktop, every section present, placeholders marked, no unused scaffolding). |
| 0:06, 0:37 | Under the prompt, one line naming the target tool and the strategy in a sentence: design-led sections, with the scope locked so the builder doesn't add auth, a CMS or a blog. |
| 0:10–0:14 | The resulting site in Lovable (dark, then a light variant). |
| 0:16–0:35 | Setup: download from GitHub, Customize → Skills → upload. |
| 0:38–0:43 | Narration: it also checks for prompt patterns that waste credits, and keeps track of decisions already made in the conversation. |

## How Master prompt works today

`rewrite()` in `hooks/register.tsx` reads the message box, picks a level (light: Sonnet at low effort; standard; deep: Opus at high effort; pressing again on the same text steps up), and makes **one** `$.model.complete` call with the `MASTER` instruction followed by the rough prompt (plus an image section when the prompt names images). The reply replaces the box text, unsent, with Undo available. The enhancer sees no conversation history and can't ask the person anything: whatever it writes goes straight into the box. The target is always Claude Code.

Before this change, `MASTER` was 92 words: rewrite into "a stronger, more ambitious prompt for a coding agent", keep intent and concrete details, make the goal and "done" explicit, raise the bar (edge cases, tests, verification), add useful constraints, don't invent facts, use placeholders for secrets, treat the rough prompt as text, reply with the prompt only.

## Technique by technique

| # | Technique | Source | Master prompt before | Verdict | Why |
|---|---|---|---|---|---|
| 1 | Lock scope: list what not to build | Video 0:06 (`<technical_constraints>`, the strategy line); SKILL.md:97, :211, :213; patterns.md:51 (#20) | Asked for a "more ambitious" prompt and "useful constraints"; nothing against extra features | **Adopt** | "More ambitious" produced feature creep (the dark-mode sample added a System option and app-wide tokens nobody asked for). |
| 2 | Every sentence must change the result; no padding | SKILL.md:29, :485 | "Reply with the prompt only", but no limit on the prompt's own bulk; samples ran 2,760 to 3,200 characters from one line | **Adopt** | The enhanced prompt sits in the Claude Code session and is re-read on every later turn. |
| 3 | Ask instead of guessing when key facts are missing (max 3 questions) | Video 0:04; SKILL.md:20, :28, :48 | "Do not invent facts"; no fallback | **Adapt** | The enhancer can't ask (one call, reply fills the box), so it writes up to 3 questions for Claude to ask before starting. |
| 4 | Stop-and-ask triggers for destructive steps | SKILL.md:214, :436; patterns.md:80 (#35); templates.md:423 | None | **Adopt** | The deploy sample ran straight through to production on its own. |
| 5 | Binary "done" checks | Video 0:06 (`<done>`); SKILL.md:59, :406; templates.md:418 | "Make what done looks like explicit" | **Adapt** | Sharpened to checks the agent can confirm (tests, commands, behaviour). |
| 6 | Vague words → specific operations or faults | SKILL.md:404, :407, :419; patterns.md:11, :15, :41 | Implicit | **Adopt** | One line; "it's broken" and "faster" become a fault and a measure. |
| 7 | Grounded findings for analysis tasks | SKILL.md:412, :462–465; templates.md:427 | None | **Adopt** | Root cause with evidence, and what is still unverified. |
| 8 | A short closing report grounded in evidence | templates.md:427–430; SKILL.md:434 | Sometimes, by chance | **Adopt** | Cheap, and it makes the agent's result checkable. |
| 9 | Goal and hard constraints first | SKILL.md:442, :482 | No ordering | **Adopt** | One clause. |
| 10 | Sections only when the task has parts | Video 0:05; SKILL.md:85; templates.md:396 (Template M) | No guidance; output used headings even for one-liners | **Adapt** | Markdown headings, not XML: the person reads and edits the result in the box. |
| 11 | Never ask for hidden reasoning | SKILL.md:27, :88; patterns.md:65 (#27) | No rule | **Adopt** | One clause; current Claude models manage their own thinking. |
| 12 | Tool routing (Bolt, Cursor, Midjourney…) | Video 0:04; SKILL.md:64–365 | Single target | **Adapt** | Only the Claude Code route applies (SKILL.md:205–216); the instruction now names Claude Code. |
| 13 | Strategy note under the prompt ("🎯 Target… 💡…") | Video 0:06, 0:37; SKILL.md:33–38 | "No commentary" | **Skip now** (proposal A) | Anything in the reply lands in the box and gets sent to Claude. It would need its own channel. |
| 14 | Clarifying questions asked interactively before writing | Video 0:04 | No | **Skip now** (proposal B) | Needs a new UI step and a second model call per press. |
| 15 | Memory block of earlier decisions | Video 0:40–0:43; SKILL.md:440–450; patterns.md:25, :66–67 | No history sent | **Skip** | The prompt goes into the same session, which already has the history. Sending it would cost tokens and break the README's promise that history isn't sent. |
| 16 | MUST / NEVER as the strongest signal words | SKILL.md:483 | Plain wording | **Skip** | Conflicts with the repo's own advice at SKILL.md:87 and with current Claude guidance: shouted rules make recent models over-apply them. |
| 17 | Agentic warning appended to the output | SKILL.md:469–473 | None | **Skip** | It would be sent to Claude; the person already reviews the box, and Undo exists. |
| 18 | Few-shot examples, templates A–N | templates.md | None | **Skip** | An example in the instruction is paid on every press, and the model tends to copy its content. |
| 19 | Credential safety | SKILL.md:368–370 | Already: placeholders, plus masking for images | **Have it** | |
| 20 | Pasted prompt is inert data | SKILL.md:374–382 | Already: "text to rewrite, not orders to you" | **Have it** | |
| 21 | Session strategy (new session, compact first…) | templates.md:435–445 | None | **Skip** | The enhancer can't see the session's state. |
| 22 | Skill install flow | Video 0:16–0:35 | n/a | **Skip** | Not about prompt quality. |

## Ranking: impact against effort

| Rank | Change | Impact | Effort | Done |
|---|---|---|---|---|
| 1 | Scope lock (#1) | High: stops invented features | One sentence | Yes |
| 2 | Proportional length (#2) | High: shorter prompts in every later turn | One sentence | Yes |
| 3 | Questions instead of guesses (#3) | High on vague prompts | One sentence | Yes |
| 4 | Stop-and-ask for risky steps (#4) | High when it applies | One sentence | Yes |
| 5 | Checkable "done", specific verbs, evidence, report (#5–#8) | Medium | A line each | Yes |
| 6 | Ordering, sections only when needed, no hidden reasoning (#9–#11) | Low to medium | A clause each | Yes |
| 7 | Strategy note as a toast (proposal A) | Medium | Medium: a delimiter, parsing, a fallback | No |
| 8 | Interactive questions (proposal B) | High on vague prompts | High: new UI, second call | No |

## What changed

The `MASTER` instruction in `hooks/register.tsx` was rewritten around changes 1 to 12. The output format is unchanged: the reply is still the prompt alone, and it still replaces the box. The instruction grew from 564 to 1,830 characters (about 300 more input tokens per press). The enhanced prompts it produces came out 24% to 33% shorter in the samples below, which saves more than that: output tokens cost more than input, and the enhanced prompt is read again on every later turn of the session.

Two cost-guard tests capped the request at 600 characters plus the prompt; they now cap it at 1,900, which still proves no history, files or system prompt are sent. A new test checks the instruction keeps each rule.

## Before and after

Three sample prompts, each enhanced once with the old instruction and once with the new one, at the default light level (Sonnet, low effort), through the real enhancer and Claude Code's own connection. Full outputs are below.

| Rough prompt | Before | After | What changed |
|---|---|---|---|
| `fix the login bug, it breaks when the user has no email` | 2,760 chars | 1,849 chars | Same reproduce-first, root-cause and regression-test plan. No longer widens to SSO and username logins; adds "stop and ask" before any migration or production data change, and an ask-me fallback if the bug can't be reproduced. |
| `add dark mode to the settings page` | 3,048 chars | 2,139 chars | Before invented a three-way Light/Dark/System control, app-wide tokens "so other pages can adopt dark mode later", and a WCAG spec. After keeps to the settings page, lists the rest of the app as out of scope, and offers a System option only if the project already reads OS preferences or it's little extra work, saying so if skipped. |
| `make the dashboard load faster and then deploy it` | 3,202 chars | 2,421 chars | Before deployed on its own once checks passed. After stops before deploying, shows the measurements and the exact deploy command, waits for approval, and ends with 2 questions (deploy target, which view matters most). |

## Proposals not implemented

- **A. Strategy note as a toast.** Have the model end its reply with a delimited one-line note ("kept scope to the settings page; added a stop before deploy"), strip it from the box text and show it as a toast. It helps the person see what changed without reading the whole prompt. Risk: a model that forgets the delimiter would leak the note into the box, so it needs a strict parser and a fallback.
- **B. Ask before rewriting.** When the rough prompt is missing something critical, show up to 3 quick questions in the bar first, then rewrite with the answers. That's closest to the video, but it adds a step and a second model call to every vague press, so it should be optional.
- **C. Per-level instructions.** Light could ask for a tighter prompt and deep for a fuller plan. Worth trying once there's data on how people use the levels.

## Appendix: full outputs

### `fix the login bug, it breaks when the user has no email`

<details><summary>Before (2,760 characters)</summary>

```text
Fix the login bug that occurs when a user account has no email address.

**Goal**
Login must work correctly for users whose email is missing (null, undefined, or empty string). It should never crash or throw an unhandled error because of a missing email. Authentication should succeed or fail on its actual merits, and any failure should return a clear, intentional error response rather than a crash.

**Approach**
1. Reproduce the bug first. Find the login code path, trace where the email is accessed or assumed to exist (lookup, normalization such as lowercasing or trimming, validation, session or token creation, logging, notifications), and write a failing test that captures the failure before changing anything.
2. Identify the root cause rather than masking the symptom. Do not just wrap the code in a try/catch or add a blanket null check at the top level.
3. Implement the fix at the right layer, following existing project conventions for error handling, typing, and style.
4. Check for the same assumption elsewhere in the login flow and in closely related code (password reset, session refresh, profile loading, post-login hooks). Fix it where it's the same bug, and mention it in your summary where it's out of scope.

**Edge cases to cover**
- Email is null, undefined, an empty string, or whitespace only.
- Users who authenticate by another identifier (username, phone, SSO/OAuth) and legitimately have no email.
- A login attempt where the submitted email field is missing or blank, which should return a proper validation error rather than a server error.
- Existing users with an email must be unaffected (no regression).

**Tests and verification**
- Add automated tests covering the reproduction case and each edge case above, placed alongside the existing tests and using the project's current test framework.
- Run the full existing test suite, plus any linter and type checker the project uses, and confirm everything passes.
- Report the exact commands you ran and their results.

**Constraints**
- Keep the change minimal and focused. No unrelated refactors, dependency changes, or database schema changes unless the root cause demands it. If it does, explain why before making the change.
- Do not weaken security: no bypassing password checks, no leaking in error messages whether an account exists, and no logging of sensitive data.
- Preserve the existing public API and response formats unless they are the cause of the bug.

**Definition of done**
- The new tests fail before the fix and pass after it.
- The full test suite, linter, and type checks pass.
- Your final summary states the root cause, what you changed and why, which files were touched, and any remaining risks or related issues you noticed but did not change.
```

</details>

<details><summary>After (1,849 characters)</summary>

```text
Fix the login bug where login fails when the user has no email address.

**Investigate first**
- Reproduce the failure: log in as a user whose email is missing (null, empty, or absent, whichever the project's data model allows). Record the exact error, stack trace, or wrong behaviour you observe.
- Find the root cause in the code and give evidence for it (file and line, plus the reproduction output). Do not patch symptoms such as a blanket try/catch.
- Check whether the same assumption (email always present) is made elsewhere in the login path, and report it. Fix those places only if they are part of this same failure.

**Fix**
- Make login work for a user with no email, using the project's existing conventions for auth and error handling.
- Do not change behaviour for users who do have an email.

**Constraints**
- Keep scope to this bug. No refactors, new features, schema changes, or changes to the login flow's design.
- If the fix needs a data migration, a schema change, or touching production data or config, stop and ask before doing it.

**Done means**
- A new test fails before the fix and passes after it, covering login with no email. Add edge cases for both a null and an empty-string email if the project permits both.
- A test confirms login with an email still works.
- The project's full test suite, and its linter/type checker if it has them, pass. Run them and show the results.

**Closing report (short)**
- Root cause with evidence.
- What you changed, and which files.
- Test commands run and their results.
- Anything you could not verify, or any other places that make the same assumption but that you left alone.

If you cannot reproduce the bug from the code alone (for example, it depends on the login method, environment, or specific data), ask me for the exact steps or error message before changing anything.
```

</details>

### `add dark mode to the settings page`

<details><summary>Before (3,048 characters)</summary>

```text
Add a fully working dark mode to the settings page of this app, and make it a proper, user-controllable theme feature rather than a one-off style tweak.

**Start by investigating (before writing code):**
- Identify the framework, styling approach (CSS modules, Tailwind, styled-components, plain CSS, etc.), and any existing theme, design-token, or color-variable setup. Reuse what exists rather than introducing a parallel system.
- Locate the settings page, its components, and where user preferences are currently stored (local storage, backend profile, context/store), so the new setting fits existing patterns.
- Check whether any dark-mode or theme code already exists, and extend it instead of duplicating it.

**Behavior to implement:**
- Add a theme control to the settings page with three options: Light, Dark, and System (follows the OS `prefers-color-scheme` and updates live if the OS setting changes).
- Persist the choice using the app's existing preference mechanism, and restore it on load.
- Apply the theme without a flash of the wrong theme on initial load (e.g., set it early via a class or attribute on the root element before first paint, or the equivalent for this framework, including SSR if applicable).
- Style the settings page fully in dark mode: backgrounds, text, borders, inputs, selects, toggles, buttons, modals, dropdowns, focus rings, disabled and hover states, and any icons or images that assume a light background.
- Define colors through shared tokens or CSS variables so other pages can adopt dark mode later without rework. Do not scatter hard-coded colors.
- Meet WCAG AA contrast (4.5:1 for body text, 3:1 for UI components) in both themes, keep visible focus indicators, and make the control keyboard-accessible with proper labels and ARIA semantics.

**Constraints:**
- Keep the change scoped to the theme infrastructure and the settings page. Do not restyle unrelated pages beyond what's needed for the shared tokens to work, and don't regress light mode.
- Don't add a new dependency unless the existing stack clearly lacks a way to do this; if you do, justify it.
- Follow the repo's code style, naming, and file organization.

**Definition of done:**
- Switching between Light, Dark, and System on the settings page changes the theme immediately, and the choice survives a reload.
- No flash of incorrect theme on load, and no unstyled or unreadable elements on the settings page in either theme.
- Tests added or updated using the project's existing test setup, covering: default/System resolution, persistence and restore, switching themes, reacting to OS preference changes, and invalid or missing stored values falling back safely.
- Existing tests, lint, type checks, and build all pass. Run them and report the results.
- Verify visually or via the running app where possible, and note anything you could not verify.

When finished, summarize what you changed, which files were touched, any design decisions or tradeoffs, and any remaining places in the app that still need dark-mode support.
```

</details>

<details><summary>After (2,139 characters)</summary>

```text
Add a dark mode option to the settings page of this project.

Before writing code, inspect how the project handles styling and theming (existing theme tokens, CSS variables, a UI library's theme system, any stored user preferences) and follow those conventions. Reuse existing mechanisms instead of adding new dependencies or a parallel theming system.

**Requirements**
- The settings page has a control for choosing the theme. Offer light and dark, plus "system" if the project already reads OS preferences or it needs little extra work. Mention it in your report if you skip it.
- The choice is applied immediately without a page reload and persists across reloads and sessions, using whatever persistence the project already uses for user preferences (or the simplest one that fits, such as local storage, if none exists).
- Avoid a flash of the wrong theme on initial load where the project's rendering approach allows it.
- The settings page itself must look correct in dark mode: readable text contrast, and no hard-coded light colors left on its components.

**Out of scope**
- Restyling the rest of the app beyond what is needed for shared components used on the settings page to render correctly in dark mode. List any other screens that still look wrong in dark mode instead of fixing them.
- Redesigning the settings page, refactoring unrelated code, or adding other settings.

**Done means**
- The project's build, lint and type-check commands (whichever exist) pass.
- Existing tests pass, and you add tests for the theme selection and persistence logic following the project's current testing approach.
- You can confirm that toggling the theme changes the page's appearance, and that reloading keeps the choice. Run the app if you can; if you can't, say what remains unverified.

If the project has no clear place for user preferences or no existing theming approach, and the choice would significantly affect the design, ask me before proceeding.

When finished, give a short report: files changed, how the theme is applied and stored, the evidence from the checks above, and any known gaps such as screens not yet themed.
```

</details>

### `make the dashboard load faster and then deploy it`

<details><summary>Before (3,202 characters)</summary>

```text
Make the dashboard load measurably faster, then deploy it. Do not deploy until the improvement is verified.

**Context discovery (do this first, and don't assume anything I haven't told you)**
- Inspect the repo to identify the dashboard's framework, build tooling, data-fetching approach, and how deployment is currently done (CI config, scripts, hosting platform, docs). If the deploy process, target environment, or credentials are unclear, stop and ask me rather than guessing. Use placeholders such as <DEPLOY_TOKEN> or <API_KEY> for any secret, and never commit secrets.
- If "the dashboard" is ambiguous (multiple candidates), list them and ask which one.

**Step 1: Baseline**
- Before changing anything, measure current load performance and record the numbers: bundle size (total and per chunk), Lighthouse or Web Vitals (LCP, FCP, TBT/INP, CLS), time to interactive content, number and size of network requests, and slowest API calls. Use a production build, not the dev server, and note the conditions (throttling, cache state) so results are reproducible.
- Identify the top bottlenecks from evidence (bundle analysis, network waterfall, profiler), not from guesses.

**Step 2: Optimize**
Work on the biggest measured bottlenecks first. Consider, where they apply:
- Code splitting and lazy loading of routes, heavy charts, and below-the-fold widgets; removing or replacing oversized dependencies; tree-shaking.
- Parallelizing or deduplicating API requests, eliminating waterfalls, caching, pagination, and trimming over-fetched payloads.
- Skeletons or progressive rendering so useful content shows early.
- Image/font optimization, compression (gzip/brotli), and sensible cache headers.
- Avoiding unnecessary re-renders and expensive work on the main thread.

Constraints:
- Keep behavior and visuals unchanged. No removed features, no broken data, no changes to public APIs or unrelated code.
- Keep each change small and separately committed with a message stating its measured effect.
- Handle edge cases: empty data, slow or failed requests (loading and error states still work), large datasets, and cold versus warm cache.

**Step 3: Verify**
- Re-run the same measurements under the same conditions and report a before/after table. Aim for a meaningful improvement on the main metrics, and tell me honestly if gains are small.
- Run the existing lint, type-check, and test suites; fix anything you broke. Add tests or a performance budget check (e.g., bundle-size limit in CI) where reasonable to prevent regressions.
- Smoke-test the production build locally: key pages render, data loads, no console errors.

**Step 4: Deploy**
- Only if verification passes, deploy using the project's established process, to staging first if one exists. Confirm the deployment succeeded (health check, load the live dashboard, re-measure key metrics on the deployed version).
- Have a rollback plan ready and state it. If the deploy fails or metrics regress in production, roll back and report.

**Final report**
Summarize what you changed and why, the before/after metrics, test results, the deployment target and URL, how to roll back, and any remaining bottlenecks or follow-up suggestions.
```

</details>

<details><summary>After (2,421 characters)</summary>

```text
Goal: reduce the dashboard's load time, then deploy the result only after I confirm.

**Constraints**
- Do not change the dashboard's visible behaviour, data, or features. Out of scope: redesigns, new features, unrelated refactors, dependency upgrades unless one is the proven cause of slowness.
- Do not deploy, publish, or touch production until you have shown me the results below and I have explicitly approved.

**Steps**
1. Find the dashboard's entry point, how it loads data, and the project's build, test, and deploy commands from the repo. If the deploy target or process is unclear, ask me rather than guessing.
2. Measure the baseline before changing anything. Use the project's existing tooling where possible (for example a build size report, or a browser performance or Lighthouse run against a local build). Record concrete numbers such as load time, time to first meaningful content, JS bundle size, number and duration of network requests, and slowest API calls.
3. Identify the root causes of the slowness from that evidence (for example large bundles, blocking or sequential requests, unoptimised assets, expensive renders, slow queries). Rank them by measured impact.
4. Fix the highest-impact causes first, in small changes. Re-measure after each one, and keep only changes that show a measurable improvement.
5. Run the project's full test suite, linter, and build. All must pass, and tests that passed before must still pass. Add or adjust tests only where a change needs them.

**Done means**
- Before and after numbers use the same method and conditions, and show a clear improvement.
- Tests, lint, and build pass.
- The dashboard still renders the same content and works as before, checked locally.

**Before deploying**
Stop and give me a short report: what changed, the before and after measurements, test results, anything you could not verify (for example production-only conditions), and the exact deploy command and target you plan to use. Wait for my approval. After approval, deploy, then confirm the deployment succeeded and report what you checked. Do not use or print any credentials; if one is needed, ask me and refer to it as <DEPLOY_CREDENTIALS>.

**Questions to ask before starting if the repo doesn't make them clear**
1. Where and how is the dashboard deployed (environment, command, pipeline)?
2. Is there a target load time or a specific slow page or view I care about most?
```

</details>
