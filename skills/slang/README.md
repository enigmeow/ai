# Slang

A Claude Code skill that changes how Claude talks to you. Pick a slang once and every
new session uses it, in every project, until you turn it off.

This README does the same thing. Each time you see a `/slang` command under a heading,
the page switches to that style. The facts stay exact; only the voice changes.

## Commands

`/slang gen alpha`

four commands. low cortisol. lock in:

| Command | What it does |
|---|---|
| `/slang <style>` | switches the style. instant +1000 aura |
| `/slang` | shows what's on now |
| `/slang help` | lists the built-in styles, goated if you forget |
| `/slang off` | back to normal |

only want it for a bit? just ask, like "use boomer slang for this session". nothing gets
saved. W.

## The same answer in every style

`/slang gen z`

ok so this section understood the assignment. it's one bug fix, told eight ways. receipts:

| Style | How it sounds |
|---|---|
| normal | I found the bug. The worker held its lock while it slept, so the other workers had to wait. I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass. |
| `gen-alpha` | found it. the worker was tweaking, it held its lock while it slept, so the other workers were cooked. moved the sleep outside the lock in `worker.rb:19`, all 12 tests pass. W. |
| `gen-z` | ok so the worker is lowkey the villain here. it held its lock while it slept, so the other workers just had to wait. moved the sleep outside the lock in `worker.rb:19`, all 12 tests pass, no cap. |
| `millennial` | Okay, so I did a thing! The worker was holding its lock while it slept, so the other workers had to wait. I can't even. 😂 I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass! |
| `gen-x` | So the worker held its lock while it slept, and the other workers got to stand around. Bogus. I moved the sleep outside the lock in `worker.rb:19`. All 12 tests pass. Not bad. |
| `boomer` | Here's the skinny, man: the worker held its lock while it slept, so the other workers had to wait. What a drag. I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass. Far out. |
| `caveman` | Me find bug. Worker hold lock while sleep, so other worker wait. Me move sleep outside lock in `worker.rb:19`. All 12 tests pass. Good. |
| `pirate` | Avast, found the scallywag! The worker held its lock while it slept, so the other workers had to wait. I moved the sleep outside the lock in `worker.rb:19`, and all 12 tests pass. Shipshape. |

nicknames work too: "gen y", "zoomer", "80s", "hippie", "stone age", "buccaneer". ngl the caveman one
lives in my head rent free.

## Make up your own

`/slang millennial`

Okay, so this part is everything. You can describe literally any style, and it works even
without a guide! All the styles!

```
/slang 1920s gangster
/slang film noir detective
/slang surfer who just discovered Kubernetes
```

Is the Kubernetes one a bit extra? Yes. Sorry not sorry. 😂

## What stays normal

`/slang gen x`

Claude doesn't slang everything. That would be bogus.

- **Anything that isn't Claude talking to you.** Code, comments, commits, pull requests,
  docs, messages to other people. Normal English. (This README got a hall pass.)
- **Exact stuff.** Commands, paths, errors, numbers, quotes. Nobody wants a rad file path.
- **Serious moments.** Warnings, destructive actions, approvals, security problems, data
  loss, or when you're frustrated. Claude is told to drop the act.
- **Manners.** The guides steer clear of slurs, sexual and drug slang, and insults aimed at you.

Are these ironclad guarantees? As if. They're instructions to Claude. It usually listens.
Whatever.

## Install

`/slang boomer`

Hang loose, friend, this one's easy. You need two things: Claude Code and Python 3. Got
those? Right on. From a clone of this repo, lay this on your terminal:

```
mkdir -p ~/.claude/skills
ln -s "$PWD/skills/slang" ~/.claude/skills/slang
```

Then type `/slang help` in Claude Code. If you see the list, that's all she wrote. Groovy.

## How it works

`/slang caveman`

Skill alone only change session that run it. Next session forget. Bad.

So `scripts/slang.py` make cave painting in `~/.claude/CLAUDE.md`. Claude Code read that
file at start of every session. Now Claude remember. Good.

Script only paint between two marks:

```
<!-- slang:start -->
...
<!-- slang:end -->
```

Rest of file is yours. Script not touch. Built-in style also load guide from
[`reference/`](reference/). Guide have words, meanings, voice, and what to avoid.

Know before hunt:

- Session already open? Maybe not see change made somewhere else. Restart it.
- Claude phone app and web app not read that file. Slang not follow you there.
- Want move or delete this folder? Run `/slang off` first. If not, saved part point to
  guide that is gone.

## Updating a style

`/slang 1920s gangster`

Now listen here, see? Slang goes stale faster than yesterday's bread. Gen Alpha and Gen Z
were last cased in December 2026, and they'll go bad first. To straighten one out, edit
its file in `reference/`. New sessions get wise to it on their own.

Wanna bring a new built-in style into the outfit? Here's the job:

1. Create `reference/<name>.md`.
2. Add it to `STYLES` and `ABOUT` in `scripts/slang.py`.
3. The tests expect seven guides, so raise that count in `tests/test_slang.py`.
4. Run the tests from the top of the repo, and make sure nobody squeals:

```
python3 skills/slang/tests/test_slang.py
```

That's the whole racket. Now scram.

---

`/slang off`

Thanks for reading.
