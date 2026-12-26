# Working on Luna

A Claude Code mod. `README.md` says what she does; `genetics.md` explains the coat rules, so update it when they change; the designs are in `docs/superpowers/specs/2026-12-26-luna-*-design.md`: `cat-society`, `kittens` (with the rescue), `talking` and `pixels`. Load the `plugin-authoring` skill before editing: it says where the API types are for the running build.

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
| `hooks/pixels.ts` | Pure: pixel art. Each letter of a sprite is a part of the cat; the palette gives it a color |
| `hooks/cat.ts` | Text art, its colors, lines, walking routes |
| `hooks/luna-view.tsx` | Draws one cat and hears the mouse |

## Check a change

```bash
claude plugin validate skills/luna
claude plugin test skills/luna     # about 8 s
```

Edit a copy elsewhere and copy it back once it passes: where this folder is linked into `~/.claude/skills`, sessions load straight from it.

## Learned the hard way

- **Floating room is about 40 columns by 8 rows**, whatever the window size (measured at 100, 150 and 220 columns on 2.1.358). Test at that size. Three cats of 13 columns just fit; long lines must wrap.
- **Two layers, one set of coordinates.** `right` and `up` count from the corner by the prompt. Within `span` and `height` a cat is drawn by `BesidePrompt`, over the text and clickable; beyond them by `Underlay`, which covers the window behind the text (terminal fullscreen only, no clicks, hidden while Claude asks something). `isFar` decides, so a cat is never in both. Behind double-spaced prose only slices of her show.
- **`FOOT` is measured, not given.** The mod API does not say how tall the prompt is. With several lines typed, a far cat is partly hidden behind the prompt, and steps up as she nears it.
- **She draws only in the fullscreen layout** (`"tui": "fullscreen"`) or the desktop app's Code tab, and not while a prompt or question is open.
- **`$` goes only to top-level functions.** In an imported file they must be `function` declarations, not arrow constants. An `atom` must be a constant in the file that reads it.
- **Never hook `tool.call` or `tool.run` without naming a tool.** That turns off features such as live output for every tool. Asks are noticed through `classic.PermissionRequest` and settled by `tool.run` on Bash, `classic.PostToolUse`, or the end of the turn.
- **The store depends on where the mod was loaded from.** Sessions using `--plugin-dir` and sessions using `~/.claude/skills` do not meet.
- **The cattery is one shared record.** Change it only through `changeCattery`, which tries again when another session wrote first.
- **A message kept from Claude goes back in the prompt box**, with a line "Prompt dropped by a hook: <reason>". A `prompt.change` hook empties the box. Answering without `next` instead of `drop` gives a worse line.
- **`hear` must never take work.** It accepts a message only when every word is known cat talk; add words with care.
- **Whole pixel cats are five rows tall.** With a three-row bubble that is all of the eight rows there are, so a line that wraps covers the ears.
- **Pixels are chosen by `COLORTERM`**, which tests leave unset, so tests draw text unless the store says `art: 'pixel'`.
- **A test may take five seconds**, and simulated hours are slow while something is mounted.
- **A session named after a cat has it (`isNamed`), then the session open longest (`joined`).** Session ids are random and only settle ties.
- **Session names.** `classic.UserPromptSubmit` and `classic.SessionStart` carry `session_title` only once a name was given; titles that Claude Code makes up by itself never came (tried live on 2026-12-26). A bare `/rename` makes Claude choose from the conversation, so only names typed as `/rename Name` or `--name` are put in the shared records.
- **Every session starts empty** (`isArriving`), so a test must let some seconds pass before it looks for her. Only a reload, known by a session record that is still fresh, skips the walk in.
- **`home: null` means two things.** With `from`, the cat is at the rescue; without it, a kitten waiting for a project.
- **Founders have `born: 0`.** They count as grown whatever the clock says; the test clock starts near zero.
- **`Math.random` cannot be replaced in tests.** Play and births use `dice`, seeded from the session id and start time, so a test can choose a session with the outcome it needs.
- **`/clear` raises `session.end` but no `session.start`**, so the record keeps the id it started with.
- **Records must never hold what was said.** A test checks this; keep it.

## Live test

The tests do not cover real sessions. Open two in fullscreen, leave one at a permission prompt, then type in the other. Its cat should arrive in about 30 seconds and leave when the prompt is answered. Sit and leave have been seen live; tap, yowl and play only in tests.

For a delivery, open sessions in a project with a male, in `ai`, then in a third project: the mother should bring a kitten within a few seconds. Seen live on 2026-12-26. Litters after a nap, and kittens at their mother's side, have been seen only in tests.

The whole window, seen live on 2026-12-26 at 120 by 32: coming home, a walk and a climb. Far visitors, and a mother with a kitten far out, only in tests or not at all.

Pixels, seen live on 2026-12-26: faces at home, a walk, a climb, a visitor sitting with its bubble, purring and eating. Seen only on a drawn sheet or in tests: pixel kittens, naps, taps, yowls and hisses. Which of two sessions keeps the cat has been checked only in tests.
