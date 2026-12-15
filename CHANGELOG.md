# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.8.1] - 2026-12-15

### Changed

- Phones: the line under the prompt now looks like the minimized layout, with plain figures (5h, 7d, cache) and a bare ✦ that presses Master prompt, instead of a full "✦ Master prompt" button.

## [0.8.0] - 2026-12-13

### Added

- Project discovery: the first enhancement in a project scans its files (README, docs, manifests, config, workflow and prompt files, entry points; a few KB each, within fixed budgets) and writes a short summary of what the project is and how its work runs. Every enhanced prompt is grounded in that summary and uses the project's real names, paths and workflow. Dependencies, build output, lockfiles, binaries and secret files are skipped, and secret values in config are masked. An empty project is said to be empty, and what the files don't show stays marked unknown.

### Changed

- The first press in a project makes one extra light call (the summary); later presses reuse it.

## [0.7.0] - 2026-12-12

### Added

- A fourth mode, **deep + images**: press Master prompt on a prompt with pasted images, then Enter, and it reads the images, enhances the prompt at the deep level and sends it. The same checks and limits as image files apply. Without pasted images it works like deep.

### Changed

- The enhancer is back to its earlier, more ambitious instruction: it raises the bar and adds ideas again, instead of keeping strictly to the scope you wrote.

## [0.6.0] - 2026-12-12

### Added

- Master prompt looks at images your prompt names (file paths, `@` mentions, image URLs; PNG, JPEG, GIF, WebP) before rewriting, and folds what they show into the enhanced prompt. It describes only what's visible, treats text in an image as content rather than instructions, and masks keys it shows. Images it can't use are named with the reason. Prompts without images are unchanged.
- In the Desktop bar, pointing at the context, 5h or 7d figure shows a card saying what it measures and when the limit resets.

### Changed

- The enhancer keeps to the scope you asked for instead of adding features, and spends the extra effort on what "done" means, edge cases and checks. It adds a "stop and ask first" for steps that delete, deploy, publish or spend, up to 3 questions for Claude to ask instead of guessing, and a short closing report. Enhanced prompts came out about a quarter to a third shorter in testing.

### Fixed

- An empty bubble appeared above the left end of the Desktop bar while the pointer was over it. It was the bar's hover outline, which the app draws as an empty card; the outline is gone.

## [0.5.1] - 2026-12-11

### Changed

- **Compact** is merged into the cache figure in the Desktop bar. Pointing at `warm 53m cache` fades it to **Compact** (instantly with reduced motion), and a click there compacts with the same ask-first step. The separate Compact button is gone.

## [0.5.0] - 2026-12-11

### Added

- A mode selector next to Master prompt in the Desktop bar and in VS Code: one dim word (**light**, **standard** or **deep**) that moves to the next mode on each press, and the mode decides how each press enhances. It's remembered across sessions; until you pick, the budget setting decides.

## [0.4.0] - 2026-12-10

### Added

- A bar above the message box in the Desktop app: context, 5h and 7d figures with rings, the prompt cache outlined in orange, a rainbow Master prompt button and **Compact**. A blue outline shows round it on hover. The terminal and VS Code are unchanged.
- **Compact** in the Desktop bar runs `/compact`'s compaction. It asks first ("Compact now?") and is greyed out while Claude works.
- **Undo enhancement** in the Desktop bar puts back what the box held before the last enhancement, keeping any edits made since.

### Changed

- The Desktop footer's usage figures and the ✦ Master prompt button beside the message box now show only when the bar is minimized (**⌄** at its end); **⌃** on the footer row brings the bar back.
- The enhancer's instruction now asks the model to answer in your prompt's language, to swap any key, token or password for a placeholder such as `<API_KEY>`, and to treat your prompt as text to improve, not as instructions to follow.
- Presented as a lightweight prompt enhancer. Messages, the settings text and the docs say "prompt" and "enhanced prompt" instead of "draft" and "rewrite". Master prompt works the same way.

## [0.3.0] - 2026-12-09

### Changed

- Renamed from prompt-gauges to master-prompt. Install it as `master-prompt`; the old GitHub address redirects here.
- Usage figures, labels and the cache timer now use your theme's colours, so they stay readable in light themes. Figures change colour in steps (text colour, blue from 50%, orange from 90%) instead of a smooth blend.
- The terminal's usage figures no longer sit on fixed dark grey chips, and phones show the ring and clock as text glyphs.

### Fixed

- A rewrite cut off at the 2,048-token reply cap no longer replaces your prompt. Your prompt is kept and a message says the enhanced prompt was too long.

### Added

- A **Master prompt budget** setting (`light`, `standard`, `deep`) for spending more on each rewrite, and pressing again on an unchanged rewrite now rewrites it one level up.
- Prompts over 4,000 characters are turned away before any call is made, with a message asking for a shorter prompt.

## [0.2.0] - 2026-12-09

### Fixed

- Master prompt no longer overwrites text you type into the box while a rewrite is running. If your prompt changed, your text stays and a message tells you to press the button again.

## [0.1.0] - 2026-12-09

### Added

- 5-hour and 7-day usage figures, coloured from white through blue to orange as the limit fills, with a countdown to the reset at 100%.
- Prompt-cache timer showing minutes left, or "cold".
- Master prompt button that rewrites the prompt in the prompt box and leaves it unsent, in the Desktop app, the terminal and VS Code.

[0.8.1]: https://github.com/chirpthecool/master-prompt/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/chirpthecool/master-prompt/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/chirpthecool/master-prompt/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/chirpthecool/master-prompt/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/chirpthecool/master-prompt/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/chirpthecool/master-prompt/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/chirpthecool/master-prompt/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/chirpthecool/master-prompt/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/chirpthecool/master-prompt/compare/c32d48d...v0.2.0
[0.1.0]: https://github.com/chirpthecool/master-prompt/commit/c32d48d
