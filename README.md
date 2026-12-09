# prompt-gauges

See your Claude Code usage limits and prompt-cache timer next to the prompt, and rewrite a rough draft into a clearer prompt with one button.

![version](https://img.shields.io/badge/version-0.2.0-d97757) ![license](https://img.shields.io/badge/license-MIT-257ddf) ![Claude Code mod](https://img.shields.io/badge/Claude%20Code-mod-4a4a4a)

prompt-gauges is a mod for Claude Code. It shows how much of your 5-hour and 7-day limits you've used and whether the prompt cache is still warm, right beside the prompt box. Its Master prompt button rewrites the draft in the box and leaves the result there unsent, so you read it before anything goes out.

## Features

- Usage figures for the 5-hour and 7-day windows. A figure is white at 0%, blue at 50% and orange from 90%. At 100% it turns into a countdown to the reset, like `↻ 2h 14m`, and a dash means Claude Code hasn't reported that limit yet.
- A prompt-cache timer: `◷ 58m` while the cache is warm, `cold` once it has expired.
- Master prompt, which rewrites your draft so the goal, the constraints and what "done" means are spelled out, keeping all your details. It never sends anything.
- The figures come from Claude Code's own numbers and never call a model. A Master prompt press makes exactly one call.

## Where it shows up

| App | Usage and cache timer | Master prompt |
| --- | --- | --- |
| Desktop app | Footer, left of the model name: `35% 5h  9% 7d  ◷ 58m` | Animated ✦ button beside the message box |
| Terminal | Hint line under the prompt | Button on the same line |
| VS Code | Not shown, since VS Code's sidebar already has usage | Small button above the message box |

## Install

In a Claude Code terminal session, type:

```text
/plugin install prompt-gauges --marketplace chirpthecool/prompt-gauges
```

Answer `y` to add the marketplace, then pick a scope. The user scope installs it for every session.

From a shell:

```sh
claude plugin install prompt-gauges --marketplace chirpthecool/prompt-gauges
```

The Desktop app doesn't run `/plugin`. There, click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `chirpthecool/prompt-gauges`, then **Add plugin**.

VS Code loads mods when a session starts, so open a new Claude Code session there after you install or update.

## Using Master prompt

1. Type a rough draft in the prompt box, such as `fix the login bug where users get logged out after refreshing`.
2. Press Master prompt (✦ in the Desktop app).
3. Read the rewrite that replaces your draft, change what you like, and send it.

Each press makes one call to `sonnet` at low effort. It sends a short instruction and your draft, with no conversation history and no files, and caps the reply at 2,048 tokens. Pressing again while a rewrite runs does nothing. If you type in the box during a rewrite, your text stays and the rewrite is dropped, so press again to rewrite the new draft. If the call fails, a message says why and your draft stays as it was.

To rewrite with your session's model instead, change `REWRITE_MODEL` in `hooks/register.tsx`.

## Known limits

- The Desktop footer fits about 22 characters. A reset countdown is longer than a percentage, so while a limit is full the footer can be cut off with "…".
- The figure colours suit dark themes. On a light theme, low percentages are close to white and hard to read.
- In VS Code the button is VS Code's own, in your theme's colours and without the animation, and VS Code labels the strip above the box "From the prompt-gauges plugin".
- The Desktop button's position is set in character cells, so a different app zoom or text size can shift it by a pixel or two.

## Contributing

Issues and pull requests are welcome. Before opening a pull request, run the validator and the tests in the repository folder:

```sh
claude plugin validate .
claude plugin test .
```

To try a change, start Claude Code with the folder as a plugin directory:

```sh
claude --plugin-dir .
```

[CHANGELOG.md](CHANGELOG.md) lists what changed in each version.

## License

[MIT](LICENSE) © Chirp
