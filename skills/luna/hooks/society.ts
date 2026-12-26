import { atom, update } from 'claude-code'
import type { EngineInterface, Timer } from 'claude-code'

import type { Cat, Cattery, Guest, Need, Presence, SocialEvent } from '../types'
import { KITTEN_WIDTH, STROLL_WIDTH } from './cat'
import {
  EMPTY, LUNA, adopt, canMate, cardOf, familyText, hash, homeOf, isGrown, isMarvel, kittensOf, litterNamed, mate, newFounder, projectName, rename, rescueText, settle,
  touch,
} from './cattery'
import { rngFrom } from './genes'
import { SOCIAL_LINES, befriend, feeling, pairOf, pickEvent, scoreNow } from './social'
import type { Friendship } from './social'
import { MOST_VISITORS, alive, hostOf, isVisiting, newsLine, visitorsOf } from './visits'

export type Mode = 'on' | 'news' | 'off'
type Asking = { kind: 'permission' | 'question'; since: number }
type Walker = { guest: Guest; goal: number; isLeaving: boolean; needId: string }

// What the host's own cat should do about it all.
export type Effects = { isYowling: boolean; event: SocialEvent | null; news: string | null }

const PREFIX = 'session:'
const BEAT_EVERY = 10_000
const FORGET_AFTER = 60 * 60_000
const PACE = 200
const NOTE_SEEN_EVERY = 10 * 60_000
const DELIVERY = 'delivery'
const LONGEST_NAME = 24
const MOST_NAMES = 50
const DELIVERY_WAITS = 20_000
// With no room to walk in, her own cat is soon just there.
const HOMECOMING_WAITS = 6_000
const GOODBYE_LASTS = 16_000
const STEP_IN = 4
const STEP_OUT = 6
const PLAY_LASTS = 25_000
const AT_PLAY_AFTER_QUIET = 60_000
const PLAY_WINDOW = 20 * 60_000

const resident = atom({ plugin: 'luna', key: 'resident' } as const, null)
const guests = atom({ plugin: 'luna', key: 'visitors' } as const, [])
const kittens = atom({ plugin: 'luna', key: 'kittens' } as const, [])
// True until the cat who lives here has walked in, or been carried in.
const isArriving = atom({ plugin: 'luna', key: 'isArriving' } as const, false)
const isOutVisiting = atom({ plugin: 'luna', key: 'isOutVisiting' } as const, false)

let me: Presence | undefined
let title = ''
let others: Presence[] = []
let mode: Mode = 'on'
let isOut = false
let count = 0
const asking = new Map<string, Asking>()
let resting: { need: 'asked' | 'finished' | null; since: number } = { need: null, since: 0 }

let walkers: Walker[] = []
let pace: Timer | undefined
// Where cats come in, and where the patch by the prompt begins.
let floor = 0
let near = 0
let nextPlay = 0
let playEnds = 0
let lastPlaymate = ''
let yowled = ''
let litterShown = ''
// A kitten is carried in by its mother, who leaves. Any other cat walks in by itself, and stays.
type Delivery = { walker: Cat; kitten?: Cat; hello: string; since: number; stage: 'due' | 'coming' | 'staying'; leaveAt: number }
let delivery: Delivery | undefined
const MOVED_IN = 'I live here now? I live here now!'
let dice = rngFrom(0)
let seenAt = 0
let atHeel: string[] = []

// What a session's cat gets up to turns on these.
export const diceSeed = (id: string, now: number): number => hash(`${id} ${now}`)

export const slotRight = (index: number): number => index * STROLL_WIDTH

export const roomFor = (columns: number, rows: number): number =>
  rows < 7 ? 0 : Math.max(0, Math.min(MOST_VISITORS, Math.floor(columns / STROLL_WIDTH)))

// Luna keeps the plain keys that she had before there were others.
export const keyOf = (what: string, cat: Cat | undefined = me?.cat): string =>
  cat === undefined || cat.id === LUNA ? what : `${what}:${cat.id}`

const SOMECAT = cardOf(newFounder([], 'ai#0'))
export const myCat = (): Cat => me?.cat ?? SOMECAT
export const kittenNames = (): readonly string[] => atHeel
// Whether Claude's last word was a question.
export const didClaudeAsk = (): boolean => me?.need === 'asked'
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
    // One without fur is from a version without genes, until its session restarts.
    else if (one.cat?.fur !== undefined) found.push(one)
  }
  others = found
}

// Of two sessions that want the same cat, one named after it has it, then the one open longer. Ids are random, so
// they only settle a tie. A record without a time is from an older version, so it was first.
const wasFirst = (one: Presence, other: Presence): boolean => {
  if ((one.isNamed === true) !== (other.isNamed === true)) return one.isNamed === true
  const [a, b] = [one.joined ?? 0, other.joined ?? 0]
  return a === b ? one.id < other.id : a < b
}

const freeLitter = (now: number): number => {
  const taken = alive(others, now)
    .filter(one => one.project === me?.project && (me === undefined || wasFirst(one, me) || one.litter !== me.litter))
    .map(one => one.litter)
  if (me?.isNamed === true && !taken.includes(me.litter)) return me.litter
  let litter = 0
  while (taken.includes(litter)) litter += 1
  return litter
}

// Sessions share the cattery, so a change is made again if another got in first.
async function changeCattery($: EngineInterface, change: (held: Cattery) => Cattery): Promise<Cattery> {
  for (let tries = 0; tries < 8; tries += 1) {
    const { value, version } = await $.store.get('cattery', { isVersioned: true })
    const held = (value as Cattery | undefined) ?? EMPTY
    const next = change(held)
    if (next === held) return held
    const { isSet } = await $.store.set('cattery', next, { ifVersion: version })
    if (isSet) return next
  }
  return ((await $.store.get('cattery')) as Cattery | undefined) ?? EMPTY
}

// Nobody is home until the cat has come in.
async function awaitCat($: EngineInterface, walker: Cat, hello: string, kitten?: Cat) {
  walkers = walkers.filter(one => one.needId !== DELIVERY)
  delivery = {
    walker, hello, since: await $.clock.now(), stage: 'due', leaveAt: 0, ...(kitten === undefined ? {} : { kitten }),
  }
  await update($, isArriving, () => true)
}

// `isHere` is for a session that was open all along: its cat never left.
async function setLitter($: EngineInterface, litter: number, isHere = false) {
  if (me === undefined) return
  me.litter = litter
  const home = homeOf(me.project, litter)
  const now = await $.clock.now()
  const friends = await friendsMap($)
  const fondness = (a: string, b: string) => scoreNow(friends[pairOf(a, b)], now)
  let isNew = false
  const held = await changeCattery($, cattery => {
    isNew = !cattery.cats.some(cat => cat.home === home)
    const settled = settle(cattery, home, now, dice, fondness)
    return touch(settled.cattery, settled.cat.id, now)
  })
  seenAt = now
  const { cat } = settle(held, home, now, dice, fondness)
  const mine = cardOf(cat, now)
  me.cat = mine
  const mother = held.cats.find(one => one.id === cat.dam)
  if (isNew && mother !== undefined) await awaitCat($, cardOf(mother, now), 'Mew? Is this home?', mine)
  else if (!isHere) await awaitCat($, mine, isNew ? MOVED_IN : 'I am home!')
  await update($, resident, () => mine)
}

export async function join($: EngineInterface) {
  const now = await $.clock.now()
  const id = await $.session.id()
  dice = rngFrom(diceSeed(id, now))
  const project = projectName(await $.session.root())
  // A reload starts over, but the session was here all along.
  const before = (await $.store.get(PREFIX + id)) as Presence | undefined
  const wasHere = before !== undefined && alive([before], now).length > 0
  const joined = wasHere ? (before.joined ?? now) : now
  me = {
    id, project, joined, litter: 0, cat: SOMECAT, need: null, needSince: now, needId: '',
    typedAt: now, beat: now, isFree: true, room: 0, shooed: [], guest: null,
  }
  mode = ((await $.store.get('visits')) as Mode | undefined) ?? 'on'
  nextPlay = now + (10 + Math.random() * 15) * 60_000
  walkers = []
  litterShown = ''
  atHeel = []
  delivery = undefined
  await update($, isArriving, () => false)
  await update($, guests, () => [])
  await update($, kittens, () => [])
  await update($, isOutVisiting, () => false)
  await readAll($, now)
  title = ''
  if (wasHere) {
    me.litter = before.litter
    if (before.name !== undefined) me.name = before.name
    if (before.isNamed === true) me.isNamed = true
  }
  await setLitter($, freeLitter(now), wasHere)
  await publish($)
}

const clean = (text: string): string => {
  const plain = text.replace(/[\s\p{C}]+/gu, ' ').trim()
  return plain.length > LONGEST_NAME ? `${plain.slice(0, LONGEST_NAME - 1)}…` : plain
}

// The session has a name. If a cat of this project has the same one, it comes here, and a
// session that had it gets another. Other sessions are told only a name the person typed:
// one that Claude made up may say what the conversation is about.
export async function called($: EngineInterface, name: string, isTyped: boolean): Promise<void> {
  if (me === undefined || name.trim() === '' || (name === title && !isTyped)) return
  title = name
  const names = ((await $.store.get('names')) as Record<string, string> | undefined) ?? {}
  const label = clean(name)
  if (isTyped) {
    me.name = label
    const { [me.id]: _, ...rest } = names
    await $.store.set('names', Object.fromEntries([...Object.entries(rest), [me.id, label]].slice(-MOST_NAMES)))
  } else if (names[me.id] === label) me.name = label
  else delete me.name

  const now = await $.clock.now()
  await readAll($, now)
  const held = ((await $.store.get('cattery')) as Cattery | undefined) ?? EMPTY
  const litter = litterNamed(held, me.project, name)
  if (litter !== undefined) {
    const isElsewhere = litter !== me.litter
    if (isElsewhere) {
      await endPlay($)
      for (const walker of walkers) walker.isLeaving = true
      if (walkers.length > 0) startPacing($)
    }
    me.litter = litter
    me.isNamed = true
    // Another session may be named after it too, and have been first.
    const free = freeLitter(now)
    if (free !== litter) me.isNamed = false
    if (isElsewhere) await setLitter($, free)
  }
  await publish($)
}

export async function leave($: EngineInterface) {
  if (me === undefined) return
  const { id, cat } = me
  me = undefined
  await $.store.delete(PREFIX + id)
  const now = await $.clock.now()
  await changeCattery($, held => touch(held, cat.id, now))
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
    if (guest.right === goal) {
      delete guest.heading
      continue
    }
    guest.heading = guest.right > goal ? 'right' : 'left'
    const isFar = guest.right > near
    const usual = guest.carrying !== undefined && !isFar ? 1 : walker.isLeaving ? STEP_OUT : STEP_IN
    const stride = isFar ? Math.max(usual, Math.ceil(floor / 40)) : usual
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
  const pair = pairOf(myCat().id, other.id)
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
  const score = scoreNow((await friendsMap($))[pairOf(me.cat.id, pal.cat.id)], now)
  const event = pickEvent(pal.cat, score, dice.next())
  if (event === 'theft') await steal($, pal.cat)
  await feelAbout($, pal.cat, event, now)
  if (event === 'nap' && dice.next() < 0.5) {
    const ours = me.cat.id
    const closer = befriend(score, event)
    await changeCattery($, held =>
      canMate(held, ours, pal.cat.id, closer, now) ? mate(held, ours, pal.cat.id, now, dice) : held)
  }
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

// Shows my cat's kittens, keeps up with new names, and tells of a birth once.
async function tendKittens($: EngineInterface, now: number): Promise<string | null> {
  if (me === undefined) return null
  const held = ((await $.store.get('cattery')) as Cattery | undefined) ?? EMPTY
  const mine = held.cats.find(cat => cat.id === me?.cat.id)
  if (mine !== undefined && (mine.name !== me.cat.name || isGrown(mine, now) === me.cat.isSmall)) {
    const card = cardOf(mine, now)
    me.cat = card
    await update($, resident, () => card)
    await publish($)
  }
  const young = kittensOf(held, me.cat.id, now)
  const small = young.filter(cat => !isGrown(cat, now))
  const shown = small.map(cat => `${cat.id}${cat.name}`).join()
  if (shown === litterShown) return null
  litterShown = shown
  const cards = small.slice(0, 3).map(cat => cardOf(cat, now))
  atHeel = cards.map(card => card.name)
  await update($, kittens, () => cards)
  const key = keyOf('told')
  const told = ((await $.store.get(key)) as string[] | undefined) ?? []
  const fresh = young.filter(cat => !told.includes(cat.id))
  if (fresh.length === 0) return null
  await $.store.set(key, young.map(cat => cat.id))
  const names = fresh.map(cat => cat.name).join(' and ')
  return fresh.some(isMarvel) ? `${names}! And one is a MALE CALICO!` : `Kittens! Meet ${names}.`
}

// The mother walks in with a kitten, sets it down, says goodbye and goes.
async function deliver($: EngineInterface, now: number, room: number): Promise<string | null> {
  if (delivery === undefined) return null
  const { walker: comer, kitten, hello } = delivery
  const walker = walkers.find(one => one.needId === DELIVERY)
  if (delivery.stage === 'due') {
    // Coming home is not a visit.
    if ((mode !== 'off' || kitten === undefined) && room > 0) {
      walkers.push({
        guest: {
          id: DELIVERY, cat: comer, right: floor, pose: 'right', line: '',
          ...(kitten === undefined ? {} : { carrying: kitten }),
        },
        goal: kitten === undefined ? 0 : KITTEN_WIDTH, isLeaving: false, needId: DELIVERY,
      })
      delivery.stage = 'coming'
      startPacing($)
    } else if ((mode === 'off' && kitten !== undefined) || now - delivery.since >= (kitten === undefined ? HOMECOMING_WAITS : DELIVERY_WAITS)) {
      delivery = undefined
      await update($, isArriving, () => false)
      return hello
    }
    return null
  }
  const isGone = walker === undefined || walker.isLeaving
  if (delivery.stage === 'coming' && (isGone || walker.guest.right <= walker.goal)) {
    delivery.stage = 'staying'
    delivery.leaveAt = now + GOODBYE_LASTS
    if (kitten === undefined) {
      delivery = undefined
      // Gone from the walk before she is home, or she would be seen twice.
      walkers = walkers.filter(one => one !== walker)
      await show($)
      await update($, isArriving, () => false)
      return hello
    }
    await update($, isArriving, () => false)
    if (walker !== undefined) {
      delete walker.guest.carrying
      walker.guest.pose = 'sit'
      walker.guest.line = `${comer.name}: This is ${kitten.name}. Be kind to ${kitten.sex === 'male' ? 'him' : 'her'}.`
      await show($)
    }
  }
  if (delivery.stage === 'staying' && (isGone || now >= delivery.leaveAt)) {
    delivery = undefined
    if (walker !== undefined) {
      walker.isLeaving = true
      walker.guest.pose = 'left'
      walker.guest.line = ''
      startPacing($)
    }
    return hello
  }
  return null
}

// Runs every two seconds: read the others, then see who should be here.
export async function meet(
  $: EngineInterface,
  here: { room: number; span: number; reach: number; isFree: boolean; quietFor: number },
): Promise<Effects> {
  const effects: Effects = { isYowling: false, event: null, news: null }
  if (me === undefined) return effects
  const now = await $.clock.now()
  mode = ((await $.store.get('visits')) as Mode | undefined) ?? 'on'
  await readAll($, now)
  if (me === undefined) return effects
  floor = here.reach
  near = here.span
  const litter = freeLitter(now)
  const isRenamed = litter !== me.litter
  if (isRenamed) await setLitter($, litter)
  if (isRenamed || me.room !== here.room || me.isFree !== here.isFree || now - me.beat >= BEAT_EVERY) {
    me.room = here.room
    me.isFree = here.isFree
    await publish($)
  }
  if (now - seenAt >= NOTE_SEEN_EVERY) {
    seenAt = now
    const mine = me.cat.id
    await changeCattery($, held => touch(held, mine, now))
  }

  effects.news = (await deliver($, now, here.room)) ?? (await tendKittens($, now))

  const all = [...others, { ...me, beat: now }]
  const isGone = mode !== 'off' && isVisiting(all, me.id, now)
  if (isGone !== isOut) {
    isOut = isGone
    await update($, isOutVisiting, () => isGone)
  }

  const isHost = hostOf(all, now)?.id === me.id
  // News waits until a mother has gone.
  const visits = isHost && mode !== 'off' && delivery === undefined ? visitorsOf(all, now) : []
  const isPlayOver =
    !isHost || mode !== 'on' || visits.length > 0 || here.room === 0 || now >= playEnds ||
    !alive(others, now).some(one => one.id === me?.guest)
  if (me.guest !== null && isPlayOver) await endPlay($)

  for (const walker of walkers) {
    if (walker.needId === '' || walker.needId === DELIVERY) continue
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
  if (walker.needId === DELIVERY) return startPacing($)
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
    const mood = feeling(scoreNow(held[pairOf(mine.id, one.cat.id)], now))
    return `  ${one.cat.name.padEnd(13)}${(one.name ?? one.project).padEnd(21)} ${mood}; ${one.cat.sex}, ${one.cat.temper}, ${one.cat.coat}`
  })
  const top = `${mine.name} lives in ${me?.project ?? 'this project'}: ${mine.sex}, ${mine.temper}, ${mine.coat}.`
  return lines.length === 0
    ? `${top}\nNo other cats are around. They live in your other open sessions.`
    : `${top}\nAlso around:\n${lines.join('\n')}`
}

export async function family($: EngineInterface): Promise<string> {
  const now = await $.clock.now()
  return familyText(((await $.store.get('cattery')) as Cattery | undefined) ?? EMPTY, myCat().id, now)
}

export async function nameCat($: EngineInterface, from: string, to: string): Promise<string> {
  const now = await $.clock.now()
  let problem = ''
  await changeCattery($, held => {
    const next = rename(held, from, to, now)
    problem = typeof next === 'string' ? next : ''
    return typeof next === 'string' ? held : next
  })
  return problem === '' ? `${from} is now ${to}.` : problem
}

const busyCats = (now: number): string[] =>
  [...alive(others, now).map(one => one.cat.id), ...(me === undefined ? [] : [me.cat.id])]

export async function rescue($: EngineInterface): Promise<string> {
  const now = await $.clock.now()
  await readAll($, now)
  const held = ((await $.store.get('cattery')) as Cattery | undefined) ?? EMPTY
  return rescueText(held, busyCats(now), homeOf(me?.project ?? '', me?.litter ?? 0), now)
}

// The adopted cat walks in and this session is its home from now on.
export async function bringHome($: EngineInterface, name: string): Promise<{ isDone: boolean; text: string }> {
  if (me === undefined) return { isDone: false, text: 'There is no room for a cat here.' }
  const now = await $.clock.now()
  await readAll($, now)
  const home = homeOf(me.project, me.litter)
  const before = me.cat.name
  let problem = ''
  await changeCattery($, held => {
    const next = adopt(held, name, home, busyCats(now), now)
    problem = typeof next === 'string' ? next : ''
    return typeof next === 'string' ? held : next
  })
  if (problem !== '') return { isDone: false, text: problem }
  await endPlay($)
  for (const walker of walkers) walker.isLeaving = true
  if (walkers.length > 0) startPacing($)
  await setLitter($, me.litter, true)
  await awaitCat($, me.cat, MOVED_IN)
  await publish($)
  return { isDone: true, text: `${me.cat.name} is moving in. ${before} is at the rescue, and can be adopted back.` }
}
