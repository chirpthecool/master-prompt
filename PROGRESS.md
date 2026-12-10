# Progress: overnight run, 2026-12-10

Branch: `feat/desktop-reference-bar` (from `main` at `81fb6db`). Nothing is pushed.

## Scope

No open GitHub issues or pull requests, no TODO or FIXME comments, no CLAUDE.md or docs folder. The one `shortcut:` comment (`hooks/register.tsx`, characters vs tokens) is a documented known limit, not a task. So the scope is the approved plan, with the answers given on 2026-12-10:

- **P1, Desktop reference bar:** a row above the prompt box on Desktop only: rings and figures for context, 5h, 7d and the prompt cache, the Master prompt pill with its rainbow, and Compact. The cache item has an orange outline; the bar glows blue on hover. The ✦ beside the box and the footer figures stay exactly as they are. Terminal and VS Code unchanged.
- **P2, Compact:** first click arms "Compact now?", a second click compacts; it disarms after a few seconds; disabled while Claude works.
- **P3, Enhancer:** undo the last enhancement, and a sharper rewrite instruction (same language, redact secrets, a few checklist rules), ideas only from the two prompt-master repos (both MIT).

## Status

| Item | State |
|---|---|
| P1 | done: `117ab0c` |
| P2 | done: `dd43e2f`, `65dd87f` |
| P3 | pending |
| Docs | pending |
| Final review | pending |

## Decisions and assumptions

- **Hover glow is an outline.** The band above the prompt box refuses `blur` (the engine says `Box prop "blur" is not allowed` there), so the blue glow from the reference is a blue rounded outline round the bar, revealed while the pointer is over it (`hover: { display: "flex" }` in the keyed bar). Its colour is the theme's `suggestion` key, so it suits light themes.
- **Ring colours.** SVG takes no theme keys, so the arcs are fixed colours: the sampled ones, moved just enough to read at 3:1 on white and on the dark page (a test checks both). Light arcs (≈#e8e8e8 in the reference) became `#8c8c8c`; 7d blue `#6b8fc7`; orange `#d97757`. Everything else in the bar uses theme keys (a light-theme test checks it).
- **Values keep the text colour.** The ring carries the level (grey, blue, orange); the figure stays in the text colour, as in the reference, except a full limit (orange countdown) or missing data (grey dash).
- **Cache ring.** It counts down its own lifetime: the cache's `ttl` (5m or 1h) from `$.session.usage()`, now kept in the gauges.
- **Sizes are provisional.** The reference frames are ~512px video captures: ring 12px, stroke 2px, pill colours sampled. Marked "provisional" in `hooks/theme.ts`.
- **The pill** is the same Client module as the ✦ beside the box, with a `pill` look: ✦ on a tile, the label one Text a letter, each a hue step behind the last, so the rainbow travels left to right. Every letter reads at 4.5:1 on the chip (tested round a whole loop). Hover, press, loading and reduced motion are the module's existing ones.
- **Compact.** The Desktop Button has no disabled state, so while Claude works "Compact" is dim text, not a control. Nothing reports a click elsewhere, so the 4-second wait is what disarms it. `plain` + `dimColor` is the closest to the reference's ghost text; a desktop may still draw its native button chrome.
- **Commit gate.** `dd43e2f` was committed before `tsc` finished (a test-only type error, fixed in `65dd87f`). History is left as is (no rewriting); every later commit is gated on a clean `tsc`.

## Skipped or blocked

- **Validator warning, pre-existing:** `claude plugin validate` says `no component is named BesidePrompt, so it never runs`. The same warning shows on an untouched copy of `main`: the `claude` CLI on PATH is 2.1.311, older than the app's engine, whose types do list `BesidePrompt`. Not changed. Worth updating the CLI to confirm.
- **Not synced to the loaded mod.** The copy Claude loads is in `~/.claude/dev-mods/…/master-prompt`, outside the project, so I didn't touch it. To try this branch there, copy `hooks/` and `types/` over (or reinstall from the branch) after review.
