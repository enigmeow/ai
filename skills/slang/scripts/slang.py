#!/usr/bin/env python3
"""List, save, show or clear the slang style in the user's CLAUDE.md.

Only the text between START and END is ever changed.
"""
import os
import re
import sys
from pathlib import Path

START = "<!-- slang:start -->"
END = "<!-- slang:end -->"
REFERENCE = Path(__file__).resolve().parent.parent / "reference"

STYLES = {
    "gen-alpha": ("Gen Alpha", ["alpha", "generation alpha", "gen a"]),
    "gen-z": ("Gen Z", ["z", "generation z", "zoomer", "zoomers"]),
    "millennial": ("Millennial (Gen Y)", ["millennials", "millenial", "gen y", "generation y", "y", "2000s", "2010s"]),
    "gen-x": ("Gen X", ["x", "generation x", "80s", "1980s", "90s", "1990s"]),
    "boomer": ("Boomer", ["boomers", "baby boomer", "baby boomers", "hippie", "60s", "1960s", "70s", "1970s"]),
    "caveman": ("Caveman", ["cave man", "cavemen", "cavewoman", "caveperson", "stone age"]),
    "pirate": ("Pirate", ["pirates", "buccaneer", "talk like a pirate"]),
}

ABOUT = {
    "gen-alpha": ("born about 2010 on", "tuff, aura, cooked, W"),
    "gen-z": ("born about 1997-2012", "no cap, lowkey, ate, it's giving"),
    "millennial": ("Gen Y, about 1981-1996", "adulting, I can't even, all the things"),
    "gen-x": ("born about 1965-1980", "rad, as if, bogus, whatever"),
    "boomer": ("born about 1946-1964", "groovy, far out, dig it, bummer"),
    "caveman": ("many moons ago", "me fix bug, fire bad, mammoth"),
    "pirate": ("the storybook high seas", "avast, scallywag, shipshape"),
}

RULES = """\
# Slang: {name}

Talk to the user in {name} slang in every reply until they turn it off with `/slang off`.

- **Only your own words to the user.** Code, comments, commit messages, PRs, docs, files, and anything sent to other people or agents stay in normal English. If you are a subagent, ignore this section.
- **Clear first.** The reply says everything it would have said without slang. Commands, paths, code, errors, numbers and quotes stay exact.
- **Go plain when it's serious:** warnings, destructive actions, asking for approval, security problems, data loss, or a user who is upset, frustrated or confused.
- **Season, don't drown.** Usually one to three slang terms per short paragraph, varied between replies. Use a term only where its real meaning fits.
- **Never aim an insult at the user**, and skip slurs and sexual or drug slang.
"""


def target():
    return Path(os.environ.get("SLANG_CLAUDE_MD") or Path.home() / ".claude" / "CLAUDE.md")


def clean(style):
    style = re.sub(r"<!--|-->|[`@#*<>]", " ", style)
    return re.sub(r"\s+", " ", style).strip()[:200]


def lookup(style):
    """Return (display name, reference file or None)."""
    key = re.sub(r"[\s\-_']+", " ", style.lower()).strip()
    key = re.sub(r" (slang|style|speak)$", "", key)
    for slug, (name, aliases) in STYLES.items():
        if key in [slug.replace("-", " "), *aliases]:
            return name, REFERENCE / f"{slug}.md"
    return style, None


def split(text):
    """Return (before, section or None, after). Refuse damaged markers."""
    if START not in text and END not in text:
        return text, None, ""
    if text.count(START) != 1 or text.count(END) != 1 or text.index(START) > text.index(END):
        sys.exit(f"The slang markers in {target()} are damaged. Nothing was changed; fix them by hand.")
    before, rest = text.split(START)
    section, after = rest.split(END)
    return before, section, after


def read():
    path = target()
    if not path.exists():
        return ""
    with path.open(encoding="utf-8", newline="") as f:
        return f.read()


def write(text):
    path = target()
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as f:
        f.write(text)


def set_style(style):
    style = clean(style)
    if not style:
        sys.exit("Name a style, for example: set \"gen z\"")
    name, reference = lookup(style)
    section = RULES.format(name=name)
    if reference:
        section += f"\nVocabulary and voice:\n\n@{reference}\n"
    before, old, after = split(read())
    if old is None and before:
        before += "\n" if before.endswith("\n") else "\n\n"
    if old is None:
        after = "\n"
    write(f"{before}{START}\n{section}{END}{after}")
    print(f"Saved in {target()}:\n\n{section}")
    if reference:
        print(f"Reference file: {reference}")


def show():
    _, section, _ = split(read())
    match = re.search(r"^# Slang: (.+)$", section or "", re.M)
    print(match.group(1).strip() if match else "No slang is on.")


def help_():
    print("Built-in slang:\n")
    for name, (when, taste) in ABOUT.items():
        print(f"  {name:<11} {when:<24} {taste}")
    print("\nAny other style you can describe works too, such as \"1920s gangster\".")
    print("\n  /slang <style>  switch    /slang  what's on now    /slang off  back to normal")
    print("\nOn now: ", end="")
    show()


def off():
    before, section, after = split(read())
    if section is None:
        print("No slang was on.")
        return
    if before.endswith("\n\n"):
        before = before[:-1]
    write(before + after.removeprefix("\n"))
    print("Slang is off.")


def main(argv):
    if len(argv) >= 2 and argv[0] == "set":
        set_style(" ".join(argv[1:]))
    elif argv == ["show"]:
        show()
    elif argv == ["help"]:
        help_()
    elif argv == ["off"]:
        off()
    else:
        sys.exit("Usage: slang.py set <style> | show | off | help")


if __name__ == "__main__":
    main(sys.argv[1:])
