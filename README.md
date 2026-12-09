# prompt-gauges

A Claude Code mod that shows your usage limits and prompt-cache timer next to the prompt, and adds a **Master prompt** button that rewrites your draft into a stronger prompt and puts it back in the box, unsent, for you to read first.

## What it shows

| Surface | Usage figures and cache timer | Master prompt button |
| --- | --- | --- |
| Desktop app | In the footer, left of the model name: `35% 5h  9% 7d  ◷ 58m` | Animated ✦ pill beside the message box |
| Terminal | On the hint line under the prompt | Labelled button on the same line |
| VS Code | Not shown (VS Code's own sidebar already shows usage) | Small button above the message box |

- **5h / 7d**: how much of your 5-hour and 7-day usage limits you have used. The figure fades from white (0%) through blue (50%) to Claude orange (90% and up). At 100% it becomes a countdown to the reset, such as `↻ 2h 14m`. A dash means Claude Code has not reported that limit.
- **◷ minutes**: how long the prompt cache stays warm after your last request, or `cold`.

The figures come from Claude Code's own numbers and update after each reply. They never call a model.

## Master prompt

Type a draft, press the button, and the draft is replaced with a rewritten version that keeps your intent and details but makes the goal, constraints and "done" explicit. Nothing is sent: read it, edit it, then send it yourself.

Each press makes **one** model call: `sonnet` at low effort, sending only a short instruction and your draft (no conversation history or files), with the reply capped at 2,048 tokens. Repeated presses while a rewrite runs are ignored. If the call fails, a message says why and your draft is left unchanged.

To use your session's own model instead, change `REWRITE_MODEL` in `hooks/register.tsx`.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install prompt-gauges --marketplace chirpthecool/prompt-gauges
```

Answer `y` to add the marketplace, then pick a scope (user installs it for every session). From a shell instead:

```
claude plugin install prompt-gauges --marketplace chirpthecool/prompt-gauges
```

In the Desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `chirpthecool/prompt-gauges`, then Add plugin.

In VS Code the mod loads with the session, so open a new Claude Code session after installing or updating.

## Known limits

- **Desktop footer width**: the footer fits about 22 characters. A reset countdown (`↻ 2h 14m`) is longer than a percentage, so the footer may be cut with "…" while a limit is full.
- **Light themes**: the figure colours are fixed for dark themes; low percentages (near white) are hard to read on a light theme.
- **VS Code**: the button is VS Code's own (theme coloured, not animated), and VS Code labels the strip above the box "From the prompt-gauges plugin".
- **Desktop button position** is calibrated in character cells; a different app zoom or text size can shift it by a pixel or two.

## Development

```
claude plugin validate .
claude plugin test .
```
