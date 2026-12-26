# Luna

A Claude Code mod: a playful little cat who sits to the right of your prompt.

```
  /\_/\
 ( o.o )
  > ^ < ~
```

She plays with yarn while Claude works, pounces when a commit or test run succeeds, puffs up when a command fails, naps when things are quiet, and wanders the screen on her own. Point at her and she watches; click to pet her.

## Commands

| Command | What it does |
|---|---|
| `/pet` | Pet her |
| `/feed` | Give her a fish |
| `/luna help` | Everything she does |
| `/luna walk`, `/luna climb` | Stroll along the prompt, or explore up over the conversation |
| `/luna status` | Treats, pets, hunger, and settings |
| `/luna hide`, `/luna show` | Send her away, bring her back |
| `/luna roam on\|off`, `sound on\|off`, `talk on\|off` | Turn wandering, sounds, or remarks on or off |

## Good to know

- She shows only in the fullscreen terminal layout and the desktop app's Code tab. Sounds play on macOS.
- **Talk uses AI and is on by default.** At most once every 10 minutes, part of the last message and Claude's reply is sent to Claude Haiku through the session's own connection, which adds a little usage. `/luna talk off` stops it. Nothing else makes a model call.

## Working on it

Her art and lines are in `hooks/cat.ts`, her behavior in `hooks/register.tsx`, and her mouse handling in `hooks/luna-view.tsx`.

```bash
claude plugin validate .
claude plugin test .
claude --plugin-dir .   # try her in a session
```
