import { expect, test } from 'claude-code/testing'

import { COATS, catFor, projectName } from '../hooks/cats'
import { befriend, drift, feeling, pickEvent } from '../hooks/social'
import { endsWithQuestion, isVisiting, newsLine, visitorsOf } from '../hooks/visits'
import type { Need, Presence } from '../types'

const NOW = 10_000_000
const one = (id: string, more: Partial<Presence> = {}): Presence => ({
  id, project: id, litter: 0, cat: catFor(id, 0), need: null, needSince: 0, needId: `${id}-1`,
  typedAt: 0, beat: NOW, isFree: true, room: 3, shooed: [], guest: null, ...more,
})
const host = (more: Partial<Presence> = {}) => one('host', { typedAt: NOW, ...more })
const waiting = (id: string, need: Need, seconds: number, more: Partial<Presence> = {}) =>
  one(id, { need, needSince: NOW - seconds * 1000, ...more })
const stage = (need: Need, seconds: number) =>
  visitorsOf([host(), waiting('web', need, seconds)], NOW)[0]?.stage

test('cats: Luna lives in ai, and every project keeps its cat', () => {
  expect(catFor('ai', 0)).toEqual({ name: 'Luna', coat: 'orange', temper: 'bold' })
  expect(catFor('website', 0)).toEqual(catFor('website', 0))
  for (const project of ['ai', 'website', 'api', 'notes']) {
    expect(catFor(project, 1).coat).toBe(catFor(project, 0).coat)
    expect(catFor(project, 1).name === catFor(project, 0).name).toBe(false)
  }
  for (let i = 0; i < 200; i += 1) {
    const cat = catFor(`project-${i}`, i % 3)
    expect(cat.name === 'Luna').toBe(false)
    expect(COATS[cat.coat]).toBeDefined()
  }
  const coats = new Set(Array.from({ length: 50 }, (_, i) => catFor(`p${i}`, 0).coat))
  expect(coats.size).toBe(5)
  expect(projectName('/Users/me/repos/web site')).toBe('web site')
  expect(projectName('/')).toBe('home')
})

test('news: each need escalates on its own clock', () => {
  for (const need of ['permission', 'question'] as const) {
    expect(stage(need, 29)).toBeUndefined()
    expect(stage(need, 30)).toBe('sit')
    expect(stage(need, 90)).toBe('tap')
    expect(stage(need, 180)).toBe('yowl')
  }
  expect(stage('asked', 119)).toBeUndefined()
  expect(stage('asked', 120)).toBe('sit')
  expect(stage('asked', 420)).toBe('tap')
  expect(stage('asked', 90_000)).toBe('tap')
  expect(stage('finished', 14)).toBeUndefined()
  expect(stage('finished', 15)).toBe('pass')
  expect(stage('finished', 60)).toBeUndefined()
  expect(stage(null, 999)).toBeUndefined()
})

test('news: who comes, and in what order', () => {
  const ids = (all: Presence[]) => visitorsOf(all, NOW).map(visit => visit.from.id)
  const many = [
    host(), waiting('asked', 'asked', 9000), waiting('late', 'permission', 40),
    waiting('early', 'question', 400), waiting('third', 'permission', 35),
  ]
  expect(ids(many)).toEqual(['early', 'late', 'third'])
  expect(ids([host({ room: 1 }), ...many.slice(1)])).toEqual(['early'])
  expect(ids([host({ room: 0 }), ...many.slice(1)])).toEqual([])
  // Never to itself: the one typed in last is the host, need or no need.
  expect(ids([waiting('web', 'permission', 99, { typedAt: NOW }), one('b')])).toEqual([])
  expect(ids([host({ shooed: ['web-1'] }), waiting('web', 'permission', 99)])).toEqual([])
  // A session that was killed stops visiting, and stops hosting.
  expect(ids([host(), waiting('web', 'permission', 99, { beat: NOW - 30_000 })])).toEqual([])
  expect(ids([host({ beat: NOW - 30_000 }), waiting('web', 'permission', 99)])).toEqual([])

  const all = [host(), waiting('web', 'permission', 99)]
  expect(isVisiting(all, 'web', NOW)).toBe(true)
  expect(isVisiting(all, 'host', NOW)).toBe(false)
  expect(isVisiting([host({ guest: 'pal' }), one('pal')], 'pal', NOW)).toBe(true)
})

test('news: what counts as asking, and what she says', () => {
  for (const yes of ['Want me to push?', 'Done.\n\nShall I **merge it?**', 'Ready? 🐈', 'A.\nOk?\n']) {
    expect(endsWithQuestion(yes)).toBe(true)
  }
  for (const no of ['', 'Done.', 'Why? Because.', 'Is it?\n\nIt is.']) {
    expect(endsWithQuestion(no)).toBe(false)
  }
  const [visit] = visitorsOf([host(), waiting('web', 'permission', 30)], NOW)
  expect(visit && newsLine(visit)).toBe('web needs a yes or no.')
})

test('friendships: moods, limits and fading', () => {
  const guest = catFor('website', 0)
  const events = (score: number) =>
    new Set(Array.from({ length: 100 }, (_, i) => pickEvent(guest, score, i / 100)))
  expect([...events(8)].some(event => ['hiss', 'theft', 'spot'].includes(event))).toBe(false)
  expect([...events(-8)].sort()).toEqual(['hiss', 'spot', 'theft'])
  expect(events(0).size).toBe(6)
  expect(befriend(10, 'nap')).toBe(10)
  expect(befriend(-9, 'theft')).toBe(-10)
  expect(drift(5, 2.9)).toBe(3)
  expect(drift(-5, 2)).toBe(-3)
  expect(drift(2, 40)).toBe(0)
  expect(feeling(4)).toBe('friends')
  expect(feeling(-4)).toBe('rivals')
})
