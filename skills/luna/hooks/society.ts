import { atom, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'

import type { Cat, Guest, Need, Presence, SocialEvent } from '../types'
import { STROLL_WIDTH } from './cat'
import { catFor, projectName } from './cats'
import { SOCIAL_LINES, befriend, feeling, pairOf, pickEvent, scoreNow } from './social'
import type { Friendship } from './social'
import { MOST_VISITORS, alive, hostOf, isVisiting, newsLine, visitorsOf } from './visits'

export type Mode = 'on' | 'news' | 'off'
type Asking = { kind: 'permission' | 'question'; since: number }
type Walker = { guest: Guest; goal: number; isLeaving: boolean; needId: string }

// What the host's own cat should do about it all.
export type Effects = { isYowling: boolean; event: SocialEvent | null }

const PREFIX = 'session:'
const BEAT_EVERY = 10_000
const FORGET_AFTER = 60 * 60_000
const PACE = 200
const STEP_IN = 4
const STEP_OUT = 6
const PLAY_LASTS = 25_000
const AT_PLAY_AFTER_QUIET = 60_000
const PLAY_WINDOW = 20 * 60_000

const cat = atom({ plugin: 'luna', key: 'cat' } as const, catFor('ai', 0))
const guests = atom({ plugin: 'luna', key: 'guests' } as const, [])
const isOutVisiting = atom({ plugin: 'luna', key: 'isOutVisiting' } as const, false)

let me: Presence | undefined
let others: Presence[] = []
let mode: Mode = 'on'
let isOut = false
let count = 0
const asking = new Map<string, Asking>()
let resting: { need: 'asked' | 'finished' | null; since: number } = { need: null, since: 0 }

let walkers: Walker[] = []
let pace: Timer | undefined
let floor = 0
let nextPlay = 0
let playEnds = 0
let lastPlaymate = ''
let yowled = ''

export const slotRight = (index: number): number => index * STROLL_WIDTH

export const roomFor = (columns: number, rows: number): number =>
  rows < 7 ? 0 : Math.max(0, Math.min(MOST_VISITORS, Math.floor(columns / STROLL_WIDTH)))

// Luna keeps the plain keys that she had before there were others.
export const keyOf = (what: string, cat: Cat | undefined = me?.cat): string =>
  cat === undefined || cat.name === 'Luna' ? what : `${what}:${cat.name}`

export const myCat = (): Cat => me?.cat ?? catFor('ai', 0)
export const hasGuests = (): boolean => walkers.length > 0
export const currentMode = (): Mode => mode

async function publish($: EngineInterface) {
  if (me === undefined) return
  me.beat = await $.clock.now()
  await $.store.set(PREFIX + me.id, me)
}

async function readAll($: EngineInterface, now: number) {
  const found: Presence[] = []
  for (const key of await $.store.keys()) {
    if (!key.startsWith(PREFIX) || key === PREFIX + me?.id) continue
    const one = (await $.store.get(key)) as Presence | undefined
    if (one === undefined) continue
    if (now - one.beat > FORGET_AFTER) await $.store.delete(key)
    else found.push(one)
  }
  others = found
}

const freeLitter = (now: number): number => {
  const taken = alive(others, now)
    .filter(one => one.project === me?.project && (me === undefined || one.id < me.id || one.litter !== me.litter))
    .map(one => one.litter)
  if (me !== undefined && !taken.includes(me.litter)) return me.litter
  let litter = 0
  while (taken.includes(litter)) litter += 1
  return litter
}

async function setLitter($: EngineInterface, litter: number) {
  if (me === undefined) return
  me.litter = litter
  me.cat = catFor(me.project, litter)
  const mine = me.cat
  await update($, cat, () => mine)
}

export async function join($: EngineInterface) {
  const now = await $.clock.now()
  const id = await $.session.id()
  const project = projectName(await $.session.root())
  me = {
    id, project, litter: 0, cat: catFor(project, 0), need: null, needSince: now, needId: '',
    typedAt: now, beat: now, isFree: true, room: 0, shooed: [], guest: null,
  }
  mode = ((await $.store.get('visits')) as Mode | undefined) ?? 'on'
  nextPlay = now + (10 + Math.random() * 15) * 60_000
  walkers = []
  await update($, guests, () => [])
  await update($, isOutVisiting, () => false)
  await readAll($, now)
  await setLitter($, freeLitter(now))
  await publish($)
}

export async function leave($: EngineInterface) {
  const id = me?.id
  me = undefined
  if (id !== undefined) await $.store.delete(PREFIX + id)
}

async function settleNeed($: EngineInterface) {
  if (me === undefined) return
  const first = [...asking.values()].sort((a, b) => a.since - b.since)[0]
  const need: Need = first?.kind ?? resting.need
  const since = first?.since ?? resting.since
  if (need === me.need && since === me.needSince) return
  count += 1
  me.need = need
  me.needSince = since
  me.needId = `${me.id}-${count}-${since}`
  await publish($)
}

export async function ask($: EngineInterface, key: string, kind: Asking['kind']) {
  asking.set(key, { kind, since: await $.clock.now() })
  await settleNeed($)
}

export async function answered($: EngineInterface, key: string) {
  if (asking.delete(key)) await settleNeed($)
}

export async function rest($: EngineInterface, need: 'asked' | 'finished' | null) {
  asking.clear()
  resting = { need, since: await $.clock.now() }
  await settleNeed($)
}

// The person is here: this session hosts, and its own cat comes home.
export async function typed($: EngineInterface) {
  if (me === undefined) return
  me.typedAt = await $.clock.now()
  await publish($)
}

export async function setMode($: EngineInterface, next: Mode) {
  mode = next
  await $.store.set('visits', next)
}

async function show($: EngineInterface) {
  await update($, guests, () => walkers.map(walker => ({ ...walker.guest })))
}

async function pacing($: EngineInterface) {
  let isMoving = false
  for (const walker of walkers) {
    const { guest } = walker
    const goal = walker.isLeaving ? floor : walker.goal
    if (guest.right === goal) continue
    const stride = walker.isLeaving ? STEP_OUT : STEP_IN
    guest.right =
      guest.right > goal ? Math.max(goal, guest.right - stride) : Math.min(goal, guest.right + stride)
    isMoving = true
  }
  walkers = walkers.filter(walker => !(walker.isLeaving && walker.guest.right >= floor))
  await show($)
  if (!isMoving) {
    pace?.cancel()
    pace = undefined
  }
}

function startPacing($: EngineInterface) {
  pace ??= $.clock.every(PACE, () => void pacing($).catch(() => undefined))
}

async function friendsMap($: EngineInterface) {
  return ((await $.store.get('friends')) as Record<string, Friendship> | undefined) ?? {}
}

async function feelAbout($: EngineInterface, other: Cat, event: SocialEvent | 'fed', now: number) {
  const held = await friendsMap($)
  const pair = pairOf(myCat().name, other.name)
  held[pair] = { score: befriend(scoreNow(held[pair], now), event), at: now }
  await $.store.set('friends', held)
}

async function steal($: EngineInterface, thief: Cat) {
  const mine = Number((await $.store.get(keyOf('treats'))) ?? 0)
  if (mine <= 0) return
  await $.store.set(keyOf('treats'), mine - 1)
  const theirs = Number((await $.store.get(keyOf('treats', thief))) ?? 0)
  await $.store.set(keyOf('treats', thief), theirs + 1)
}

async function startPlay($: EngineInterface, now: number): Promise<SocialEvent | null> {
  const free = alive(others, now).filter(one =>
    one.isFree && one.guest === null && (one.need === null || one.need === 'finished'))
  const fresh = free.filter(one => one.id !== lastPlaymate)
  const pool = fresh.length > 0 ? fresh : free
  const pal = pool[Math.floor(Math.random() * pool.length)]
  if (me === undefined || pal === undefined) return null
  const score = scoreNow((await friendsMap($))[pairOf(me.cat.name, pal.cat.name)], now)
  const event = pickEvent(pal.cat, score, Math.random())
  if (event === 'theft') await steal($, pal.cat)
  await feelAbout($, pal.cat, event, now)
  lastPlaymate = pal.id
  nextPlay = now + (45 + Math.random() * 30) * 60_000
  playEnds = now + PLAY_LASTS
  me.guest = pal.id
  const lines = SOCIAL_LINES[event]
  walkers.push({
    guest: {
      id: pal.id, cat: pal.cat, right: floor, pose: event === 'nap' ? 'nap' : event === 'hiss' ? 'hiss' : 'sit',
      line: `${pal.cat.name}: ${lines[Math.floor(Math.random() * lines.length)] ?? ''}`,
    },
    goal: slotRight(0), isLeaving: false, needId: '',
  })
  await publish($)
  startPacing($)
  return event
}

async function endPlay($: EngineInterface) {
  if (me === undefined || me.guest === null) return
  for (const walker of walkers) if (walker.needId === '') walker.isLeaving = true
  me.guest = null
  await publish($)
  startPacing($)
}

// Runs every two seconds: read the others, then see who should be here.
export async function meet(
  $: EngineInterface,
  here: { room: number; span: number; isFree: boolean; quietFor: number },
): Promise<Effects> {
  const effects: Effects = { isYowling: false, event: null }
  if (me === undefined) return effects
  const now = await $.clock.now()
  mode = ((await $.store.get('visits')) as Mode | undefined) ?? 'on'
  await readAll($, now)
  if (me === undefined) return effects
  floor = here.span
  const litter = freeLitter(now)
  const isRenamed = litter !== me.litter
  if (isRenamed) await setLitter($, litter)
  if (isRenamed || me.room !== here.room || me.isFree !== here.isFree || now - me.beat >= BEAT_EVERY) {
    me.room = here.room
    me.isFree = here.isFree
    await publish($)
  }

  const all = [...others, { ...me, beat: now }]
  const isGone = mode !== 'off' && isVisiting(all, me.id, now)
  if (isGone !== isOut) {
    isOut = isGone
    await update($, isOutVisiting, () => isGone)
  }

  const isHost = hostOf(all, now)?.id === me.id
  const visits = isHost && mode !== 'off' ? visitorsOf(all, now) : []
  const isPlayOver =
    !isHost || mode !== 'on' || visits.length > 0 || here.room === 0 || now >= playEnds ||
    !alive(others, now).some(one => one.id === me?.guest)
  if (me.guest !== null && isPlayOver) await endPlay($)

  for (const walker of walkers) {
    if (walker.needId === '') continue
    if (!visits.some(visit => visit.from.needId === walker.needId)) walker.isLeaving = true
  }
  visits.forEach((visit, index) => {
    const { from, stage } = visit
    let walker = walkers.find(one => one.needId === from.needId && !one.isLeaving)
    if (walker === undefined) {
      walker = {
        guest: { id: from.id, cat: from.cat, right: floor, pose: 'sit', line: '' },
        goal: 0, isLeaving: false, needId: from.needId,
      }
      walkers.push(walker)
    }
    walker.goal = slotRight(index)
    walker.guest.pose = stage === 'pass' ? 'sit' : stage
    walker.guest.line = `${from.cat.name}: ${newsLine(visit)}`
    if (stage === 'yowl' && yowled !== from.needId) {
      yowled = from.needId
      effects.isYowling = true
    }
  })

  const isGoodTime = here.isFree && here.quietFor >= AT_PLAY_AFTER_QUIET && here.quietFor < PLAY_WINDOW
  if (isHost && mode === 'on' && walkers.length === 0 && here.room > 0 && isGoodTime && now >= nextPlay) {
    effects.event = await startPlay($, now)
  }
  if (walkers.length > 0) startPacing($)
  return effects
}

export async function shoo($: EngineInterface, id: string) {
  if (me === undefined) return
  const walker = walkers.find(one => one.guest.id === id && !one.isLeaving)
  if (walker === undefined) return
  if (walker.needId === '') return endPlay($)
  walker.isLeaving = true
  me.shooed = [...me.shooed, walker.needId].slice(-20)
  await publish($)
  startPacing($)
}

// A treat is shared with whoever is here.
export async function share($: EngineInterface): Promise<string[]> {
  const now = await $.clock.now()
  const present = walkers.filter(walker => !walker.isLeaving).map(walker => walker.guest.cat)
  for (const cat of present) await feelAbout($, cat, 'fed', now)
  return present.map(cat => cat.name)
}

export async function describe($: EngineInterface): Promise<string> {
  const now = await $.clock.now()
  const mine = myCat()
  const held = await friendsMap($)
  const lines = alive(others, now).map(one => {
    const mood = feeling(scoreNow(held[pairOf(mine.name, one.cat.name)], now))
    return `  ${one.cat.name.padEnd(12)}${one.project.padEnd(22)}${one.cat.coat}, ${one.cat.temper}, ${mood}`
  })
  const top = `${mine.name} is ${mine.coat} and ${mine.temper}, and lives in ${me?.project ?? 'this project'}.`
  return lines.length === 0
    ? `${top}\nNo other cats are around. They live in your other open sessions.`
    : `${top}\nAlso around:\n${lines.join('\n')}`
}
