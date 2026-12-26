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
| `/luna`, `/luna help` | A short list of commands. `/luna help habits`, `visitors`, `kittens`, `rescue` or `talk` says more |
| `/luna walk`, `/luna climb` | Stroll across the window, or climb up beside the conversation |
| `/luna status` | Treats, pets, hunger, and settings |
| `/luna family` | Parents, kittens and coats |
| `/luna name Old New` | Rename a cat or kitten |
| `/luna rescue` | Every cat who is in no open session |
| `/luna adopt Name` | Bring one home to this project |
| `/luna friends` | Who else is around, and how they get on |
| `/luna visits on\|news\|off` | All visits, only useful ones, or none |
| `/luna hide`, `/luna show` | Send her away, bring her back |
| `/luna art pixel\|text` | Pixel cats, or cats made of text |
| `/luna roam on\|off`, `sound on\|off`, `talk on\|off` | Turn wandering, sounds, or remarks on or off |

## Talking to her

Call her in a short message and she answers at once. Claude never sees it, so it is free and works while Claude is busy.

| Say | She |
|---|---|
| "come here Luna", "here kitty" | trots over |
| "Luna, come play!" | pounces and runs about |
| "good girl Luna", "I love you Luna" | purrs |
| "are you hungry Luna?" | eats a fish |
| "go to sleep", "go explore", "go play on the screen", "get down", with her name | does it |

Temperament counts: a grump may just say "No." Each cat answers to its own name, and all of them to "kitty". Every word has to be one that people say to cats, so "Luna, fix the tests" goes to Claude, and so does anything in doubt. Claude Code prints one line when a mod keeps a message, "Prompt dropped by a hook:", and her answer follows it.

You can also ask Claude about her ("What is the name of my cat?"). When a message mentions a cat, Claude is told her name, sex, coat, temperament, treats and pets.

## Visitors

A new session starts with nobody home. After a few seconds the project's cat walks in from the far side of the window, or, in a new project, a mother brings a kitten. With no room to walk, it is simply there.

Each project gets its own cat, with a coat, name and temperament that stay the same. If you open a second session in the same project, the first keeps its cat and the second gets another. To choose, name a session after a cat: `/rename Luna` brings Luna over if she lives in this project, and the session she was in gets another cat. Cats from your other sessions on the same computer visit the session you typed in last:

- **Needs a yes, or has a question:** arrives after 30 seconds, taps after 90, yowls after 3 minutes. She leaves once it is answered; a click shoos her.
- **Ended its reply with a question:** arrives after 2 minutes, taps after 7, never yowls.
- **Finished:** walks through once.
- **For fun:** about once an hour, when it is quiet, one drops by to sniff, nap, chase, hiss or steal a fish. Pairs of cats become friends or rivals over time.

A visitor names the session that sent it if you have named it, and otherwise its project.

Sessions share small records in the mod's own store: project name, session name if you typed one, cat, kind of need and times. Nothing that was said is in them, nor a session title that Claude made up. Sessions meet only when they load Luna from the same place.

## Kittens

```
 /\_/\  ,_,
( o.o )(o.o)
 > ^ < (" ")
```

Every cat has a full set of coat genes: tabby, tortoiseshell, points, silver, dilution, white and long hair, as far as a drawing this small can show them. They are passed on as in real cats, so a tortoiseshell is nearly always female.

- **A new project gets a kitten.** A female and a male from your other projects have one, and its mother carries it over, introduces it and leaves. With no such pair, or only close relatives, a stranger moves in: a male if all your cats are female, and the other way round. A project's cat is never replaced.
- **Litters.** Good friends may also have one to three kittens the day after a nap together. Those stay with their mother until a project needs one. At most six wait at a time.
- **Growing up.** A kitten is drawn small for its first week.
- **The rare one.** A male calico turns up in fewer than one birth in 2,000, and is announced.

[How the genetics work](genetics.md) explains the genes, the odds, and what Luna can pass on. None of it makes a model call.

## Cat rescue

Cats are never deleted, even when you never open their project again. `/luna rescue` lists every cat who is in no open session: those at the rescue, strays not seen for 30 days, kittens waiting for a project, and cats asleep at home.

`/luna adopt Tofu` brings Tofu home to this project, with the same coat, family, friends and treats. The cat who lived here goes to the rescue and can be adopted back. The adopted cat's old project gets another cat when you next open it. Luna stays in her own project, and cats in open sessions cannot be adopted.

## Pixel cats

In a terminal with full color the cats are pixel art, so you can see their stripes, patches, bibs, points and eyes. By the prompt you see a face; out walking or visiting, the whole cat. Everywhere else, including the desktop app, they are made of text as above. `/luna art text` turns the pixels off for good, and `/luna art pixel` turns them on.

Each character cell holds two pixels, so they are chunky. Real pictures would need kitty, Ghostty or iTerm2.

## Good to know

- In the fullscreen terminal the cats use the whole window. By the prompt, in a patch of about 40 columns by 8 rows, they are drawn over the conversation and you can click them. Further away they pass behind your text, never over it, and cannot be clicked. In the desktop app they stay in the patch.
- She shows only in the fullscreen terminal layout and the desktop app's Code tab. Sounds play on macOS.
- **Talk uses AI and is on by default.** At most once every 10 minutes, part of the last message and Claude's reply is sent to Claude Haiku through the session's own connection, which adds a little usage. `/luna talk off` stops it. Nothing else makes a model call; a message to Claude that mentions a cat carries a few extra lines.

## Working on it

Pixel art is in `hooks/pixels.ts`, text art and lines in `hooks/cat.ts`, behavior in `hooks/register.tsx`, mouse handling in `hooks/luna-view.tsx`. For visitors: `hooks/genes.ts` holds the genetics, `hooks/coat.ts` turns them into colors, `hooks/cattery.ts` decides who lives where and who is born, `hooks/visits.ts` who visits and why, `hooks/social.ts` friendships, `hooks/talk.ts` what she understands, and `hooks/society.ts` runs it.

```bash
claude plugin validate .
claude plugin test .
claude --plugin-dir .   # try her in a session
```
