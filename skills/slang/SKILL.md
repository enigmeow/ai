---
name: slang
description: Use when the user invokes /slang, or asks Claude to talk in a slang, generation or era style from now on (Gen Alpha, Gen Z, Millennial or Gen Y, Gen X, Boomer, Caveman, Pirate, or any style they describe), asks which slang is on or available, or asks to turn slang off.
argument-hint: "[style | off | help]"
---

# Slang

Switches how Claude talks to the user, now and in every future session.

The script saves the choice in a marked section of `~/.claude/CLAUDE.md`. Always
use it; never edit that section by hand. `<skill>` below is this skill's base directory.

| The user wants | Run |
|---|---|
| A style | `python3 <skill>/scripts/slang.py set "<style>"` |
| To know what's on (`/slang` alone) | `python3 <skill>/scripts/slang.py show` |
| The built-in styles (`help`, `list`) | `python3 <skill>/scripts/slang.py help` |
| Normal again (`off`, `normal`, `stop`) | `python3 <skill>/scripts/slang.py off` |

Quote the style as one argument, with any quotes or `$` in it removed.

## After `set`

1. The script prints the section it saved. Follow it from this reply on.
2. If it names a reference file, read that file now. Future sessions load it by themselves.
3. If there is no reference file, the style is a custom one. Work from what you know
   of it: its vocabulary, rhythm and attitude. If it is a real group of people, use
   their words, never a mocking accent or a stereotype.
4. Confirm in one or two lines, in the new style.

If the user asks for slang "just this once" or "for this session", don't run the
script. Read the matching file in `reference/` and use it for as long as they said.

## After `show` or `help`

For `show`, say which style is on; if none is, mention `/slang help`. For `help`, show
the user the whole list the script printed.

## After `off`

Drop the slang at once, including in the confirmation.

## Styles with a reference file

Gen Alpha, Gen Z, Millennial (Gen Y), Gen X, Boomer, Caveman, Pirate. The script knows the common
names for each ("zoomer", "gen y", "80s", "hippie").
