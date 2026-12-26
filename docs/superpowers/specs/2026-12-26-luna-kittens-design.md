# Luna's kittens: design

Extends `2026-12-26-luna-cat-society-design.md`. Approved in conversation on 2026-12-26.

## Intent

Real genetics and real kittens for the cats of each project. It should feel like a family growing as projects do, not a breeding game.

## Rules

- **Genes.** Each cat has a full genotype for ten loci plus sex chromosomes, kept for good. The rules are a port of a C# engine by the same owner. Given the same seed, both give the same cats.
- **Luna** is a female red tabby. She keeps green eyes, where the model would say gold.
- **A new project** gets, in order: the eldest kitten waiting, one born for the occasion, or a stranger. For the occasion, the friendliest grown female and male who are neither rivals nor closer kin than cousins have one kitten. A mother rests three days between litters.
- **Delivery.** The mother walks in carrying the kitten, sets it down, introduces it, and leaves after 16 seconds. News from other sessions waits until she has gone. With no room, or visits off, the kitten is simply there.
- **Coming home.** Every session starts empty, at the owner's request. A cat who already lives in the project, or a stranger, walks in by itself after a few seconds, even with visits off. With no room it is there after six seconds. A reload of a running session skips this, as the cat never left.
- **Litters.** A nap between good friends leads to one half the time: one to three kittens, 20 hours later, fewer if the parents are related. At most six wait for homes.
- **Growing up.** Small for seven days.
- **Homes.** A cat with a home is never replaced. A second session in a project gets a stranger, not a kitten.

## Approaches

- **Kittens wait until grown, then move in** was the first plan. The owner preferred a mother bringing one over, which shows the family at once.
- **Calling the C# engine** would need .NET on every machine, so the rules were ported.

## Checks

The port was compared with the C# engine over four seeds and twelve generations: 3,825 lines of genes, coat names and kinship, all equal (kinship to within rounding). The engine's own tests are mirrored in `tests/genes.test.ts`.

## Cat rescue

Approved in conversation on 2026-12-26, after the owner asked for a way to see and adopt cats who are in no active session.

- `/luna rescue` lists every such cat: at the rescue, strays not seen for 30 days, kittens waiting, and asleep at home. "Seen" is recorded from this version on.
- `/luna adopt Name` moves that cat into this project. The cat who lived here goes to the rescue; nobody is deleted.
- Luna stays in her own project. Cats in open sessions cannot be adopted.
- New projects still get kittens or strangers. Cats at the rescue wait to be chosen.
