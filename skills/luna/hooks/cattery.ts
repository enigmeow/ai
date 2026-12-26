import type { Cat, Cattery, Genome, Resident, Temper } from '../types'
import { furOf } from './coat'
import { breed, coatName, founder, isCalico, isFertile, kinshipIn, phenotypeOf, rngFrom, sexOf } from './genes'
import type { Rng } from './genes'

const HOUR = 60 * 60_000
const DAY = 24 * HOUR
export const EXPECTING_FOR = 20 * HOUR
export const GROWN_AT = 7 * DAY
const REST_BETWEEN = 3 * DAY
export const MOST_WAITING = 6
export const MOST_BORN = 3
const FRIENDS = 4
const RIVALS = -4
const STRAY_AFTER = 30 * DAY
// Half siblings and closer are not paired off.
const CLOSE_KIN = 0.125

const NAMES = [
  'Pixel', 'Mochi', 'Biscuit', 'Widget', 'Olive', 'Pepper', 'Waffles', 'Domino',
  'Ziggy', 'Clementine', 'Moss', 'Noodle', 'Juniper', 'Tofu', 'Bramble', 'Pickles',
  'Marble', 'Socks', 'Dumpling', 'Fig', 'Hazel', 'Gizmo', 'Truffle', 'Beans',
  'Sprout', 'Button', 'Nutmeg', 'Pretzel', 'Radish', 'Comet', 'Maple', 'Turnip',
  'Poppy', 'Crumpet', 'Dusty', 'Sesame', 'Taco', 'Willow', 'Bagel', 'Clover',
]
const TEMPERS: Temper[] = ['bold', 'shy', 'thief', 'grump', 'sleepy']

export const LUNAS_HOME = 'ai#0'
export const LUNA = 'founder:ai#0'
export const EMPTY: Cattery = { cats: [] }

// The cat they already know: a red tabby. She carries dilution, chocolate, points,
// long hair and solid, so her kittens may surprise.
const LUNAS_GENES: Genome = {
  a: [0, 1], b: [0, 1], d: [0, 1], mc: [0, 1], ti: [1, 1], w: [2, 2], c: [0, 2], i: [1, 1], l: [0, 1],
  spot: 3, k: 'XX', x: [0, 0],
}

export const hash = (text: string): number => {
  let value = 2166136261
  for (const char of text) {
    value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0
  }
  value = Math.imul(value ^ (value >>> 15), 2246822507) >>> 0
  return (value ^ (value >>> 13)) >>> 0
}

export const projectName = (root: string): string =>
  (root.split(/[\\/]/).filter(Boolean).pop() ?? 'home').replace(/[^\x20-\x7e]/g, '?').slice(0, 20)

export const homeOf = (project: string, litter: number): string => `${project}#${litter}`

// Which of a project's homes the cat of that name lives in.
export const litterNamed = (cattery: Cattery, project: string, name: string): number | undefined => {
  const wanted = name.trim().toLowerCase()
  const home = cattery.cats.find(cat =>
    cat.name.toLowerCase() === wanted && cat.home !== null && cat.home.slice(0, cat.home.lastIndexOf('#')) === project)?.home
  return home == null ? undefined : Number(home.slice(home.lastIndexOf('#') + 1))
}

// Names were once drawn from the first 24, before cats had genes. A cat met then keeps its name.
const FIRST_NAMES = 24

const freeName = (cats: readonly Resident[], seed: number, wanted?: string): string => {
  const taken = new Set(cats.map(cat => cat.name))
  if (wanted !== undefined && !taken.has(wanted)) return wanted
  for (let i = 0; i < NAMES.length; i += 1) {
    const name = NAMES[(seed + i * 7) % NAMES.length] ?? 'Pixel'
    if (!taken.has(name)) return name
  }
  let number = 2
  while (taken.has(`Pixel ${number}`)) number += 1
  return `Pixel ${number}`
}

export const isBorn = (cat: Resident, now: number): boolean => cat.born <= now
// One who came from who knows where came grown.
export const isGrown = (cat: Resident, now: number): boolean =>
  cat.dam === null || now - cat.born >= GROWN_AT
const lookOf = (cat: Resident) => phenotypeOf(cat.genome, hash(cat.id) / 2 ** 32)

// The cat as other sessions and the drawing see it.
export const cardOf = (cat: Resident, now?: number): Cat => {
  const look = lookOf(cat)
  if (cat.id === LUNA) look.eyes = 'green'
  return {
    id: cat.id, name: cat.name, sex: sexOf(cat.genome), temper: cat.temper, coat: coatName(look), fur: furOf(look),
    isSmall: now !== undefined && !isGrown(cat, now),
  }
}

export const isMarvel = (cat: Resident): boolean => cat.genome.k === 'XXY' && isCalico(lookOf(cat))

// While every cat with a home is of one sex, a stranger is of the other, so that there can be kittens.
const missingSex = (cats: readonly Resident[]): 'female' | 'male' | undefined => {
  const settled = cats.filter(cat => cat.home !== null && isFertile(cat.genome))
  if (settled.length === 0) return undefined
  if (settled.every(cat => sexOf(cat.genome) === 'female')) return 'male'
  return settled.every(cat => sexOf(cat.genome) === 'male') ? 'female' : undefined
}

const strangersGenes = (seed: number, sex: 'female' | 'male' | undefined): Genome => {
  const rng = rngFrom(seed)
  let genome = founder(rng)
  while (sex !== undefined && sexOf(genome) !== sex) genome = founder(rng)
  return genome
}

export const newFounder = (cats: readonly Resident[], home: string): Resident => {
  // An earlier stranger from here may have been adopted elsewhere.
  let id = `founder:${home}`
  for (let count = 2; cats.some(cat => cat.id === id); count += 1) id = `founder:${home}~${count}`
  const seed = hash(id.slice('founder:'.length))
  const base = { id, dam: null, sire: null, generation: 0, born: 0, home }
  if (home === LUNAS_HOME) return { ...base, name: 'Luna', temper: 'bold', genome: LUNAS_GENES }
  const [project = home, litter = '0'] = home.split(/#(?=\d+$)/)
  const projectSeed = hash(project)
  return {
    ...base,
    name: freeName(cats, seed, NAMES[(projectSeed + Number(litter) * 7) % FIRST_NAMES]),
    temper: TEMPERS[((projectSeed >>> 16) + Number(litter)) % TEMPERS.length] ?? 'bold',
    genome: strangersGenes(seed, missingSex(cats)),
  }
}

type Fondness = (a: string, b: string) => number

// Two of the cats who live somewhere have one kitten, for a project that has none.
const newborn = (
  held: Cattery, home: string, now: number, rng: Rng, fondness: Fondness,
): Resident | undefined => {
  const grown = held.cats.filter(cat => cat.home !== null && isGrown(cat, now))
  const kinship = kinshipIn(held.cats)
  const pairs = grown
    .filter(dam => sexOf(dam.genome) === 'female' && isRested(held, dam.id, now))
    .flatMap(dam => grown
      .filter(sire => sexOf(sire.genome) === 'male' && isFertile(sire.genome))
      .map(sire => ({ dam, sire, kin: kinship(dam.id, sire.id), fond: fondness(dam.id, sire.id) })))
    .filter(pair => pair.kin < CLOSE_KIN && pair.fond > RIVALS)
  const best = Math.max(...pairs.map(pair => pair.fond))
  const closest = pairs.filter(pair => pair.fond === best)
  const pair = closest[closest.length > 0 ? rng.int(closest.length) : 0]
  if (pair === undefined) return undefined
  // Someone must come, so a litter lost to inbreeding is tried again.
  for (let tries = 0; tries < 20; tries += 1) {
    const [genome] = breed(pair.dam.genome, pair.sire.genome, pair.kin, rng)
    if (genome !== undefined) return kittenOf(held.cats, pair.dam, pair.sire, genome, now, home, rng)
  }
  return undefined
}

const kittenOf = (
  cats: readonly Resident[], dam: Resident, sire: Resident, genome: Genome, born: number, home: string | null, rng: Rng,
): Resident => {
  const id = `kitten:${born.toString(36)}:${rng.int(2 ** 31)}`
  return {
    id, genome, dam: dam.id, sire: sire.id, generation: Math.max(dam.generation, sire.generation) + 1,
    name: freeName(cats, hash(id)), temper: TEMPERS[rng.int(TEMPERS.length)] ?? 'bold', born, home,
  }
}

// Who lives here: whoever already does, else the eldest kitten waiting, else one born
// for the occasion, else a stranger.
export const settle = (
  held: Cattery, home: string, now: number, rng: Rng, fondness: Fondness = () => 0,
): { cattery: Cattery; cat: Resident } => {
  const lives = held.cats.find(cat => cat.home === home)
  if (lives !== undefined) return { cattery: held, cat: lives }
  // A second session in a project is no new home, so it gets a stranger.
  if (home !== LUNAS_HOME && home.endsWith('#0')) {
    const kitten = waiting(held)
      .filter(cat => isBorn(cat, now))
      .sort((a, b) => a.born - b.born || (a.id < b.id ? -1 : 1))[0]
    if (kitten !== undefined) {
      const cat = { ...kitten, home }
      return { cattery: { cats: held.cats.map(one => (one.id === cat.id ? cat : one)) }, cat }
    }
    const cat = newborn(held, home, now, rng, fondness)
    if (cat !== undefined) return { cattery: { cats: [...held.cats, cat] }, cat }
  }
  const cat = newFounder(held.cats, home)
  return { cattery: { cats: [...held.cats, cat] }, cat }
}

const waiting = (held: Cattery): Resident[] => held.cats.filter(cat => cat.home === null && cat.from === undefined)

export const kittensOf = (held: Cattery, dam: string, now: number): Resident[] =>
  waiting(held).filter(cat => cat.dam === dam && isBorn(cat, now))

export const isExpecting = (held: Cattery, dam: string, now: number): boolean =>
  held.cats.some(cat => cat.dam === dam && !isBorn(cat, now))

const isRested = (held: Cattery, dam: string, now: number): boolean =>
  held.cats.every(cat => cat.dam !== dam || now - cat.born >= REST_BETWEEN)

const parentsOf = (held: Cattery, a: string, b: string): [Resident, Resident] | undefined => {
  const pair = [a, b].map(id => held.cats.find(cat => cat.id === id))
  const dam = pair.find(cat => cat !== undefined && sexOf(cat.genome) === 'female')
  const sire = pair.find(cat => cat !== undefined && sexOf(cat.genome) === 'male' && isFertile(cat.genome))
  return dam && sire ? [dam, sire] : undefined
}

export const canMate = (held: Cattery, a: string, b: string, score: number, now: number): boolean => {
  const parents = parentsOf(held, a, b)
  return (
    parents !== undefined &&
    score >= FRIENDS &&
    waiting(held).length < MOST_WAITING &&
    parents.every(cat => isGrown(cat, now)) &&
    isRested(held, parents[0].id, now)
  )
}

// A litter due in most of a day. The closer the parents' kin, the fewer there are.
export const mate = (held: Cattery, a: string, b: string, now: number, rng: Rng): Cattery => {
  const parents = parentsOf(held, a, b)
  if (parents === undefined) return held
  const [dam, sire] = parents
  const kinship = kinshipIn(held.cats)(dam.id, sire.id)
  const room = Math.min(MOST_BORN, MOST_WAITING - waiting(held).length)
  const cats = [...held.cats]
  breed(dam.genome, sire.genome, kinship, rng).slice(0, Math.max(0, room)).forEach(genome => {
    cats.push(kittenOf(cats, dam, sire, genome, now + EXPECTING_FOR, null, rng))
  })
  return { cats }
}

export const touch = (held: Cattery, id: string, now: number): Cattery =>
  ({ cats: held.cats.map(cat => (cat.id === id ? { ...cat, seen: now } : cat)) })

const findCat = (held: Cattery, name: string): Resident | undefined =>
  held.cats.find(cat => cat.name.toLowerCase() === name.toLowerCase())

const placeOf = (home: string): string => home.replace(/#\d+$/, '')

// The cat moves in and whoever lived here goes to the rescue. Or why not.
export const adopt = (
  held: Cattery, name: string, home: string, busy: readonly string[], now: number,
): Cattery | string => {
  const cat = findCat(held, name)
  if (cat === undefined || !isBorn(cat, now)) return `There is no cat called ${name}.`
  if (cat.home === home) return `${cat.name} lives here already.`
  const keeper = held.cats.find(one => one.id === LUNA)?.name ?? 'Luna'
  if (home === LUNAS_HOME) return `${keeper} lives here, and stays. Adopt ${cat.name} from another project.`
  if (cat.id === LUNA) return `${keeper} is not up for adoption.`
  if (busy.includes(cat.id)) return `${cat.name} is busy in another open session.`
  return {
    cats: held.cats.map(one => {
      if (one.home === home) return { ...one, home: null, from: home }
      if (one.id !== cat.id) return one
      const { from: _, ...rest } = one
      return { ...rest, home }
    }),
  }
}

const ago = (now: number, seen: number): string => {
  const days = Math.floor((now - seen) / DAY)
  if (days < 1) return 'today'
  if (days < 60) return days === 1 ? 'yesterday' : `${days} days ago`
  return days < 730 ? `${Math.floor(days / 30)} months ago` : `${Math.floor(days / 365)} years ago`
}

// Every cat who is in no open session.
export const rescueText = (held: Cattery, busy: readonly string[], home: string, now: number): string => {
  const here = held.cats.filter(cat => isBorn(cat, now) && !busy.includes(cat.id) && cat.home !== home)
  if (here.length === 0) return 'The cat rescue is empty: every cat is in an open session.'
  const isStray = (cat: Resident) => cat.home !== null && cat.seen !== undefined && now - cat.seen >= STRAY_AFTER
  const nameOf = (id: string | null) => held.cats.find(cat => cat.id === id)?.name ?? 'a stranger'
  const line = (cat: Resident): string => {
    const seen = cat.seen === undefined ? '' : `, seen ${ago(now, cat.seen)}`
    const where = cat.home !== null ? `lives in ${placeOf(cat.home)}${seen}`
      : cat.from !== undefined ? `from ${placeOf(cat.from)}${seen}`
      : `child of ${nameOf(cat.dam)} and ${nameOf(cat.sire)}`
    return `  ${cat.name.padEnd(13)}${sexOf(cat.genome)}, ${cardOf(cat).coat}, ${cat.temper}; ${where}`
  }
  const text = [`Cat rescue: ${here.length === 1 ? '1 cat' : `${here.length} cats`} would love to meet you`]
  const section = (title: string, cats: Resident[]) => {
    if (cats.length > 0) text.push('', title, ...cats.map(line))
  }
  section('At the rescue', here.filter(cat => cat.from !== undefined))
  section('Strays, not seen for 30 days', here.filter(isStray))
  section('Kittens waiting for a project', here.filter(cat => cat.home === null && cat.from === undefined))
  section('Asleep at home', here.filter(cat => cat.home !== null && !isStray(cat)))
  const first = here.find(cat => cat.id !== LUNA)
  if (first === undefined) text.push('', `${nameOf(LUNA)} is not up for adoption.`)
  else if (home === LUNAS_HOME) text.push('', `${nameOf(LUNA)} stays here, so adopt from a session in another project.`)
  else text.push('', `/luna adopt ${first.name} brings one home to this project.`)
  return text.join('\n')
}

// A new name, or why not.
export const rename = (held: Cattery, from: string, to: string, now: number): Cattery | string => {
  const cat = findCat(held, from)
  if (cat === undefined || !isBorn(cat, now)) return `There is no cat called ${from}.`
  if (!/^[A-Za-z][A-Za-z0-9'-]{0,11}$/.test(to)) return 'A name is one word: up to 12 letters, digits, - or \'.'
  const other = findCat(held, to)
  if (other !== undefined && other.id !== cat.id) return `There is already a cat called ${other.name}.`
  return { cats: held.cats.map(one => (one.id === cat.id ? { ...one, name: to } : one)) }
}

export const familyText = (held: Cattery, id: string, now: number): string => {
  const cat = held.cats.find(one => one.id === id)
  if (cat === undefined) return 'No family yet.'
  const nameOf = (one: string | null) => held.cats.find(other => other.id === one)?.name
  const line = (one: Resident) => {
    const where = one.home !== null ? `lives in ${placeOf(one.home)}${isGrown(one, now) ? '' : ', still small'}`
      : one.from !== undefined ? 'at the rescue'
      : isGrown(one, now) ? 'grown, waiting for a project' : `kitten, ${Math.floor((now - one.born) / DAY)} days old`
    return `  ${one.name.padEnd(13)}${sexOf(one.genome)}, ${cardOf(one).coat}; ${where}${isMarvel(one) ? '\n    A MALE CALICO! About one kitten in 2,000 or rarer.' : ''}`
  }
  const isDam = sexOf(cat.genome) === 'female'
  const young = held.cats.filter(one => (one.dam === id || one.sire === id) && isBorn(one, now))
  const dam = nameOf(cat.dam)
  const text = [
    `${cat.name}: ${sexOf(cat.genome)}, ${cardOf(cat).coat}, ${cat.temper}`,
    dam === undefined ? '  Came from who knows where.' : `  Child of ${dam} and ${nameOf(cat.sire) ?? 'a stranger'}, generation ${cat.generation}.`,
  ]
  if (isMarvel(cat)) text.push('  A MALE CALICO! About one kitten in 2,000 or rarer.')
  if (young.length > 0) text.push('', 'Kittens', ...young.map(line))
  if (isDam && isExpecting(held, id, now)) text.push('', `${cat.name} is expecting!`)
  if (young.length === 0 && !isExpecting(held, id, now)) {
    text.push('', 'No kittens yet. A female and a male who become good friends may have some after a nap,\nor when you open a project that has no cat yet.')
  }
  const others = waiting(held).filter(one => isBorn(one, now) && !young.includes(one))
  if (others.length > 0) text.push('', 'Other kittens about', ...others.map(line))
  return text.join('\n')
}
