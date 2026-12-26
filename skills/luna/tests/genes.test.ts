import { expect, test } from 'claude-code/testing'

import {
  A, B, C, D, I, L, MC, O, TI, W, breed, coatName, expressed, founder, isCalico, isFertile, isTortie,
  kinshipIn, phenotypeOf, rngFrom, sexOf, showsTabby,
} from '../hooks/genes'
import type { Genome } from '../types'

// Catopia's own tests, with its seeds and bounds. The default is its wild type.
const cat = (more: Partial<Genome> = {}): Genome => ({
  a: [A.agouti, A.agouti], b: [B.black, B.black], d: [D.dense, D.dense], mc: [MC.mackerel, MC.mackerel],
  ti: [TI.plain, TI.plain], w: [W.none, W.none], c: [C.full, C.full], i: [I.plain, I.plain],
  l: [L.short, L.short], spot: 0, k: 'XX', x: [O.not, O.not], ...more,
})
const solid: Partial<Genome> = { a: [A.solid, A.solid] }
const dilute: Partial<Genome> = { d: [D.dilute, D.dilute] }
const orangeMale: Partial<Genome> = { k: 'XY', x: [O.orange, O.orange] }
const tortie: Partial<Genome> = { x: [O.orange, O.not] }
const spotted = (spot: number): Partial<Genome> => ({ w: [W.spotting, W.none], spot })
const look = (...more: Partial<Genome>[]) => phenotypeOf(cat(Object.assign({}, ...more)))
const name = (...more: Partial<Genome>[]) => coatName(look(...more))
const litters = (count: number, dam: Genome, sire: Genome, seed: number, kinship = 0) => {
  const rng = rngFrom(seed)
  return Array.from({ length: count }, () => breed(dam, sire, kinship, rng)).flat()
}
const within = (value: number, low: number, high: number) => {
  if (value < low || value > high) throw new Error(`${value} is not within ${low} to ${high}`)
}

test('the number generator is the published xoshiro256** over SplitMix64', () => {
  const same = [rngFrom(42), rngFrom(42)].map(rng => Array.from({ length: 50 }, () => rng.next()))
  expect(same[0]).toEqual(same[1])
  const rng = rngFrom(7)
  const all = Array.from({ length: 20_000 }, () => rng.next())
  within(Math.min(...all), 0, 0.01)
  within(Math.max(...all), 0.99, 1)
  within(all.reduce((sum, one) => sum + one, 0) / all.length, 0.49, 0.51)
})

test('coats: colors, dilution and orange', () => {
  expect(expressed([B.cinnamon, B.black])).toBe(B.black)
  expect(expressed([B.chocolate, B.cinnamon])).toBe(B.chocolate)
  expect(look(dilute).color).toBe('blue')
  expect(look(dilute, { b: [1, 1] }).color).toBe('lilac')
  expect(look(dilute, { b: [2, 2] }).color).toBe('fawn')
  expect(look({ d: [D.dense, D.dilute] }).color).toBe('black')
  expect(look(orangeMale).color).toBe('red')
  expect(look(orangeMale, dilute).color).toBe('cream')
  expect(look(tortie).isTortie).toBe(true)
  expect(look(tortie).color).toBe('black')
  expect(look(tortie).redSide).toBe('red')
  expect(showsTabby(look(solid))).toBe(false)
  expect(showsTabby(look(solid, orangeMale))).toBe(true)
})

test('coats: patterns, points, white and hair', () => {
  expect(look({ ti: [TI.ticked, TI.plain], mc: [MC.classic, MC.classic] }).pattern).toBe('ticked')
  expect(look({ mc: [MC.classic, MC.classic] }).pattern).toBe('classic')
  expect(look({ i: [I.silver, I.plain] }).isSilver).toBe(true)
  for (const [c, points, eyes] of [
    [[C.point, C.point], 'point', 'blue'], [[C.sepia, C.point], 'mink', 'aqua'],
    [[C.full, C.point], 'none', 'gold'], [[C.sepia, C.albino], 'sepia', 'gold'],
    [[C.sepia, C.sepia], 'sepia', 'gold'],
  ] as const) {
    expect(look({ c: [...c] }).points).toBe(points)
    expect(look({ c: [...c] }).eyes).toBe(eyes)
  }
  expect(look({ c: [C.albino, C.albino] }).isAlbino).toBe(true)
  expect(look({ c: [C.albino, C.albino] }).eyes).toBe('blue')
  expect(look({ w: [W.white, W.spotting], spot: 7 }).spotting).toBe(0)
  expect(look(spotted(6)).spotting).toBe(6)
  expect(look({ spot: 6 }).spotting).toBe(0)
  expect(isCalico(look(tortie, spotted(3)))).toBe(true)
  expect(isCalico(look(tortie, spotted(2)))).toBe(false)
  expect(look({ l: [L.short, L.long] }).isLonghair).toBe(false)
  expect(look({ l: [L.long, L.long] }).isLonghair).toBe(true)
  const white = cat({ w: [W.white, W.none] })
  expect([0.1, 0.4, 0.5].map(roll => phenotypeOf(white, roll).eyes)).toEqual(['blue', 'odd', 'gold'])
})

test('coats: the golden names', () => {
  expect(name(solid)).toBe('black')
  expect(name(dilute, { mc: [1, 1] })).toBe('blue classic tabby')
  expect(name(solid, { c: [C.point, C.point] })).toBe('seal point')
  expect(name(tortie, dilute, spotted(5))).toBe('dilute calico, mackerel')
  expect(name(solid, { i: [I.silver, I.plain] })).toBe('black smoke')
  expect(name(solid, orangeMale)).toBe('red mackerel tabby')
  expect(name(tortie)).toBe('tortoiseshell')
  expect(name(solid, spotted(5))).toBe('black and white')
  expect(name({ w: [W.white, W.none] })).toBe('white')
  expect(name({ i: [I.silver, I.plain], l: [L.long, L.long] })).toBe('black silver mackerel tabby longhair')
})

test('sex: XXY is a sterile male, and the only male tortie', () => {
  const xxy = cat({ k: 'XXY', x: [O.orange, O.not] })
  expect(sexOf(xxy)).toBe('male')
  expect(isFertile(xxy)).toBe(false)
  expect(isTortie(xxy)).toBe(true)
  expect(isTortie(cat(orangeMale))).toBe(false)
  const him = cat({ k: 'XY' })
  for (const [dam, sire] of [[him, him], [cat(), cat()], [cat(), xxy]] as const) {
    expect(() => breed(dam, sire, 0, rngFrom(1))).toThrow()
  }
})

test('founders: balanced sexes, never XXY, white uncommon', () => {
  const make = (seed: number, count: number) => {
    const rng = rngFrom(seed)
    return Array.from({ length: count }, () => founder(rng))
  }
  expect(make(5, 2000).some(one => one.k === 'XXY')).toBe(false)
  within(make(11, 4000).filter(one => sexOf(one) === 'female').length, 1800, 2200)
  within(make(13, 4000).filter(one => one.w.includes(W.white)).length, 250, 550)
})

test('litters: one allele from each parent, mother first', () => {
  const sire = cat({ k: 'XY', b: [B.cinnamon, B.cinnamon] })
  for (const one of litters(50, cat(), sire, 3)) expect(one.b).toEqual([B.black, B.cinnamon])
  expect(litters(20, cat(tortie), sire, 99)).toEqual(litters(20, cat(tortie), sire, 99))
})

test('litters: a tortie has orange sons half the time, and XXY is rare', () => {
  const born = litters(8000, cat(tortie), cat({ k: 'XY' }), 1234)
  const sons = born.filter(one => one.k === 'XY')
  within(sons.filter(one => one.x[0] === O.orange).length / sons.length, 0.45, 0.55)
  expect(sons.some(isTortie)).toBe(false)
  const xxy = born.filter(one => one.k === 'XXY')
  within(born.length, 20_001, 40_000)
  within(xxy.length, 1, 60)
  expect(xxy.every(isTortie)).toBe(true)
})

test('kin: Wright coefficients, and smaller inbred litters', () => {
  const kin = (id: string, dam: string | null, sire: string | null, generation: number) =>
    ({ id, dam, sire, generation })
  const between = kinshipIn([
    kin('dam', null, null, 0), kin('sire', null, null, 0), kin('dam2', null, null, 0),
    kin('sis', 'dam', 'sire', 1), kin('bro', 'dam', 'sire', 1), kin('half', 'dam2', 'sire', 1),
    kin('sis2', 'sis', 'bro', 2), kin('bro2', 'sis', 'bro', 2),
    kin('cousinA', 'sis', 'x', 2), kin('cousinB', 'y', 'bro', 2),
  ])
  expect(between('dam', 'sire')).toBe(0)
  expect(between('dam', 'sis')).toBe(0.25)
  expect(between('sis', 'bro')).toBe(0.25)
  expect(between('sis2', 'bro2')).toBe(0.375)
  expect(between('sis', 'half')).toBe(0.125)
  expect(between('cousinA', 'cousinB')).toBe(0.0625)
  const mean = (kinship: number) => litters(2000, cat(), cat({ k: 'XY' }), 5150, kinship).length / 2000
  within(mean(0), 3.3, 3.9)
  within(mean(0.25), 1.8, mean(0) - 0.8)
})
