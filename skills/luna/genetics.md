# How the cats' genetics work

Every cat in Luna's society carries a full set of coat genes. What you see beside your prompt is worked out from them, and kittens inherit them from both parents. This guide explains the biology, the rules the mod uses, the odds, and where it simplifies.

You do not need to know any genetics to start. If you do, skip to [the genes](#the-genes).

**Contents:** [Basics](#the-basics) · [The genes](#the-genes) · [Orange and sex](#orange-and-sex) · [From genes to a cat](#from-genes-to-a-cat) · [Coat names](#coat-names) · [Drawing it](#drawing-it) · [Kittens](#how-a-kitten-is-made) · [Kinship](#kinship-and-inbreeding) · [Strangers](#where-strangers-come-from) · [Luna](#lunas-genes) · [Families](#families-in-the-mod) · [Simplifications](#what-is-simplified) · [The code](#the-code)

## The basics

A **gene** is an instruction, and an **allele** is one version of it. A cat has two copies of nearly every gene, one from each parent. The pair is its **genotype**. What shows is its **phenotype**.

When the two copies differ, one usually wins. The winner is **dominant** and the loser is **recessive**. A recessive allele shows only when a cat has two of them, but a cat with one still **carries** it and can pass it on. That is how two black cats can have a blue kitten.

Take the dilution gene, where `D` (full color) beats `d` (dilute). If both parents are `D/d`:

| | from father: `D` | from father: `d` |
|---|---|---|
| **from mother: `D`** | `D/D` full color | `D/d` full color, carrier |
| **from mother: `d`** | `D/d` full color, carrier | `d/d` **dilute** |

On average, one kitten in four is dilute, two in four carry it unseen, and one in four does not have it. Each kitten is a fresh draw, so a real litter can turn out any way at all.

One gene can also hide another. A dominant white cat may have the genes of a striped tortoiseshell under there. Geneticists call this **epistasis**, and most of the interesting results below come from it.

## The genes

Nine genes work as described above. Alleles are listed with the most dominant first.

| Gene | Alleles | What it does |
|---|---|---|
| Agouti (ASIP) | `A` agouti, `a` solid | `A` lets the tabby pattern show. `a/a` hides it, giving a solid cat. |
| Brown (TYRP1) | `B` black, `b` chocolate, `bˡ` cinnamon | The dark pigment. |
| Dilute (MLPH) | `D` dense, `d` dilute | `d/d` softens every color. |
| Tabby (TAQPEP) | `Mc` mackerel, `mc` classic | Narrow stripes or broad swirls. |
| Ticked (DKK4) | `Ti` ticked, `ti` not | One `Ti` replaces stripes with fine, even ticking. |
| White (KIT) | `W` dominant white, `wˢ` spotting, `w` none | One `W` makes the whole cat white. `wˢ` allows white patches. |
| Colorpoint (TYR) | `C` full color, `cᵇ` sepia, `cˢ` point, `cᵃ` blue-eyed albino, `c` albino | How much color survives, and where. |
| Inhibitor (not yet identified) | `I` silver, `i` not | Bleaches the base of each hair. |
| Hair length (FGF5) | `L` short, `l` long | `l/l` is longhaired. |

Two more pieces complete the set:

- **Spotting grade**, 0 to 10: how much white a cat with `wˢ` has. In real cats many small influences add up to this, so it is a number, not a pair.
- **Sex chromosomes**, which carry the orange gene. They get [their own section](#orange-and-sex).

### Dark colors

Brown and dilute together give six colors:

| | `D/–` dense | `d/d` dilute |
|---|---|---|
| `B/–` | black | blue (gray) |
| `b/b` or `b/bˡ` | chocolate | lilac |
| `bˡ/bˡ` | cinnamon | fawn |

A dash means that the second allele makes no difference.

### Colorpoint

This gene is the exception to "one allele wins". Sepia and point are equals, and a cat with one of each is in between:

| Pair | Result | Eyes |
|---|---|---|
| any `C` | full color | gold |
| `cᵇ/cᵇ`, or `cᵇ` with an albino allele | sepia: slightly faded | gold |
| `cᵇ/cˢ` | **mink**: halfway | aqua |
| `cˢ/cˢ`, or `cˢ` with an albino allele | **point**: pale body, dark ears | blue |
| two albino alleles | white all over | blue |

In real pointed cats the pigment works only where the skin is cool. That is why a Siamese has dark ears, paws, tail and face.

## Orange and sex

The orange gene sits on the **X chromosome**. A female has two X chromosomes (XX). A male has one, plus a Y that carries no copy of the gene (XY). Write `O` for orange and `o` for not.

| Cat | Genes | Coat |
|---|---|---|
| Male | `O` | red |
| Male | `o` | black, or another dark color |
| Female | `O/O` | red |
| Female | `o/o` | black, or another dark color |
| Female | `O/o` | **both: a tortoiseshell** |

Early in life, each cell of a female switches off one of her two X chromosomes at random, and all its descendants keep that choice. An `O/o` female grows up as a patchwork of orange cells and dark ones. That is a tortoiseshell. Add enough white and it is a calico.

Three things follow:

1. **Sons get their orange gene from their mother alone.** The father gives them his Y.
2. **Most orange cats are male.** A male needs one `O`; a female needs two.
3. **An ordinary male cannot be a tortoiseshell.** He has only one X.

### The male calico

Rarely, an egg keeps both of the mother's X chromosomes. With the father's Y, the kitten is **XXY**: male, but with two X chromosomes, so he can be a tortoiseshell or calico after all. He is sterile.

In the mod, each male conception has a 1 in 1,000 chance of being XXY, which makes 1 birth in 2,000. He is a tortoiseshell only if his mother is `O/o`, and a calico only if he also has enough white, so a male calico is much rarer than that. If one is born, you will be told in capital letters.

## From genes to a cat

The rules are applied in this order (`phenotypeOf` in [`hooks/genes.ts`](hooks/genes.ts)):

1. **Dark color:** the more dominant brown allele, diluted if `d/d`.
2. **Orange:** a cat with nothing but `O` is red, or cream if dilute. An `O/o` cat keeps its dark color and also gets a red or cream side.
3. **Pattern:** ticked if there is any `Ti`; if not, mackerel if there is any `Mc`; if not, classic.
4. **Solid or tabby:** `a/a` hides the pattern on dark fur. **It does not work on red**, so every red cat is a tabby, whatever its agouti genes.
5. **Silver:** any `I`.
6. **Points:** from the table above.
7. **White:** any `W` masks everything. If there is none, a cat with `wˢ` shows its spotting grade.
8. **Calico:** a tortoiseshell with a spotting grade of 3 or more.
9. **Hair:** long if `l/l`.
10. **Eyes:** blue for point and albino, aqua for mink, and otherwise gold. Dominant white cats are blue-eyed (30%), odd-eyed with one of each (15%) or gold-eyed (55%). This is settled once per cat, for life.

Hidden genes are still there, and still inherited. A white cat's kittens may show what it was hiding.

## Coat names

`/luna family` and `/luna friends` show each coat's name. The first rule that fits is used:

| If the cat is | The name is | For example |
|---|---|---|
| albino | `albino` | albino |
| dominant white | `white` | white |
| calico | `[dilute] calico, <pattern>` | dilute calico, mackerel |
| tortoiseshell | `[dilute] tortoiseshell` | tortoiseshell with white |
| sepia, mink or point | `<color> <type>`, with black called "seal" | seal point |
| tabby | `<color> [silver] <pattern> tabby` | black silver mackerel tabby |
| solid and silver | `<color> smoke` | black smoke |
| solid | `<color>` | blue |

White patches add "with white" (grade 1 or 2) or "and white" (3 and up). Longhaired cats get "longhair" at the end.

A name does not tell everything. "Seal point" does not say whether the cat is a tabby underneath, and "white" says nothing at all.

## Drawing it

In a terminal with full color the cats are drawn in pixels ([`hooks/pixels.ts`](hooks/pixels.ts)):

| Feature | How it shows |
|---|---|
| Tortoiseshell | The face is dark on one side and red or cream on the other; the body has patches |
| Mackerel tabby | Stripes on the forehead and flanks |
| Classic tabby | The same forehead, with fewer, larger marks on the body |
| Ticked tabby | No marks |
| Points | Dark ears, nose, paws and tail |
| White, grade 1 or 2 | White muzzle, bib and paws |
| White, grade 3 to 6 | White belly as well |
| White, grade 7 and up | White all over, except for the top of the head and the tail |
| Long hair | A fluffier tail |

Elsewhere there are three short rows of text to work with: ears, face and body, each with a left and a right side ([`hooks/coat.ts`](hooks/coat.ts)).

| Feature | How it shows |
|---|---|
| Color | The color of the characters. Black is drawn gray, or it would vanish on a dark terminal. |
| Tortoiseshell | Left side dark, right side red or cream |
| Mackerel or classic tabby | Darker strokes between the ears, and along the back when walking |
| Ticked tabby | No strokes, like a solid cat |
| Silver | A paler color |
| Points | Full color at the ears, paler face and body: slightly for sepia, more for mink, most for point |
| White patches | White body from grade 3, white face as well from grade 7 |
| White or albino | White all over |
| Eyes | Gold, blue, aqua, or one blue and one gold |

Long hair, mackerel versus classic, and the lightest white markings cannot be seen in the text drawing. The name tells you.

## How a kitten is made

For each kitten (`breed` in [`hooks/genes.ts`](hooks/genes.ts)):

1. For each of the nine genes, pick one of the mother's two alleles and one of the father's two, at a coin toss each.
2. **Spotting grade:** average the parents' grades, then move up or down by as much as 2, staying within 0 to 10.
3. **X from the mother:** one of her two, at a coin toss.
4. **From the father:** his X (a daughter) or his Y (a son), at a coin toss.
5. If it is a son, there is that 1 in 1,000 chance of XXY.

### Litter size

| Kittens | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Chance | 5% | 15% | 25% | 30% | 18% | 7% |

The average is 3.6. A terminal is a small home, so the mod keeps at most three of a litter. That makes three kittens the usual result for unrelated parents.

## Kinship and inbreeding

Relatives share alleles from the same ancestors. If both parents carry the same rare recessive, their kittens are more likely to get two copies, and some of those are harmful.

**Kinship** measures this. Pick one allele at random from each of two cats: kinship is the chance that both are copies of the same ancestral allele. The kinship of the parents is the **coefficient of inbreeding** (COI) of their kittens, as defined by Sewall Wright.

It is worked out by going back through the family tree:

- Two cats with no known ancestor in common: 0.
- A cat with itself: ½ × (1 + its own COI).
- Any other pair: take the younger cat, and average the older cat's kinship with each of its parents.

In the mod, each kitten of related parents is lost before birth with a chance of 1.5 × COI, up to 90%. Measured over 60,000 litters for each row, before the limit of three:

| Parents | COI | Chance of losing each kitten | Average litter | No kittens at all |
|---|---|---|---|---|
| Unrelated | 0 | 0% | 3.6 | never |
| First cousins | 0.0625 | 9% | 3.3 | 0.6% |
| Half siblings | 0.125 | 19% | 2.9 | 1.6% |
| Full siblings, or parent and child | 0.25 | 38% | 2.3 | 6% |
| Full siblings, second generation running | 0.375 | 56% | 1.6 | 16% |

## Where strangers come from

A cat with no known parents is a **founder**. Its genes are drawn from the name of its project.

Sex is the exception. While all the cats who have homes are of one sex, the next founder is of the other: the draw is repeated until it fits. With Luna alone, the first stranger is always male.

| Gene | How each allele is drawn |
|---|---|
| Agouti, brown, dilute, tabby, ticked, inhibitor, hair length | All alleles equally likely |
| White | 5% `W`, 30% `wˢ`, 65% `w` |
| Colorpoint | 70% `C`, 6% `cᵇ`, 12% `cˢ`, 6% `cᵃ`, 6% `c` |
| Orange, on each X | 30% `O` |
| Spotting grade | Any from 0 to 10, equally likely |
| Sex | The missing one, if there is one. Otherwise half and half, never XXY |

These odds were chosen for variety. A real street has far fewer cinnamon and silver cats.

What that gives, measured over 300,000 founders with sex left to chance:

| Founder | Share |
|---|---|
| Males who are red or cream | 30% |
| Females who are red or cream | 9% |
| Females who are tortoiseshell or calico underneath | 42% |
| Dilute | 25% |
| Longhaired | 25% |
| Dominant white | 10% |
| Sepia, mink or point | 7.5% |
| Named as a calico | 7% |
| Albino | 1.4% |

## Luna's genes

Luna is the one cat whose genes were chosen, because she was here first. She is a female red mackerel tabby.

| Gene | Luna | So |
|---|---|---|
| Orange | `O/O` | red all over |
| Agouti | `A/a` | carries solid |
| Brown | `B/b` | carries chocolate |
| Dilute | `D/d` | carries dilution |
| Tabby | `Mc/mc` | carries classic |
| Ticked | `ti/ti` | no ticking |
| White | `w/w` | no white |
| Colorpoint | `C/cˢ` | carries point |
| Inhibitor | `i/i` | no silver |
| Hair length | `L/l` | carries long hair |

Her eyes stay green, as they always were, although the rules would make them gold. It is the only exception, and she does not pass it on.

Because she is `O/O`:

- **Every one of her sons is red or cream underneath.** He has to get an `O` from her. Only dominant white or albino could hide it.
- **Every daughter gets one `O`.** If the father is not orange, all of them are tortoiseshells or calicos. If he is, all of them are red or cream.
- **She cannot have a male calico.** An XXY son would get both her X chromosomes, `O/O`, and be plain red. Her tortoiseshell daughters could have one.

### A worked example

Say that the father is a blue and white cat: `a/a B/B d/d mc/mc ti/ti wˢ/w C/cˢ i/i L/l`, orange `o`, spotting grade 5.

| Kitten | Expected | Why |
|---|---|---|
| Red or cream | 50% | all the sons |
| Tortoiseshell or calico | 50% | all the daughters |
| Dilute | 50% | `D/d` × `d/d` |
| Some white | 50% | `w/w` × `wˢ/w` |
| Point | 25% | both carry `cˢ` |
| Longhaired | 25% | both carry `l` |
| Chocolate, silver or ticked | 0% | he has no `b`; neither has `I` or `Ti` |

The engine bred 100,001 of these kittens. Every measured share was within half a percentage point of the expected one.

## Families in the mod

These rules belong to the mod, not to biology ([`hooks/cattery.ts`](hooks/cattery.ts)):

- **A project with no cat** gets the eldest kitten waiting for a home. If there is none, two cats who live in other projects have one for the occasion, and its mother brings it over. If there is no suitable pair, a founder moves in.
- **A suitable pair** is a grown female and a grown, fertile male, not rivals, and less closely related than half siblings. The friendliest pair is chosen. If several are equally friendly, one is picked at random.
- **A litter** may follow when two good friends nap together: half the time, 20 hours later, one to three kittens. Here close relatives are not ruled out, but their litters are smaller.
- **A mother rests** for three days between litters.
- **At most six kittens** wait for homes at once.
- **Kittens are small** for seven days, and cannot be parents until then.
- **A cat with a home keeps it**, unless you adopt another in its place. A second session in the same project gets a founder, not a kitten.
- **Cats at the rescue** have no kittens until they are adopted, and new projects do not get them.

Name, temperament and friendships are not inherited. A grumpy father may have the sweetest daughter.

## What is simplified

The main structure follows current research, including treating ticked and tabby as two separate genes, where older books have one. Left out or simplified:

- **Eye color.** Real cats range from copper through gold to green, under the control of many genes. Here most are gold.
- **Deafness.** Dominant white cats are often deaf, especially with blue eyes. These cats hear you perfectly well.
- **Spotted tabbies**, such as Bengals and Ocicats.
- **Golden, shaded and chinchilla** coats, which build on silver.
- **How deep a red is.** Real reds run from pale apricot to rust.
- **Faint traces.** Cats with one ticked allele often keep some bars on their legs, and `a/a` slightly softens the pattern of a red cat.
- **Rare colors**, such as the amber of Norwegian Forest Cats.
- **Body genes:** folded ears, short tails, curly coats, extra toes.
- **Linked genes.** Every gene here is inherited independently.
- **Other exceptions.** XXY is the only unusual sex chromosome set, and the only way for a male to be a tortoiseshell. In real cats, chimeras are another.

To read more, start with [Cat coat genetics](https://en.wikipedia.org/wiki/Cat_coat_genetics) on Wikipedia.

## The code

| File | What it holds |
|---|---|
| [`hooks/genes.ts`](hooks/genes.ts) | Alleles, phenotype, names, founders, breeding, kinship, random numbers |
| [`hooks/coat.ts`](hooks/coat.ts) | Which colors a coat is drawn in |
| [`hooks/pixels.ts`](hooks/pixels.ts) | Pixel art: where those colors go on the cat |
| [`hooks/cattery.ts`](hooks/cattery.ts) | Who lives where, litters, family tree |
| [`tests/genes.test.ts`](tests/genes.test.ts) | The rules on this page, as tests |

A genotype is stored as small numbers, 0 being the most dominant allele, so the one that shows is the smaller of the two. In each pair a kitten's first number came from its mother. This is Luna:

```ts
{
  a: [0, 1], b: [0, 1], d: [0, 1], mc: [0, 1], ti: [1, 1],
  w: [2, 2], c: [0, 2], i: [1, 1], l: [0, 1],
  spot: 3,       // hidden: she has no spotting allele
  k: 'XX',
  x: [0, 0],     // orange on both
}
```

The rules are a port of a C# engine. Random numbers come from xoshiro256\*\*, seeded through SplitMix64, so the same seed gives the same cats in both. They were compared over four seeds and twelve generations, 3,825 lines of genes, names and kinship, and matched throughout. To keep it that way, do not change the order in which random numbers are drawn.

None of this uses AI. It is arithmetic, and it costs nothing to run.
