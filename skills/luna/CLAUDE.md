# Working on Luna

A Claude Code mod. `README.md` says what she does; `genetics.md` explains the coat rules, so update it when they change; the design is in `docs/superpowers/specs/2026-12-26-luna-cat-society-design.md` and `2026-12-26-luna-kittens-design.md` beside it. Load the `plugin-authoring` skill before editing: it says where the API types are for the running build.

## Where things are

| File | What |
|---|---|
| `hooks/register.tsx` | Hooks, commands, her own moods and walks, all drawing |
| `hooks/society.ts` | Session records, visitors arriving and leaving, play |
| `hooks/visits.ts` | Pure: who visits, when, and what they say |
| `hooks/social.ts` | Pure: play events and friendships |
| `hooks/genes.ts` | Pure: genes, coats, coat names, breeding, kinship. A port of a C# engine: keep the order of random draws |
| `hooks/coat.ts` | Pure: terminal colors for a coat |
| `hooks/cattery.ts` | Pure: every cat there is, who gets which home, litters, names |
| `hooks/talk.ts` | Pure: which messages are for the cat, and her answers |
| `hooks/cat.ts` | Art, colors, lines, walking routes |
| `hooks/luna-view.tsx` | Draws one cat and hears the mouse |

## Check a change

```bash
claude plugin validate skills/luna
claude plugin test skills/luna     # about 11 s
```

Edit a copy elsewhere and copy it back once it passes: where this folder is linked into `~/.claude/skills`, sessions load straight from it.

## Learned the hard way

- **Floating room is about 40 columns by 8 rows**, whatever the window size (measured at 100, 150 and 220 columns on 2.1.358). Test at that size. Three cats of 13 columns just fit; long lines must wrap.
- **She draws only in the fullscreen layout** (`"tui": "fullscreen"`) or the desktop app's Code tab, and not while a prompt or question is open.
- **`$` goes only to top-level functions.** In an imported file they must be `function` declarations, not arrow constants. An `atom` must be a constant in the file that reads it.
- **Never hook `tool.call` or `tool.run` without naming a tool.** That turns off features such as live output for every tool. Asks are noticed through `classic.PermissionRequest` and settled by `tool.run` on Bash, `classic.PostToolUse`, or the end of the turn.
- **The store depends on where the mod was loaded from.** Sessions using `--plugin-dir` and sessions using `~/.claude/skills` do not meet.
- **The cattery is one shared record.** Change it only through `changeCattery`, which tries again when another session wrote first.
- **A message kept from Claude goes back in the prompt box**, with a line "Prompt dropped by a hook: <reason>". A `prompt.change` hook empties the box. Answering without `next` instead of `drop` gives a worse line.
- **`hear` must never take work.** It accepts a message only when every word is known cat talk; add words with care.
- **`home: null` means two things.** With `from`, the cat is at the rescue; without it, a kitten waiting for a project.
- **Founders have `born: 0`.** They count as grown whatever the clock says; the test clock starts near zero.
- **`Math.random` cannot be replaced in tests.** Play and births use `dice`, seeded from the session id and start time, so a test can choose a session with the outcome it needs.
- **`/clear` raises `session.end` but no `session.start`**, so the record keeps the id it started with.
- **Records must never hold what was said.** A test checks this; keep it.

## Live test

The tests do not cover real sessions. Open two in fullscreen, leave one at a permission prompt, then type in the other. Its cat should arrive in about 30 seconds and leave when the prompt is answered. Sit and leave have been seen live; tap, yowl and play only in tests.

For a delivery, open sessions in a project with a male, in `ai`, then in a third project: the mother should bring a kitten within a few seconds. Seen live on 2026-12-26. Litters after a nap, and kittens at their mother's side, have been seen only in tests.
