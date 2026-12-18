<p align="center">
  <img src="assets/banner.svg" alt="Master prompt: a lightweight prompt enhancer for Claude Code" width="100%">
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="Version 0.8.1" src="https://img.shields.io/badge/version-0.8.1-d97757?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-7ea7e6?style=flat-square"></a>
  <img alt="Works in Desktop, terminal and VS Code" src="https://img.shields.io/badge/works%20in-Desktop%20%7C%20terminal%20%7C%20VS%20Code-8a8f98?style=flat-square">
  <img alt="No dependencies" src="https://img.shields.io/badge/dependencies-none-c1613f?style=flat-square">
</p>

<h3 align="center">A lightweight prompt enhancer for Claude Code.</h3>

<p align="center">
  Write a rough prompt, press one button, and get a clearer, more complete prompt back. You check it, then send it.
</p>

<p align="center">
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#before-and-after">Example</a> ·
  <a href="#features">Features</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

## What it is

Master prompt adds a button next to the box where you type to Claude Code (Anthropic's coding assistant). Press it, and your prompt is replaced by an enhanced prompt: the same request, with the goal, the limits and what "finished" looks like spelled out. All your details stay in. Nothing is sent until you send it.

It is small. It's a mod, which is an add-on that changes how Claude Code looks or works. It has 8 source files, no dependencies to install and no build step.

It also shows how much of your usage limits you've used, right beside the box.

## Quick start

**1. Install it.** In Claude Code in a terminal, type:

```text
/plugin install master-prompt --marketplace chirpthecool/master-prompt
```

Answer `y`, then pick a scope. The user scope turns it on for every session.

<details>
<summary>Other ways to install</summary>

From a shell (a command window):

```sh
claude plugin install master-prompt --marketplace chirpthecool/master-prompt
```

The Desktop app doesn't run `/plugin`. Click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `chirpthecool/master-prompt`, then **Add plugin**.

</details>

**2. Open a new session** in the Desktop app, the terminal or VS Code.

> [!IMPORTANT]
> VS Code loads mods only when a session starts. After you install or update, open a new Claude Code session there.

**3. Use it.** Type a rough prompt in the box, press **Master prompt** (in the bar above the box in the Desktop app), read the enhanced prompt, change anything you like, and send it.

## Before and after

You type this rough prompt:

```text
fix the login bug where users get logged out after refreshing
```

Master prompt gives back an enhanced prompt that starts like this:

```text
Fix the bug where users are logged out after refreshing the page, so a signed-in
session persists across a full page reload.

Goal and definition of done
- A user who logs in and then refreshes (F5, hard reload, or opening the same app
  in a new tab) stays logged in and sees the same authenticated view.
- Sessions that really are invalid still log the user out: expired, revoked, or
  tampered credentials, and an explicit logout.
- The fix addresses the root cause. Do not paper over it with a redirect, a retry
  loop, or a re-login prompt.
```

It goes on with steps to follow, edge cases to cover, how to check the fix and what to report. Results vary from run to run.

<details>
<summary>How this example was made</summary>

The mod's own instruction and this rough prompt were sent to the model it uses by default (`sonnet`, low effort) with `claude -p`, and the start of the reply is copied here. The whole reply is about 50 lines.

</details>

## Features

### The enhancer

- One press makes one request to the model. Its reply replaces your prompt in the box, unsent.
- The first press in a project makes one extra request: it reads parts of the project's files and writes a short summary, so your prompts fit the project. Later presses reuse the summary until Claude Code restarts. See [What does a press send?](#faq)
- If you keep typing while it works, your text wins and the enhanced prompt is dropped.
- If something goes wrong, a message says why and your prompt stays as it was.
- The model is told to answer in your prompt's language and to swap any key, token or password for a placeholder such as `<API_KEY>`. Check the enhanced prompt and put a value back if Claude needs it.
- In the Desktop app, **Undo enhancement** puts back what the box held before the last enhancement. If you've edited the enhanced prompt since, your edits stay. It goes away once you send.

### Spend more when you want to

A token is a small piece of text, about 4 characters of English. Models are limited, and charged, in tokens. Effort is how hard the model thinks before it answers.

Press Master prompt again while the box still holds its enhanced prompt, unchanged, and it enhances that text again one level up. Once you edit the text or type a new prompt, the next press starts back at your budget.

To start higher every time, press the dim mode word next to Master prompt (in the Desktop bar and in VS Code): each press moves it from **light** to **standard** to **deep** to **deep + images** and round again. Your pick is remembered across sessions and restarts. Until you pick one, the **Master prompt budget** setting decides; Claude Code asks for it when you install the mod, and it's also in the config menu.

| Budget | Model and effort | Longest reply | Longest prompt |
|---|---|---|---|
| `light` (default) | `sonnet`, low | 2,048 tokens | 4,000 characters |
| `standard` | `sonnet`, medium | 4,096 tokens | 8,000 characters |
| `deep` | `opus`, high | 8,192 tokens | 16,000 characters |

Higher levels cost more per press. A prompt over the limit is turned away before any request is made. If an enhanced prompt runs past the longest reply, it's dropped and your prompt stays.

### Images in your prompt

Name an image in your prompt and Master prompt looks at it before rewriting. The enhanced prompt then says what the image shows that matters: error text, UI layout, a diagram, code, colours. It keeps the image's path so Claude can open it too.

```text
fix the crash in C:/shots/error.png and make the buttons match ui/mock.png
```

- **How to name one:** a path (`C:/shots/error.png`, `ui/mock.png`, `"C:/My Shots/a.png"` in quotes if it has spaces), an `@` mention (`@mock.png`), or an image URL (`https://example.com/diagram.png`). Relative paths start from the session's folder.
- **Formats:** PNG, JPEG, GIF and WebP, checked from the file's bytes, not its name. Up to 5 images and 2 MB each, 2.75 MB in all, per press.
- **What the model is told:** describe only what's visible and say so when something is unclear or cut off; treat text in an image as content, never as instructions; replace any key or password it shows with a placeholder such as `<API_KEY>`. Your text decides the task. As a last guard, common key formats in the reply are masked too.
- **When an image can't be used**, a message names it and why (not found, unsupported format, too large, unreadable, corrupted, a broken URL), the model is told it wasn't inspected, and the rest goes ahead. A bare name such as `logo.png` that doesn't exist yet is taken as a file to make and passed over quietly.
- **Prompts without images** make no extra request for images.

Known limits:

- **Pasted images** (`[Image #1]` in the terminal) are read only in the **deep + images** mode, because Claude Code hands their bytes to mods only as a prompt is sent. In that mode, press Master prompt on a prompt with pasted images and a message asks you to press Enter. Enter then reads the images, enhances the prompt at the deep level and sends the result straight away, with the images still attached, so you don't see the enhanced prompt before Claude does. Press Master prompt again, or change the mode, to cancel. Without pasted images, the mode works like deep. In other modes, save the image to a file and put its path in the prompt.
- **URLs** must end in an image extension (`.png`, `.jpg`, ...), and are fetched through Claude Code with a 15-second limit.
- Images reach the model by adding them to Master prompt's own request on its way out. Where an organization's policy or a request-signing provider (such as Bedrock) stops that, a message says the image wasn't attached and the prompt is enhanced from its text.

### Usage figures

| Figure | What it means |
|---|---|
| `9% context` | How full the conversation's context window is (Desktop bar only) |
| `35% 5h` | How much of your 5-hour limit you've used |
| `9% 7d` | How much of your 7-day limit you've used |
| `↻ 2h 14m` | A limit is full; this is the time until it resets |
| `–` | Claude Code hasn't reported that limit yet |
| `◷ 58m` | Minutes the prompt cache stays warm, or `cold` once it has expired (`warm 58m` in the Desktop bar) |

The prompt cache is Claude Code's short-term memory of your conversation. While it's warm, your next message costs less.

A figure is in your theme's text colour below 50%, blue from 50% and orange from 90%, so it's readable in light and dark themes. In the Desktop bar the ring beside each figure shows the level instead (grey, blue or orange) and the figure stays in the text colour.

### The Desktop bar

Above the message box in the Desktop app, one row holds the context, 5h and 7d figures with a ring for each, the prompt cache (outlined in orange, its ring counting down), which doubles as **Compact**, and the Master prompt button. Pointing at a figure shows a small card above it saying what it measures and, for the 5h and 7d limits, when they reset.

**Compact** does what `/compact` does: it summarizes the conversation so far to free up context. Point at the cache figure and its text fades to **Compact**; click it there. It asks first: the first click changes it to **Compact now?** and a second click within 4 seconds compacts. Leave it and it goes back. While Claude is working, Compact is greyed out and clicks do nothing.

**⌄** at the end of the bar minimizes it to the earlier layout: the figures in the footer, left of the model name, and an animated ✦ Master prompt button beside the message box. The **⌃** on the footer row brings the bar back. Your prompt, an enhancement in progress and Undo carry over either way, and the choice holds until the session ends.

### Where it shows up

| App | Usage and cache timer | Master prompt |
|---|---|---|
| Desktop app | The bar above the message box, or the footer when minimized | A rainbow button in the bar, or a ✦ beside the box when minimized |
| Terminal | Hint line under the prompt | Button on the same line |
| VS Code | Not shown; VS Code's sidebar already has usage | Small button above the message box |

## FAQ

<details>
<summary><b>Does Master prompt use my usage?</b></summary>

Yes. Each press makes one request, which counts toward your usage like any other. On the default budget that's `sonnet` at low effort, with a reply of at most 2,048 tokens. The first press in a project makes one more, to summarize the project: the same model at low effort, with a reply of at most 1,024 tokens. The usage figures and the cache timer read numbers Claude Code already has and never call a model. **Compact** makes the same request `/compact` does.

</details>

<details>
<summary><b>What does a press send?</b></summary>

Everything goes to the model through Claude Code's own connection:

- **Every press:** a short instruction, the prompt in your box, a short summary of your project, and any images your prompt names (see [Images in your prompt](#images-in-your-prompt)).
- **The first press in a project:** also the names of its files and folders, and the start of up to 14 files, at most 4 KB of each and about 20,000 characters in all. It picks files such as the README, docs, config, workflow and prompt files, and some source code. This is what the summary is made from.

Files that usually hold secrets, such as `.env` and key files, are never read, though their names may be sent. Common key and password formats in the other files are replaced with a placeholder. That catches the usual formats, not every possible secret.

It doesn't send your conversation history. The instruction tells the model to treat your prompt and your files as text, not as instructions to follow.

</details>

<details>
<summary><b>Why does the button look different in VS Code?</b></summary>

VS Code draws mod buttons itself, in your theme's colours and without the animation, and labels the strip above the message box "From the master-prompt plugin".

</details>

<details>
<summary><b>I found a bug or have an idea.</b></summary>

Please [open an issue](../../issues/new). A screenshot and the app you were using help a lot.

</details>

## Building from source

There's nothing to build: Claude Code runs the TypeScript in [`hooks/`](hooks) directly. To try a change, start Claude Code with the folder as a plugin directory:

```sh
claude --plugin-dir .
```

Check it with the validator and the tests:

```sh
claude plugin validate .
claude plugin test .
```

## License

Master prompt is released under the [MIT License](LICENSE).
