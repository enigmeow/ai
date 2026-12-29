# Slang

A Claude Code skill that changes how Claude talks to you. Pick a slang once and every
new session uses it, in every project, until you turn it off.

```
/slang gen z
```

> say less, gen z mode is on. it's saved, so every new session is in its gen z era too, until you hit `/slang off`.

## Commands

| Command | What it does |
|---|---|
| `/slang <style>` | Switch to a style |
| `/slang` | Show what's on now |
| `/slang help` | List the built-in styles |
| `/slang off` | Back to normal |

For a one-off, just ask: "use boomer slang for this session". Nothing is saved.

## The same answer in every style

**Normal:** I found the bug. The worker held its lock while it slept, so the other
workers had to wait. I moved the sleep outside the lock in `worker.rb:19`, and all 12
tests pass.

| Style | How it sounds |
|---|---|
| `gen-alpha` | found it. the worker was tweaking, it held its lock while it slept, so the other workers were cooked. moved the sleep outside the lock in `worker.rb:19`, all 12 tests pass. W. |
| `gen-z` | ok so the worker is lowkey the villain here. it held its lock while it slept, so the other workers just had to wait. moved the sleep outside the lock in `worker.rb:19`, all 12 tests pass, no cap. |
| `millennial` | Okay, so I did a thing! The worker was holding its lock while it slept, so the other workers had to wait. I can't even. 😂 I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass! |
| `gen-x` | So the worker held its lock while it slept, and the other workers got to stand around. Bogus. I moved the sleep outside the lock in `worker.rb:19`. All 12 tests pass. Not bad. |
| `boomer` | Here's the skinny, man: the worker held its lock while it slept, so the other workers had to wait. What a drag. I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass. Far out. |
| `caveman` | Me find bug. Worker hold lock while sleep, so other worker wait. Me move sleep outside lock in `worker.rb:19`. All 12 tests pass. Good. |

Common names work too: "gen y", "zoomer", "80s", "hippie", "stone age".

## Make up your own

Any style you can describe works, even without a guide:

```
/slang 1920s gangster
/slang pirate
/slang surfer who just discovered Kubernetes
```

## What stays normal

- **Anything that isn't Claude talking to you.** Code, comments, commits, pull requests,
  docs, and messages to other people are written in normal English.
- **Exact things.** Commands, paths, errors, numbers and quotes are never slanged.
- **Serious moments.** Claude is told to go plain for warnings, destructive actions,
  approvals, security problems and data loss, or when you're frustrated.
- **Manners.** The guides steer clear of slurs, sexual and drug slang, and insults aimed at you.

These are instructions to Claude, not hard guarantees.

## Install

You need Claude Code and Python 3. From a clone of this repo:

```
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/slang" ~/.claude/skills/slang
```

## How it works

A skill on its own only affects the session that runs it. To make the choice last,
`scripts/slang.py` saves it in `~/.claude/CLAUDE.md`, which Claude Code reads at the
start of every session. It writes only between two markers:

```
<!-- slang:start -->
...
<!-- slang:end -->
```

The rest of that file is yours and is left alone. Built-in styles also load a guide from
[`reference/`](reference/), with vocabulary, meanings, how the voice sounds, and what to avoid.

- Sessions that are already open may need a restart to notice a change made elsewhere.
- The Claude phone and web apps don't read that file, so slang doesn't follow you there.
- If you move or delete this folder, run `/slang off` first, or the saved section will
  point to a guide that is gone.

## Updating a style

Edit its file in `reference/`; new sessions pick it up. Gen Alpha and Gen Z were last
checked in December 2026 and will date fastest.

To add a built-in style, create `reference/<name>.md`, then add it to `STYLES` and `ABOUT`
in `scripts/slang.py`. The tests expect six guides, so raise that count too, then run:

```
python3 skills/slang/tests/test_slang.py
```
