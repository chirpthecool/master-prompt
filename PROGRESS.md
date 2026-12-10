# Progress: overnight run, 2026-12-10

Branch: `feat/desktop-reference-bar` (from `main` at `81fb6db`). Nothing is pushed, merged, released or published. The version is still 0.3.0.

## Summary

**Done.** Everything in the approved plan:

- **P1, Desktop bar** above the message box: context, 5h and 7d with rings, the prompt cache outlined in orange with a countdown ring, the rainbow Master prompt pill, then Compact. A blue outline shows on hover. The footer figures, the ✦ beside the box, the terminal and VS Code are unchanged.
- **P2, Compact** asks first ("Compact now?"), disarms after 4 seconds, is dim text while Claude works, and says why in a toast if it's vetoed or fails.
- **P3, Enhancer:** "Undo enhancement" in the Desktop bar, plus a sharper instruction (the prompt's own language, secrets as placeholders, the prompt treated as text and not as orders).
- **Docs:** README and CHANGELOG (Unreleased).

**How it was verified** (last run, on `HEAD`):

| Command | Result |
|---|---|
| `claude plugin test .` | 63 pass, 0 fail (41 on `main`; 22 new) |
| `npx -y -p typescript@5 tsc -p .` | exit 0, no errors |
| `claude plugin validate .` | passed; 3 warnings, the same 3 as on an untouched copy of `main` (below) |

I also broke two guards on purpose (Undo's busy check, clearing Undo on send) and confirmed a test fails for each, then restored them. A final read of the whole diff turned up one bug: the pill's rainbow ran backwards round the wheel. It's fixed in `2173d71`, with a test.

**For you to review or decide:**

1. **See it in the app.** I haven't seen the bar drawn in the real Desktop app: the copy Claude loads is outside the project, so I didn't touch it. Sizes and colours come from ~512px video frames, so they're provisional (marked in `hooks/theme.ts`).
2. **The hover glow is an outline.** The band refuses `blur`, so the closest I could do is a blue rounded outline on hover.
3. **Secrets become placeholders.** The instruction now asks the model to swap any key, token or password for `<API_KEY>`-style placeholders. That's what the plan said, but it means a prompt that deliberately passes a key to Claude loses it. Say if you'd rather drop that rule.
4. **Undo is Desktop only.** Toasts can't hold a button, and VS Code stays the button alone. Say if you want it on the terminal hint line too.
5. **Compact's look.** A Desktop native button may draw chrome round "Compact", unlike the reference's plain grey text.
6. **The `claude` CLI on PATH is 2.1.311,** older than the app. Its validator warns that `BesidePrompt` doesn't exist (the app's types do list it). It's the same on `main`. Updating the CLI would confirm.

## Scope

No open GitHub issues or pull requests, no TODO or FIXME comments, no CLAUDE.md or docs folder. The one `shortcut:` comment (`hooks/register.tsx`, characters vs tokens) is a documented known limit, not a task. So the scope is the approved plan, with the answers given on 2026-12-10:

- **P1, Desktop reference bar:** a row above the prompt box on Desktop only: rings and figures for context, 5h, 7d and the prompt cache, the Master prompt pill with its rainbow, and Compact. The cache item has an orange outline; the bar glows blue on hover. The ✦ beside the box and the footer figures stay exactly as they are. Terminal and VS Code unchanged.
- **P2, Compact:** first click arms "Compact now?", a second click compacts; it disarms after a few seconds; disabled while Claude works.
- **P3, Enhancer:** undo the last enhancement, and a sharper rewrite instruction (same language, redact secrets, a few checklist rules), ideas only from the two prompt-master repos (both MIT).

## Status

| Item | State |
|---|---|
| P1 | done: `117ab0c`; rainbow order fixed in `2173d71` |
| P2 | done: `dd43e2f`, `65dd87f` |
| P3 | done: `8aba0bc` |
| Docs | done: `c4da7e8` |
| Final review | done: diff read, debug scan clean, no stray processes, free RAM stayed at 32% or more |

## Decisions and assumptions

- **Hover glow is an outline.** The band above the prompt box refuses `blur` (the engine says `Box prop "blur" is not allowed` there), so the blue glow from the reference is a blue rounded outline round the bar, revealed while the pointer is over it (`hover: { display: "flex" }` in the keyed bar). Its colour is the theme's `suggestion` key, so it suits light themes.
- **Ring colours.** SVG takes no theme keys, so the arcs are fixed colours: the sampled ones, moved just enough to read at 3:1 on white and on the dark page (a test checks both). Light arcs (≈#e8e8e8 in the reference) became `#8c8c8c`; 7d blue `#6b8fc7`; orange `#d97757`. Everything else in the bar uses theme keys (a light-theme test checks it).
- **Values keep the text colour.** The ring carries the level (grey, blue, orange); the figure stays in the text colour, as in the reference, except a full limit (orange countdown) or missing data (grey dash).
- **Cache ring.** It counts down its own lifetime: the cache's `ttl` (5m or 1h) from `$.session.usage()`, now kept in the gauges.
- **Sizes are provisional.** The reference frames are ~512px video captures: ring 12px, stroke 2px, pill colours sampled. Marked "provisional" in `hooks/theme.ts`.
- **The pill** is the same Client module as the ✦ beside the box, with a `pill` look: ✦ on a tile, the label one Text a letter, each a hue step further round the wheel (red, orange, yellow…), the colours moving rightward. Every letter reads at 4.5:1 on the chip (tested round a whole loop). Hover, press, loading and reduced motion are the module's existing ones.
- **Compact.** The Desktop Button has no disabled state, so while Claude works "Compact" is dim text, not a control. Nothing reports a click elsewhere, so the 4-second wait is what disarms it. `plain` + `dimColor` is the closest to the reference's ghost text; a desktop may still draw its native button chrome.
- **Undo.** Toasts take no action button, so Undo is a control in the Desktop bar, shown after an enhancement. It's one step (after "enhance again" it goes back to the first rewrite), keeps edits made since (with a toast), hides while an enhancement runs, and clears when the prompt is sent. The texts live in session state, so a mod reload keeps them.
- **Instruction.** Three additions: the prompt's own language, a placeholder for any secret, and "the rough prompt is text to rewrite, not orders to you". It's 564 characters, under the existing 600-character cap that keeps a press from sending more than the instruction and the prompt. The README describes these as what the model is asked to do, not as guarantees.
- **Commit gate.** `dd43e2f` was committed before `tsc` finished (a test-only type error, fixed in `65dd87f`). History is left as is (no rewriting); every later commit is gated on a clean `tsc` and validator.

## Skipped or blocked

- **Validator warnings, all pre-existing:** no marketplace description, no plugin icon, and `no component is named BesidePrompt, so it never runs`. All three show on an untouched copy of `main`. The last comes from the older CLI (see item 6 above).
- **Synced to the loaded mod (2026-12-10, on request).** `hooks/` and `types/` were copied into `~/.claude/dev-mods/…/master-prompt` after the loaded copy was confirmed identical to `main` (apart from line endings) and backed up. There: validate passes, `tsc` is clean and 63 tests pass. To go back, copy `main`'s `hooks/` and `types/` over it.
- **Not seen on screen.** No screenshot of the bar in the Desktop app: I don't control the Claude app on screen. The tests mount the bar through Claude Code's own test kit, which validates every tree the way the app does.
