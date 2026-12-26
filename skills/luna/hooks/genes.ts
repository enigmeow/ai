import type { Genome, Pair } from '../types'

// Cat coat genetics, ported from the C# core of Catopia. An allele is a number, the
// most dominant first, so what a pair expresses is the smaller of its two.
export const A = { agouti: 0, solid: 1 } as const
export const B = { black: 0, chocolate: 1, cinnamon: 2 } as const
export const D = { dense: 0, dilute: 1 } as const
export const MC = { mackerel: 0, classic: 1 } as const
export const TI = { ticked: 0, plain: 1 } as const
export const W = { white: 0, spotting: 1, none: 2 } as const
export const C = { full: 0, sepia: 1, point: 2, albinoBlue: 3, albino: 4 } as const
export const I = { silver: 0, plain: 1 } as const
export const L = { short: 0, long: 1 } as const
export const O = { orange: 0, not: 1 } as const

export type Rng = { next: () => number; int: (below: number) => number }

const MASK = (1n << 64n) - 1n
const turnLeft = (value: bigint, count: bigint): bigint =>
  ((value << count) | (value >> (64n - count))) & MASK

// xoshiro256**, seeded through SplitMix64: the same numbers as the C# one.
export const rngFrom = (seed: number | bigint): Rng => {
  let state = BigInt(seed) & MASK
  const split = (): bigint => {
    state = (state + 0x9e3779b97f4a7c15n) & MASK
    let z = state
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK
    return z ^ (z >> 31n)
  }
  let s0 = split(), s1 = split(), s2 = split(), s3 = split()
  const draw = (): bigint => {
    const result = (turnLeft((s1 * 5n) & MASK, 7n) * 9n) & MASK
    const t = (s1 << 17n) & MASK
    s2 ^= s0
    s3 ^= s1
    s1 ^= s2
    s0 ^= s3
    s2 ^= t
    s3 = turnLeft(s3, 45n)
    return result
  }
  return {
    next: () => Number(draw() >> 11n) / 2 ** 53,
    int: below => Number(draw() % BigInt(below)),
  }
}

const has = (pair: Pair, allele: number): boolean => pair[0] === allele || pair[1] === allele
const both = (pair: Pair, allele: number): boolean => pair[0] === allele && pair[1] === allele
export const expressed = (pair: Pair): number => Math.min(pair[0], pair[1])

export const sexOf = (genome: Genome): 'female' | 'male' => (genome.k === 'XX' ? 'female' : 'male')
export const isFertile = (genome: Genome): boolean => genome.k !== 'XXY'
export const isTortie = (genome: Genome): boolean => genome.k !== 'XY' && genome.x[0] !== genome.x[1]
const isOrange = (genome: Genome): boolean => both(genome.x, O.orange)

export type Color = 'black' | 'chocolate' | 'cinnamon' | 'blue' | 'lilac' | 'fawn' | 'red' | 'cream'
export type Eyes = 'gold' | 'blue' | 'aqua' | 'odd' | 'green'
export type Phenotype = {
  color: Color
  redSide: 'red' | 'cream'
  isTortie: boolean
  pattern: 'mackerel' | 'classic' | 'ticked'
  isSolid: boolean
  isSilver: boolean
  points: 'none' | 'sepia' | 'mink' | 'point'
  isAlbino: boolean
  isWhite: boolean
  spotting: number
  isLonghair: boolean
  eyes: Eyes
}

const DENSE = ['black', 'chocolate', 'cinnamon'] as const
const DILUTE = ['blue', 'lilac', 'fawn'] as const

const pointsOf = (pair: Pair): Phenotype['points'] | 'albino' => {
  if (has(pair, C.full)) return 'none'
  const sepia = has(pair, C.sepia)
  const point = has(pair, C.point)
  if (sepia && point) return 'mink'
  if (sepia) return 'sepia'
  return point ? 'point' : 'albino'
}

// `eyeRoll`, from 0 up to 1, is the cat's own: it settles a white cat's eyes for life.
export const phenotypeOf = (genome: Genome, eyeRoll = 0.99): Phenotype => {
  const isDilute = both(genome.d, D.dilute)
  const redSide = isDilute ? 'cream' : 'red'
  const dark = (isDilute ? DILUTE : DENSE)[expressed(genome.b)] ?? 'black'
  const points = pointsOf(genome.c)
  const isAlbino = points === 'albino'
  const isWhite = has(genome.w, W.white)
  const eyes: Eyes = isWhite
    ? eyeRoll < 0.3 ? 'blue' : eyeRoll < 0.45 ? 'odd' : 'gold'
    : points === 'point' || isAlbino ? 'blue' : points === 'mink' ? 'aqua' : 'gold'

  return {
    color: isOrange(genome) ? redSide : dark,
    redSide,
    isTortie: isTortie(genome),
    pattern: has(genome.ti, TI.ticked) ? 'ticked' : has(genome.mc, MC.mackerel) ? 'mackerel' : 'classic',
    isSolid: both(genome.a, A.solid),
    isSilver: has(genome.i, I.silver),
    points: isAlbino ? 'none' : points,
    isAlbino,
    isWhite,
    spotting: !isWhite && has(genome.w, W.spotting) ? genome.spot : 0,
    isLonghair: both(genome.l, L.long),
    eyes,
  }
}

export const isCalico = (look: Phenotype): boolean => look.isTortie && look.spotting >= 3
const isRed = (look: Phenotype): boolean => look.color === 'red' || look.color === 'cream'

// Red cannot be solid, so every red cat is a tabby.
export const showsTabby = (look: Phenotype): boolean => isRed(look) || !look.isSolid

export const coatName = (look: Phenotype): string => {
  const white = look.spotting >= 3 ? ' and white' : look.spotting >= 1 ? ' with white' : ''
  const long = look.isLonghair ? ' longhair' : ''
  if (look.isAlbino) return `albino${long}`
  if (look.isWhite) return `white${long}`
  const dilute = look.redSide === 'cream' ? 'dilute ' : ''
  if (isCalico(look)) return `${dilute}calico, ${look.pattern}${long}`
  if (look.isTortie) return `${dilute}tortoiseshell${white}${long}`
  if (look.points !== 'none') {
    return `${look.color === 'black' ? 'seal' : look.color} ${look.points}${white}${long}`
  }
  const silver = look.isSilver ? (showsTabby(look) ? ' silver' : ' smoke') : ''
  const tabby = showsTabby(look) ? ` ${look.pattern} tabby` : ''
  return `${look.color}${silver}${tabby}${white}${long}`
}

const pairOf = (rng: Rng, kinds: number): Pair => [rng.int(kinds), rng.int(kinds)]
const oneOf = (rng: Rng, shares: readonly number[]): number => {
  const roll = rng.next()
  const found = shares.findIndex(share => roll < share)
  return found < 0 ? shares.length : found
}

export const founder = (rng: Rng): Genome => {
  const orange = () => (rng.next() < 0.3 ? O.orange : O.not)
  let k: Genome['k'] = 'XX'
  let x: Pair
  if (rng.next() < 0.5) x = [orange(), orange()]
  else {
    k = 'XY'
    const only = orange()
    x = [only, only]
  }
  const white = () => oneOf(rng, [0.05, 0.35])
  const colorpoint = () => oneOf(rng, [0.7, 0.76, 0.88, 0.94])
  return {
    a: pairOf(rng, 2), b: pairOf(rng, 3), d: pairOf(rng, 2), mc: pairOf(rng, 2), ti: pairOf(rng, 2),
    w: [white(), white()], c: [colorpoint(), colorpoint()], i: pairOf(rng, 2), l: pairOf(rng, 2),
    spot: rng.int(11), k, x,
  }
}

// Given a male conception, so about 1 birth in 2,000.
const NONDISJUNCTION = 0.001
const LITTER_SIZES = [0.05, 0.15, 0.25, 0.3, 0.18, 0.07]

const kitten = (dam: Genome, sire: Genome, rng: Rng): Genome => {
  const pick = (pair: Pair): number => (rng.next() < 0.5 ? pair[0] : pair[1])
  const from = (a: Pair, b: Pair): Pair => [pick(a), pick(b)]
  const genes = {
    a: from(dam.a, sire.a), b: from(dam.b, sire.b), d: from(dam.d, sire.d), mc: from(dam.mc, sire.mc),
    ti: from(dam.ti, sire.ti), w: from(dam.w, sire.w), c: from(dam.c, sire.c), i: from(dam.i, sire.i),
    l: from(dam.l, sire.l),
  }
  const middle = Math.floor((dam.spot + sire.spot + (rng.next() < 0.5 ? 1 : 0)) / 2)
  const spot = Math.max(0, Math.min(10, middle + rng.int(5) - 2))
  const mothers = pick(dam.x)
  if (rng.next() >= 0.5) return { ...genes, spot, k: 'XX', x: [mothers, sire.x[0]] }
  if (rng.next() < NONDISJUNCTION) return { ...genes, spot, k: 'XXY', x: [dam.x[0], dam.x[1]] }
  return { ...genes, spot, k: 'XY', x: [mothers, mothers] }
}

export const litterSize = (rng: Rng): number => {
  const roll = rng.next()
  let sum = 0
  for (let size = 1; size <= LITTER_SIZES.length; size += 1) {
    sum += LITTER_SIZES[size - 1] ?? 0
    if (roll < sum) return size
  }
  return LITTER_SIZES.length
}

// A litter, smaller the closer its parents are related.
export const breed = (dam: Genome, sire: Genome, kinship: number, rng: Rng): Genome[] => {
  if (sexOf(dam) !== 'female' || sexOf(sire) !== 'male' || !isFertile(sire)) {
    throw new Error('A litter needs a female and a fertile male.')
  }
  const loss = Math.min(0.9, kinship * 1.5)
  const born: Genome[] = []
  for (let left = litterSize(rng); left > 0; left -= 1) {
    if (rng.next() >= loss) born.push(kitten(dam, sire, rng))
  }
  return born
}

type Kin = { id: string; dam: string | null; sire: string | null; generation: number }

// Wright's kinship: the share of genes two cats have from the same ancestors.
export const kinshipIn = (cats: readonly Kin[]) => {
  const byId = new Map(cats.map(cat => [cat.id, cat]))
  const known = new Map<string, number>()
  const between = (a: Kin | undefined, b: Kin | undefined): number => {
    if (a === undefined || b === undefined) return 0
    const key = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`
    const held = known.get(key)
    if (held !== undefined) return held
    const parent = (id: string | null) => (id === null ? undefined : byId.get(id))
    let result: number
    if (a.id === b.id) result = 0.5 * (1 + between(parent(a.dam), parent(a.sire)))
    else {
      const [young, other] = a.generation >= b.generation ? [a, b] : [b, a]
      result = 0.5 * (between(other, parent(young.dam)) + between(other, parent(young.sire)))
    }
    known.set(key, result)
    return result
  }
  return (a: string, b: string): number => between(byId.get(a), byId.get(b))
}
