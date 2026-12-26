# Luna's cat society: design

Status: approved and built, 2026-12-26. Extends the mod in `skills/luna`.

## Why

With several Claude Code sessions open, it is easy to miss that one is stuck waiting for you. Each session's cat should come and get you, and the cats should have a funny life of their own along the way.

## Goals

- A session blocked on the person sends its cat to the session they are using.
- Cats are told apart at a glance and stay the same from day to day.
- Cats visit, play, steal and hold grudges, with each event rare enough to stay funny.

## Non-goals

- Drawing cats on phones, or across different computers.
- Jumping to the other session on a click (no way found in the mod API).
- Answering another session's question from here.

## It has failed if

- Play hides or delays a cat with real news.
- Conversation text, commands or questions pass from one session to another.
- The cats get in the way of typing or reading.

## Decided with the owner

- Full society, over messenger cats only or Luna relaying the news herself.
- Asking or awaiting input matters; merely idle or finished matters much less.

## Approaches considered

| Approach | Trade-off |
|---|---|
| Messenger cats | Every visit means something; less funny |
| **Full society (chosen)** | Funniest; most to build; play must never drown out news |
| Luna passes it on | Simplest; loses the visiting cat |

Everything below is the builder's proposal.

## The cats

- One cat per project folder, chosen from the folder's name: coat, name and temperament (bold, shy, thief, grump, sleepy). Luna, the orange one, belongs to `ai`.
- Two sessions in one project are littermates: same coat, different names.
- Treats and pets are kept per cat. Luna keeps hers where the store allows it.

## News visits

| The session is | Its cat |
|---|---|
| Showing a permission prompt or question | After 30 s: sits. After 1 more min: taps. After 3 min: yowls and knocks over a cup |
| Ending a reply with a question | After 2 min: sits. After 5 more min: taps. Never yowls |
| Finished | Walks through once, says so, leaves |

- She goes to the session most recently typed in, and never visits if that is her own.
- She names the project and the kind of need ("website needs a yes"), nothing else.
- She leaves within a few seconds of the need ending. A click shoos her for that need.
- At most three visitors show at once; blocked cats come first, then the longest waiting.
- One meow at the yowl stage, if sound is on. No repeats.

## Social visits

- Only when the host session is quiet, no cat has news, and both cats are awake and home.
- About one per hour for each host, never two in a row from the same cat.
- Events: nose sniff, shared nap, chase, fish theft, stolen spot, hiss.
- Each pair has a friendship score that events move. Friends nap together; rivals hiss and steal. Feeding a visitor improves it. It drifts back toward neutral over days.
- Theft costs one treat from the victim's count, never below zero, and may be repaid with a gift.
- News interrupts any social event at once.

## Away from home

- The visitor is really gone: her own spot shows "gone visiting, back soon".
- `/pet`, `/feed` or `/luna show` at home calls her back from a social visit.

## Controls

- `/luna visits on|news|off`: everything, news only, or none. Default on.
- `/luna friends`: who is around, and how they get on.
- `/luna help` covers all of it.

## How it works

- Sessions share the mod's own store on this computer. Each session writes one small record under its own key: cat, project name, state, since when, last typed, heartbeat. Hosts read the others.
- Records hold no conversation text. The question check runs in the asking session and stores only "asking".
- A record with no heartbeat for 30 s is ignored, so a closed session's cat goes home.
- The host decides who appears, so two sessions never both show one cat.
- No AI calls for any of this.

## Build order

1. Spike: two real sessions see each other's records, and a permission prompt is noticed promptly. Stop and rethink if either fails.
2. Separate cats.
3. News visits.
4. Social visits, friendships and theft.

## Changed while building

- Coats now come from genes, not from the folder's name, and a second session in a project gets an unrelated cat: see `2026-12-26-luna-kittens-design.md`.
- When two sessions want the same cat, the one open longer keeps it. At first the lower session id won, so a newcomer could take the cat. A reload keeps its place; a session resumed after it was closed counts as new.
- Cats float over the conversation only in a patch about 40 columns by 8 rows, set by Claude Code. Three visitors fit; long lines wrap. Since `2026-12-26-luna-window-design.md` they use the rest of the window too, behind the text.
- A sleeping cat may still visit, or idle sessions would never send one. Play needs the host quiet for 1 to 20 minutes.
- With only one other session, the same cat may visit twice running.
- A stolen fish goes to the thief. Repaying it with a gift is not built.

## Testing

Mocked clock and store, with several cats' records: escalation times, priority, shooing, stale records, no conversation text in any record, news interrupting play. Then a live check with three sessions.
