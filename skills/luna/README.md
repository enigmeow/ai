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
| `/luna friends` | Who else is around, and how they get on |
| `/luna visits on\|news\|off` | All visits, only useful ones, or none |
| `/luna hide`, `/luna show` | Send her away, bring her back |
| `/luna roam on\|off`, `sound on\|off`, `talk on\|off` | Turn wandering, sounds, or remarks on or off |

## Visitors

Each project gets its own cat, with a coat, name and temperament that stay the same. Cats from your other sessions on the same computer visit the session you typed in last:

- **Needs a yes, or has a question:** arrives after 30 seconds, taps after 90, yowls after 3 minutes. She leaves once it is answered; a click shoos her.
- **Ended its reply with a question:** arrives after 2 minutes, taps after 7, never yowls.
- **Finished:** walks through once.
- **For fun:** about once an hour, when it is quiet, one drops by to sniff, nap, chase, hiss or steal a fish. Pairs of cats become friends or rivals over time.

Sessions share small records in the mod's own store: project name, cat, kind of need and times. Nothing that was said is in them. Sessions meet only when they load Luna from the same place.

## Good to know

- Claude Code lets a mod float drawings only in a patch beside the prompt, about 40 columns by 8 rows, so walks and climbs stay within it.

- She shows only in the fullscreen terminal layout and the desktop app's Code tab. Sounds play on macOS.
- **Talk uses AI and is on by default.** At most once every 10 minutes, part of the last message and Claude's reply is sent to Claude Haiku through the session's own connection, which adds a little usage. `/luna talk off` stops it. Nothing else makes a model call.

## Working on it

Art and lines are in `hooks/cat.ts`, behavior in `hooks/register.tsx`, mouse handling in `hooks/luna-view.tsx`. For visitors: `hooks/cats.ts` decides who a cat is, `hooks/visits.ts` who visits and why, `hooks/social.ts` friendships, and `hooks/society.ts` runs it.

```bash
claude plugin validate .
claude plugin test .
claude --plugin-dir .   # try her in a session
```
