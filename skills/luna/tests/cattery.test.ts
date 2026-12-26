import { expect, test } from 'claude-code/testing'

import {
  EMPTY, EXPECTING_FOR, GROWN_AT, LUNA, MOST_BORN, MOST_WAITING, adopt, canMate, cardOf, familyText, isExpecting,
  isMarvel, kittensOf, mate, newFounder, projectName, rename, rescueText, settle, touch,
} from '../hooks/cattery'
import { furOf } from '../hooks/coat'
import { coatName, founder, phenotypeOf, rngFrom, sexOf } from '../hooks/genes'
import type { Cattery, Genome, Resident } from '../types'

const NOW = 1_800_000_000_000
const DAY = 24 * 60 * 60_000
const HOMES = Array.from({ length: 20 }, (_, i) => `project-${i}#0`)
const town = () => {
  return strangers(['ai#0', ...HOMES])
}
const male = (held: Cattery) => {
  const found = held.cats.find(cat => sexOf(cat.genome) === 'male')
  if (found === undefined) throw new Error('no male')
  return found.id
}

test('Luna is still Luna', () => {
  const { cat } = settle(EMPTY, 'ai#0', NOW, rngFrom(5))
  const card = cardOf(cat, 0)
  expect(card.isSmall).toBe(false)
  expect(cat.id).toBe(LUNA)
  expect(card.name).toBe('Luna')
  expect(card.sex).toBe('female')
  expect(card.coat).toBe('red mackerel tabby')
  expect(card.fur.ears[0]).toBe('#E08A3C')
  expect(card.fur.eyes).toEqual(['#3FA66B', '#3FA66B'])
})

test('a project keeps its cat, and names are never shared', () => {
  const held = town()
  for (const home of HOMES) {
    const again = settle(held, home, NOW + 90 * DAY, rngFrom(5))
    expect(again.cattery).toBe(held)
    expect(again.cat.home).toBe(home)
  }
  expect(new Set(held.cats.map(cat => cat.name)).size).toBe(held.cats.length)
  let many = held
  for (let i = 0; i < 60; i += 1) many = settle(many, `more-${i}#0`, NOW, rngFrom(5)).cattery
  expect(new Set(many.cats.map(cat => cat.name)).size).toBe(many.cats.length)
  expect(projectName('/a/repos/web site')).toBe('web site')
})

test('only good friends, a female and a male, with room to spare, have kittens', () => {
  const held = town()
  const him = male(held)
  const her = held.cats.find(cat => cat.id !== LUNA && sexOf(cat.genome) === 'female')?.id ?? ''
  expect(canMate(held, LUNA, him, 4, NOW)).toBe(true)
  expect(canMate(held, him, LUNA, 4, NOW)).toBe(true)
  expect(canMate(held, LUNA, him, 3, NOW)).toBe(false)
  expect(canMate(held, LUNA, her, 10, NOW)).toBe(false)
  const sterile = { cats: held.cats.map(cat => (cat.id === him ? { ...cat, genome: { ...cat.genome, k: 'XXY' as const } } : cat)) }
  expect(canMate(sterile, LUNA, him, 10, NOW)).toBe(false)

  let after = held
  for (let seed = 1; after.cats.length === held.cats.length; seed += 1) after = mate(held, him, LUNA, NOW, rngFrom(seed))
  const born = after.cats.slice(held.cats.length)
  expect(born.length <= MOST_BORN).toBe(true)
  expect(born.every(cat => cat.dam === LUNA && cat.sire === him && cat.generation === 1)).toBe(true)
  // Due in most of a day, and no second litter until she has rested.
  expect(kittensOf(after, LUNA, NOW).length).toBe(0)
  expect(isExpecting(after, LUNA, NOW)).toBe(true)
  expect(familyText(after, LUNA, NOW)).toContain('expecting')
  expect(kittensOf(after, LUNA, NOW + EXPECTING_FOR).length).toBe(born.length)
  expect(canMate(after, LUNA, him, 10, NOW + EXPECTING_FOR + 2 * DAY)).toBe(false)
  expect(canMate(after, LUNA, him, 10, NOW + EXPECTING_FOR + 3 * DAY)).toBe(true)

  let full = after
  for (let i = 0; i < 40; i += 1) full = mate(full, LUNA, him, NOW, rngFrom(i))
  expect(full.cats.filter(cat => cat.home === null).length).toBe(MOST_WAITING)
  expect(canMate(full, LUNA, him, 10, NOW + 30 * DAY)).toBe(false)
})

// Only founders, so that no kitten is on hand.
const strangers = (homes: string[]): Cattery => ({
  cats: homes.reduce<Resident[]>((cats, home) => [...cats, newFounder(cats, home)], []),
})

test('a new project gets a waiting kitten first, and a second session a stranger', () => {
  const held = town()
  let after = held
  for (let seed = 1; after.cats.length === held.cats.length; seed += 1) after = mate(held, male(held), LUNA, NOW, rngFrom(seed))
  const eldest = after.cats.filter(cat => cat.home === null).map(cat => cat.id).sort()[0]
  const later = NOW + EXPECTING_FOR + DAY
  const moved = settle(after, 'brand-new#0', later, rngFrom(5))
  expect(moved.cat.id).toBe(eldest)
  expect(moved.cat.home).toBe('brand-new#0')
  expect(moved.cattery.cats.length).toBe(after.cats.length)
  expect(cardOf(moved.cat, later).isSmall).toBe(true)
  expect(cardOf(moved.cat, NOW + EXPECTING_FOR + GROWN_AT).isSmall).toBe(false)
  expect(settle(after, 'brand-new#1', later, rngFrom(5)).cat.id).toBe('founder:brand-new#1')
  expect(familyText(moved.cattery, LUNA, later)).toContain('lives in brand-new, still small')
  expect(familyText(moved.cattery, moved.cat.id, later)).toContain('Child of Luna')
})

test('with none waiting, two cats have one for the occasion', () => {
  const held = strangers(['ai#0', ...HOMES])
  const him = male(held)
  const fond = (a: string, b: string) => ([a, b].includes(LUNA) && [a, b].includes(him) ? 5 : 0)
  const { cat, cattery } = settle(held, 'brand-new#0', NOW, rngFrom(5), fond)
  expect([cat.dam, cat.sire, cat.home, cat.born]).toEqual([LUNA, him, 'brand-new#0', NOW])
  expect(cardOf(cat, NOW).isSmall).toBe(true)
  // She needs a rest, so the next one has another mother.
  const next = settle(cattery, 'newer#0', NOW, rngFrom(5), fond).cat
  expect(next.dam === null || next.dam === LUNA).toBe(false)

  // Nobody to pair off: Luna alone, two females, rivals, or a kitten and her father.
  const alone = strangers(['ai#0'])
  expect(settle(alone, 'x#0', NOW, rngFrom(5)).cat.dam).toBe(null)
  const pair = { cats: held.cats.filter(one => one.id === LUNA || one.id === him) }
  expect(settle(pair, 'x#0', NOW, rngFrom(5)).cat.dam).toBe(LUNA)
  expect(settle(pair, 'x#0', NOW, rngFrom(5), () => -4).cat.dam).toBe(null)
  const daughter = { ...pair.cats[0]!, id: 'd', name: 'D', dam: LUNA, sire: him, generation: 1, born: 1, home: 'd#0' }
  const kin = { cats: [...pair.cats.map(one => (one.id === LUNA ? { ...one, home: null } : one)), daughter] }
  expect(settle(kin, 'x#0', NOW, rngFrom(5)).cat.dam).toBe(null)
  expect(settle(held, 'ai#0', NOW, rngFrom(5)).cat.id).toBe(LUNA)
})

test('a stranger is of the sex that is missing', () => {
  const luna = newFounder([], 'ai#0')
  for (const home of HOMES) {
    const him = newFounder([luna], home)
    expect(sexOf(him.genome)).toBe('male')
    expect(sexOf(newFounder([him], 'other#0').genome)).toBe('female')
    // So the project after that gets a kitten.
    expect(settle({ cats: [luna, him] }, 'third#0', NOW, rngFrom(5)).cat.dam).toBe(LUNA)
  }
  // With both about, it is left to chance.
  const both = [luna, newFounder([luna], 'x#0')]
  expect(new Set(HOMES.map(home => sexOf(newFounder(both, home).genome))).size).toBe(2)
})

test('a cat met before there were genes keeps its name and temper', () => {
  // As the first version had them.
  const was: [string, string, string][] = [['website#0', 'Socks', 'thief'], ['sims#0', 'Tofu', 'grump'], ['api#2', 'Pickles', 'shy'], ['ai#1', 'Domino', 'shy'], ['quarterly-reporting#0', 'Moss', 'thief']]
  for (const [home, name, temper] of was) {
    const { cat } = settle(settle(EMPTY, 'ai#0', NOW, rngFrom(5)).cattery, home, NOW, rngFrom(5))
    expect([cat.name, cat.temper]).toEqual([name, temper])
  }
})

test('names: one word, not taken, and the cat must be born', () => {
  const held = town()
  const renamed = rename(held, 'luna', 'Moonpie', NOW)
  expect(typeof renamed === 'string' ? renamed : renamed.cats[0]?.name).toBe('Moonpie')
  for (const [from, to] of [['Nobody', 'Bob'], ['Luna', 'two words'], ['Luna', '<b>'], ['Luna', held.cats[1]?.name ?? '']]) {
    expect(typeof rename(held, from ?? '', to ?? '', NOW)).toBe('string')
  }
})

test('coats as drawn: stripes, tortie, white, points and odd eyes', () => {
  const plain: Genome = {
    a: [0, 0], b: [0, 0], d: [0, 0], mc: [0, 0], ti: [1, 1], w: [2, 2], c: [0, 0], i: [1, 1], l: [0, 0],
    spot: 0, k: 'XX', x: [1, 1],
  }
  const fur = (more: Partial<Genome>, roll = 0.99) => furOf(phenotypeOf({ ...plain, ...more }, roll))
  expect(fur({}).stripe === null).toBe(false)
  expect(fur({ a: [1, 1] }).stripe).toBe(null)
  expect(fur({ ti: [0, 1] }).stripe).toBe(null)
  const tortie = fur({ x: [0, 1] })
  expect(tortie.ears[0] === tortie.ears[1]).toBe(false)
  const calico = fur({ x: [0, 1], w: [1, 2], spot: 5 })
  expect(calico.body[0]).toBe('#D5D9E0')
  expect(calico.ears).toEqual(tortie.ears)
  const point = fur({ a: [1, 1], c: [2, 2] })
  expect(point.ears[0] === point.face[0]).toBe(false)
  const odd = fur({ w: [0, 2] }, 0.4)
  expect(odd.eyes[0] === odd.eyes[1]).toBe(false)
})

test('the one in two thousand is announced', () => {
  const held = town()
  const cats = held.cats.map(cat => (cat.id === male(held)
    ? { ...cat, genome: { ...cat.genome, k: 'XXY' as const, x: [0, 1] as [number, number], w: [1, 1] as [number, number], c: [0, 0] as [number, number], spot: 6 } }
    : cat))
  const him = cats.find(cat => isMarvel(cat))
  expect(him).toBeDefined()
  expect(familyText({ cats }, him?.id ?? '', NOW)).toContain('MALE CALICO')
})

// From the C# engine itself: seed 42, cats 0 to 2.
test('founders match Catopia, gene for gene', () => {
  const rng = rngFrom(42)
  const lines = [0, 1, 2].map(() => {
    const g = founder(rng)
    const genes = [g.a, g.b, g.d, g.mc, g.ti, g.w, g.c, g.i, g.l].map(pair => pair.join('')).join(' ')
    return `${genes} ${g.spot} ${g.k} ${g.x.join('')}|${coatName(phenotypeOf(g))}`
  })
  expect(lines).toEqual([
    '10 01 10 11 10 12 20 01 01 8 XX 11|black silver ticked tabby and white',
    '00 22 01 00 00 22 00 11 11 10 XX 11|cinnamon ticked tabby longhair',
    '01 00 10 00 01 22 00 01 10 2 XY 00|red silver ticked tabby',
  ])
})

const done = (result: Cattery | string): Cattery => {
  if (typeof result === 'string') throw new Error(result)
  return result
}

test('adoption: she moves in, he goes to the rescue, and nobody is lost', () => {
  const held = strangers(['ai#0', 'web#0', 'old#0'])
  const [, web, old] = held.cats as [Resident, Resident, Resident]
  const after = done(adopt(held, old.name.toUpperCase(), 'web#0', [web.id], NOW))
  expect(after.cats.length).toBe(3)
  expect(after.cats.find(cat => cat.id === old.id)).toEqual({ ...old, home: 'web#0' })
  expect(after.cats.find(cat => cat.id === web.id)).toEqual({ ...web, home: null, from: 'web#0' })
  expect(settle(after, 'web#0', NOW, rngFrom(5)).cat.id).toBe(old.id)
  expect(rescueText(after, [LUNA, old.id], 'web#0', NOW)).toContain('At the rescue')

  // A cat at the rescue is not handed to the next new project, nor counted as a waiting kitten.
  const next = settle(after, 'new#0', NOW, rngFrom(5))
  expect(next.cat.id === web.id).toBe(false)
  // The home left behind gets another cat, who is not mistaken for the first.
  const alone = { cats: after.cats.filter(cat => cat.id !== LUNA) }
  const stranger = newFounder(alone.cats, 'old#0')
  expect(stranger.id).toBe('founder:old#0~2')
  expect(alone.cats.some(cat => cat.name === stranger.name)).toBe(false)

  const back = done(adopt(after, web.name, 'web#0', [old.id], NOW))
  expect(back.cats.find(cat => cat.id === web.id)).toEqual(web)
  expect(back.cats.find(cat => cat.id === old.id)?.from).toBe('web#0')
})

test('adoption: who cannot be adopted, and why', () => {
  const held = strangers(['ai#0', 'web#0', 'old#0'])
  const [, web, old] = held.cats as [Resident, Resident, Resident]
  const unborn = { ...old, id: 'k', name: 'Soon', dam: LUNA, home: null, born: NOW + DAY }
  const why = (name: string, home = 'web#0', busy: string[] = []) => adopt({ cats: [...held.cats, unborn] }, name, home, busy, NOW)
  expect(why('Nobody')).toBe('There is no cat called Nobody.')
  expect(why('Soon')).toBe('There is no cat called Soon.')
  expect(why(web.name)).toBe(`${web.name} lives here already.`)
  expect(why('Luna')).toBe('Luna is not up for adoption.')
  expect(why(old.name, 'ai#0')).toContain('Luna lives here, and stays.')
  expect(why(old.name, 'web#0', [old.id])).toContain('busy in another open session')
})

test('the rescue lists every cat who is in no open session, once', () => {
  const held = strangers(['ai#0', 'web#0', 'old#0', 'nap#0'])
  const [, web, old, nap] = held.cats as [Resident, Resident, Resident, Resident]
  expect(rescueText(held, held.cats.map(cat => cat.id), 'web#0', NOW)).toContain('is empty')
  const kitten = { ...old, id: 'k', name: 'Tiny', dam: LUNA, sire: old.id, home: null, born: NOW - DAY }
  let all: Cattery = { cats: [...held.cats, kitten, { ...kitten, id: 'u', name: 'Unborn', born: NOW + DAY }] }
  all = touch(touch(all, old.id, NOW - 120 * DAY), nap.id, NOW - 2 * DAY)
  const text = rescueText(all, [web.id], 'web#0', NOW)
  const at = (word: string) => text.indexOf(word)
  expect(text).toContain('4 cats')
  expect(text).toContain('lives in old, seen 4 months ago')
  expect(text).toContain('lives in nap, seen 2 days ago')
  expect(text).toContain(`child of Luna and ${old.name}`)
  expect(at('Strays') < at(old.name) && at(old.name) < at('Kittens waiting')).toBe(true)
  expect(at('Tiny') < at('Asleep') && at('Asleep') < at(nap.name)).toBe(true)
  expect(text).not.toContain('Unborn')
  expect(text).not.toContain(`  ${web.name} `)
  expect(text).toContain(`/luna adopt ${old.name} brings`)
  expect(rescueText(all, [LUNA], 'ai#0', NOW)).toContain('Luna stays here')
})
