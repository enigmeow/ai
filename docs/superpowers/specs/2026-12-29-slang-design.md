# Slang skill: design

Approved in conversation on 2026-12-29. The owner wants to pick a slang and have all future communication use it, with the modern generations properly supported.

- **Commands.** `/slang <style>` switches, `/slang` shows the current style, `/slang off` goes back to normal, `/slang help` lists the built-in styles.
- **Styles.** Gen Alpha, Gen Z, Millennial (Gen Y), Gen X and Boomer each get a researched reference file: vocabulary with meanings, how the voice sounds, dated or misused terms, and terms to avoid. Caveman and Pirate, added the same day, have one too. Any other style the owner can describe ("1920s gangster") works without a file.
- **It lasts.** A skill alone only affects the session that runs it. The choice is saved in a marked section of `~/.claude/CLAUDE.md`, which every new session reads. The skill creates that file if needed and never touches anything outside its own markers.
- **Only what Claude says to the owner.** Code, comments, commits, PRs, docs, and messages to other people stay normal.
- **Clarity wins.** Commands, paths, errors, numbers and warnings stay exact. Slang drops away for anything serious or destructive.
- **Where it lives.** `skills/slang/`, linked into `~/.claude/skills` the way Luna is.

## Approaches

| Approach | Trade-off |
|---|---|
| **Skill plus a saved section (picked)** | One command, any style, every project. May fade in very long sessions. |
| Output style | Built in, but needs a file per slang, so nothing made up on the spot. |
| Mod with a hook | Reminds Claude on every message. More code; worth it only if fading becomes a problem. |

## Not included

The Claude phone and web apps, which don't read `~/.claude/CLAUDE.md`.
