<p align="center">
  <img src="assets/banner.svg" alt="Master prompt: a Claude Code mod" width="100%">
</p>

<p align="center">
  <a href="CHANGELOG.md"><img alt="Version 0.3.0" src="https://img.shields.io/badge/version-0.3.0-d97757?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-7ea7e6?style=flat-square"></a>
  <img alt="Works in Desktop, terminal and VS Code" src="https://img.shields.io/badge/works%20in-Desktop%20%7C%20terminal%20%7C%20VS%20Code-8a8f98?style=flat-square">
  <img alt="Claude Code mod" src="https://img.shields.io/badge/Claude%20Code-mod-c1613f?style=flat-square">
</p>

<p align="center">
  Master prompt is a Claude Code mod that turns a rough draft into a clearer prompt with one press, and shows your usage limits and prompt-cache timer next to the prompt box.
</p>

<p align="center">
  <a href="#install"><b>Install</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

## Install

### 1. Add the mod

In a Claude Code terminal session, type:

```text
/plugin install master-prompt --marketplace chirpthecool/master-prompt
```

Answer `y` to add the marketplace, then pick a scope. The user scope installs it for every session.

Or from a shell:

```sh
claude plugin install master-prompt --marketplace chirpthecool/master-prompt
```

### 2. Start a session

Open a new Claude Code session in the Desktop app, the terminal or VS Code. The Master prompt button and the usage figures show up next to the prompt box.

> [!IMPORTANT]
> VS Code loads mods only when a session starts. After you install or update, open a new Claude Code session there.

<details>
<summary>Installing from the Desktop app</summary>

The Desktop app doesn't run `/plugin`. Click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `chirpthecool/master-prompt`, then **Add plugin**.

</details>

## Features

### Master prompt

Type a rough draft, press the button, and the draft is replaced by a rewrite that spells out the goal, the constraints and what "done" means, with all your details kept. Nothing is sent: you read it, change what you like and send it yourself.

1. Type a draft, such as `fix the login bug where users get logged out after refreshing`.
2. Press Master prompt (✦ in the Desktop app).
3. Read the rewrite, edit it, and send it.

If you keep typing while it works, your text wins and the rewrite is dropped. If the call fails, a message says why and your draft stays as it was.

### Usage figures

| Figure | What it means |
|---|---|
| `35% 5h` | How much of your 5-hour limit you've used |
| `9% 7d` | How much of your 7-day limit you've used |
| `↻ 2h 14m` | A limit is full; this is the time until it resets |
| `–` | Claude Code hasn't reported that limit yet |
| `◷ 58m` | Minutes the prompt cache stays warm, or `cold` once it has expired |

A figure is in your theme's text colour below 50%, its blue from 50% and Claude orange from 90%, so it stays readable in light and dark themes.

### Where it shows up

| App | Usage and cache timer | Master prompt |
|---|---|---|
| Desktop app | Footer, left of the model name | Animated ✦ button beside the message box |
| Terminal | Hint line under the prompt | Button on the same line |
| VS Code | Not shown; VS Code's sidebar already has usage | Small button above the message box |

### Spending more on a rewrite

Press Master prompt again while the box still holds its rewrite, unchanged, and it rewrites that text one level up. Once you edit the text or type a new draft, the next press starts back at your budget.

To start higher every time, change the **Master prompt budget** setting. Claude Code asks for it when you install the mod, and it's also in the config menu.

| Budget | Model and effort | Reply cap | Longest draft |
|---|---|---|---|
| `light` (default) | `sonnet`, low | 2,048 tokens | 4,000 characters |
| `standard` | `sonnet`, medium | 4,096 tokens | 8,000 characters |
| `deep` | `opus`, high | 8,192 tokens | 16,000 characters |

Higher levels cost more per press. A draft over the limit is turned away before any call, and a rewrite that runs into the reply cap is dropped so your draft stays.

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

## FAQ

<details>
<summary><b>Does Master prompt use my usage?</b></summary>

Each press makes one call, which counts toward your usage like any request. By default it's `sonnet` at low effort with the reply capped at 2,048 tokens. The figures and the cache timer read numbers Claude Code already has and never call a model.

</details>

<details>
<summary><b>What does a press send?</b></summary>

A short rewrite instruction and the draft in your prompt box, through Claude Code's own connection. It doesn't send your conversation history or any files.

</details>

<details>
<summary><b>The Desktop footer ends in "…".</b></summary>

The footer has room for about 22 characters. A reset countdown is longer than a percentage, so while a limit is full the footer can be cut short. It fits again once the limit resets.

</details>

<details>
<summary><b>Why does the button look different in VS Code?</b></summary>

VS Code draws mod buttons itself, in your theme's colours and without the animation, and labels the strip above the message box "From the master-prompt plugin".

</details>

<details>
<summary><b>I found a bug or have an idea.</b></summary>

Please [open an issue](../../issues/new). A screenshot and the app you were using help a lot.

</details>

## License

Master prompt is released under the [MIT License](LICENSE).
