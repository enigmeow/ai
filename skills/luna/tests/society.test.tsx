import { expect, mock, test } from 'claude-code/testing'

import { LUNA, cardOf, newFounder } from '../hooks/cattery'
import { rngFrom, sexOf } from '../hooks/genes'
import { pairOf, pickEvent } from '../hooks/social'
import { diceSeed } from '../hooks/society'
import type { Presence, Resident } from '../types'

const CELL = {
  plugin: 'luna',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'terminal',
  props: { maxColumns: 40, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const
const START = 1_000_000_000
const SECRET = 'xyzzy-secret'

const world = async ($: any, on: any, root = '/x/ai', stored: Record<string, unknown> = {}, start = START) => {
  const clock = mock.clock(on, { now: start })
  const db = new Map<string, any>(Object.entries(stored))
  const sounds: string[] = []
  const versions = new Map<string, number>()
  on('store.get', (_: any, e: any) => {
    const value = structuredClone(db.get(e.key))
    return (e.isVersioned ? { value, version: versions.get(e.key) ?? 0 } : { value }) as never
  })
  on('store.set', (_: any, e: any) => {
    const version = versions.get(e.key) ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== version) return { value: { isSet: false, version } } as never
    db.set(e.key, structuredClone(e.value))
    versions.set(e.key, version + 1)
    return { value: e.ifVersion === undefined ? undefined : { isSet: true, version: version + 1 } } as never
  })
  on('store.delete', (_: any, e: any) => (db.delete(e.key), { value: undefined }) as never)
  on('store.keys', () => ({ value: [...db.keys()] }) as never)
  on('audio.play', (_: any, e: any) => (sounds.push(JSON.stringify(e)), { value: undefined }) as never)
  on('session.id', () => ({ value: 'me' }) as never)
  on('session.root', () => ({ value: root }) as never)
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }) as never)
  on('session.end', (_: any, e: any) => ({ sessionId: e.sessionId }) as never)
  on('env.get', () => ({ value: undefined }) as never)
  on('command.register', (_: any, e: any) => ({ value: { command: e.name } }) as never)
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }) as never)
  on('turn.complete', (_: any, e: any) => ({ text: e.answer }) as never)
  on('model.complete', () => ({ value: { isAnswered: false, reason: 'aborted', usage: {} } }) as never)

  // Another session: beats on its own until it is killed.
  const other = (id: string, more: Partial<Presence> = {}) => {
    const one: Presence = {
      id, project: id, litter: 0, cat: cardOf(newFounder([], `${id}#0`)), need: null, needSince: 0, needId: `${id}-1`,
      typedAt: 0, beat: 0, isFree: true, room: 3, shooed: [], guest: null, ...more,
    }
    let isAlive = true
    return {
      one,
      beat: () => { if (isAlive) db.set(`session:${id}`, { ...one, beat: clock.now() }) },
      kill: () => { isAlive = false },
    }
  }
  const pals: ReturnType<typeof other>[] = []
  const pass = async (seconds: number) => {
    for (let i = 0; i < seconds; i += 2) {
      pals.forEach(pal => pal.beat())
      await clock.advance(2_000)
    }
  }
  const run = (args: string) => $.command.run({ command: 'luna', args } as never)
  const mine = () => db.get('session:me') as Presence
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  return { clock, db, sounds, other, pals, pass, run, mine }
}

test('a blocked session sends its cat, who escalates and leaves on the answer', async ($, on) => {
  const { clock, other, pals, pass, sounds } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
  const visitor = async () => (await ui.find({ key: 'guest-website' })) !== undefined
  const web = other('website', { need: 'permission', needSince: clock.now() })
  pals.push(web)

  await pass(28)
  expect(await visitor()).toBe(false)
  await pass(12)
  expect(await visitor()).toBe(true)
  expect(await says(/website needs a yes or no\./)).toBe(true)
  await pass(60)
  expect(await says(/tap tap/)).toBe(true)
  expect(sounds.length).toBe(0)
  await pass(100)
  expect(await says(/MROWW/)).toBe(true)
  await pass(60)
  expect(sounds.filter(one => one.includes('meow')).length).toBe(1)

  web.one.need = null
  await pass(8)
  expect(await visitor()).toBe(false)
  await ui.unmount()
})

test('three cats fit in the real space, and a long name still shows', async ($, on) => {
  const { clock, other, pals, pass, mine } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  const needSince = clock.now()
  for (const id of ['quarterly-reporting', 'api', 'notes', 'fourth']) {
    pals.push(other(id, { need: 'permission', needSince }))
  }
  await pass(100)
  expect(mine().room).toBe(3)
  const here = await Promise.all(['quarterly-reporting', 'api', 'notes', 'fourth'].map(async id =>
    (await ui.find({ key: `guest-${id}` })) !== undefined))
  expect(here.filter(Boolean).length).toBe(3)
  let hasSpoken = false
  for (let i = 0; i < 12 && !hasSpoken; i += 1) {
    await pass(2)
    hasSpoken = (await ui.find({ type: 'Text', text: /quarterly-reporting needs a yes or no/ })) !== undefined
  }
  expect(hasSpoken).toBe(true)
  await ui.unmount()
})

test('a visitor can be shooed, and leaves when its session is killed', async ($, on) => {
  const { clock, other, pals, pass, mine } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  const visitor = async (id: string) => (await ui.find({ key: `guest-${id}` })) !== undefined
  const web = other('website', { need: 'permission', needSince: clock.now() })
  const api = other('api', { need: 'question', needSince: clock.now() })
  pals.push(web, api)
  await pass(50)
  expect(await visitor('website')).toBe(true)
  expect(await visitor('api')).toBe(true)

  await (ui as any).pointer({ type: 'down', x: 2, y: 1, button: 'left', in: 'guest-website' } as never)
  await pass(10)
  expect(await visitor('website')).toBe(false)
  expect(mine().shooed).toEqual(['website-1'])

  api.kill()
  await pass(40)
  expect(await visitor('api')).toBe(false)
  await ui.unmount()
})

test('my own cat goes visiting, and says nothing about what was said', async ($, on) => {
  const { clock, db, other, pals, pass, mine } = await world($, on, '/x/website')
  const ui = await $.ui.mount(CELL as never)
  const isGone = async () => (await ui.find({ type: 'Text', text: /visiting/ })) !== undefined
  await $.prompt.submit({ text: SECRET, origin: { kind: 'composer' } } as never)
  await $.turn.complete({
    answer: `${SECRET}?`, durationMs: 5, isAborted: false, turnId: 't', reason: 'answer',
  } as never)
  expect(mine().need).toBe('asked')
  pals.push(other('host', { typedAt: clock.now() + 1 }))
  await pass(100)
  expect(await isGone()).toBe(false)
  await pass(30)
  expect(await isGone()).toBe(true)
  expect(JSON.stringify([...db])).not.toContain(SECRET)

  // Back at this session, she is home at once.
  await $.prompt.submit({ text: 'yes', origin: { kind: 'composer' } } as never)
  await pass(4)
  expect(await isGone()).toBe(false)
  expect(mine().need).toBe(null)

  // Interrupted, or ended with nothing said: no news.
  for (const how of [{ isAborted: true, reason: 'aborted' }, { isAborted: false, reason: 'answer' }]) {
    await $.turn.complete({ answer: '', durationMs: 5, turnId: 't', ...how } as never)
    expect(mine().need).toBe(null)
  }
  await ui.unmount()
})

test('a prompt from the machine is not the person typing', async ($, on) => {
  const { pass, mine } = await world($, on)
  const before = mine().typedAt
  await pass(10)
  await $.prompt.submit({ text: 'done', origin: { kind: 'task-notification' } } as never)
  expect(mine().typedAt).toBe(before)
})

test('littermates get along with one store, and /clear keeps the cat', async ($, on) => {
  const { db, other, pals, pass, mine } = await world($, on)
  expect(mine().cat.name).toBe('Luna')
  pals.push(other('a-first', { project: 'ai' }))
  await pass(6)
  expect(mine().litter).toBe(1)
  expect(mine().cat.name === 'Luna').toBe(false)

  await $.session.end({ reason: 'clear', sessionId: 'me', resume: {} } as never)
  await pass(4)
  expect(mine()).toBeDefined()
  await $.session.end({ reason: 'prompt_input_exit', sessionId: 'me', resume: {} } as never)
  expect(db.has('session:me')).toBe(false)
})

// Lets time go by in long steps until a cat drops by to play.
const untilGuest = async ($: any, at: any, minutes: number) => {
  for (let i = 0; i < minutes * 6; i += 1) {
    // The person looks in now and then, so it is quiet but not deserted.
    if (i % 60 === 0) await $.prompt.submit({ text: 'hm', origin: { kind: 'composer' } } as never)
    at.pals.forEach((pal: any) => pal.beat())
    await at.clock.advance(10_000)
    if (at.mine().guest !== null) return true
  }
  return false
}

test('play: a cat drops by when it is quiet, and news ends it', async ($, on) => {
  const at = await world($, on)
  const { clock, db, other, pals, pass, run, mine } = at
  const ui = await $.ui.mount(CELL as never)
  pals.push(other('website'))
  expect(await untilGuest($, at, 32)).toBe(true)
  expect(mine().guest).toBe('website')
  expect(Object.keys(db.get('friends')).length).toBe(1)

  pals.push(other('api', { need: 'permission', needSince: clock.now() - 40_000 }))
  await pass(4)
  expect(mine().guest).toBe(null)
  await pass(10)
  expect(await ui.find({ key: 'guest-api' })).toBeDefined()

  const { text } = await run('friends')
  expect(text).toContain('website')
  await run('visits off')
  await pass(10)
  expect(await ui.find({ key: 'guest-api' })).toBeUndefined()
  await ui.unmount()
})

test('play: none when only news may visit', async ($, on) => {
  const at = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  at.pals.push(at.other('website'))
  await at.run('visits news')
  expect(await untilGuest($, at, 32)).toBe(false)
  await ui.unmount()
})

test('a narrow window leaves visitors out before Luna', async ($, on) => {
  const { clock, other, pals, pass } = await world($, on)
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatColumns: 13, floatRows: 5 } } as never)
  pals.push(other('website', { need: 'permission', needSince: clock.now() }))
  await pass(60)
  expect(await ui.find({ key: 'luna' })).toBeDefined()
  expect(await ui.find({ key: 'guest-website' })).toBeUndefined()
  await ui.unmount()
})

test('asking is noticed, and settled when the command starts', async ($, on) => {
  on('classic.PermissionRequest', () => ({}) as never)
  let during: unknown
  let need = (): unknown => 'unset'
  on('tool.run', () => ((during = need()), { result: {} }) as never)
  const { mine } = await world($, on)
  need = () => mine().need
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: { command: SECRET } } as never)
  expect(mine().need).toBe('permission')
  await $.tool.run({ tool: 'Bash', command: 'ls', tool_use_id: 't1' } as never)
  expect(during).toBe(null)
  expect(mine().need).toBe(null)
})

test('kittens: born to my cat, shown beside her, named, and told of once', async ($, on) => {
  const { clock, db, pass, run, mine } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
  const luna = db.get('cattery').cats.find((cat: any) => cat.id === LUNA)
  const young = (name: string, home: string | null) => ({
    ...luna, id: `kitten:${name}`, name, dam: LUNA, sire: 'founder:website#0', generation: 1,
    born: clock.now() + 60_000, home,
  })
  db.set('cattery', { cats: [luna, young('Fig', null), young('Moss', null), young('Gone', 'api#0')] })
  await pass(10)
  expect((await run('family')).text).toContain('expecting')
  expect(await says(/,_,/)).toBe(false)
  await pass(54)
  expect(await says(/,_,/)).toBe(true)
  expect(await says(/Kittens! Meet Fig and Moss\./)).toBe(true)
  await pass(10)
  expect(await says(/Kittens!/)).toBe(false)

  expect((await run('name Fig Newton')).text).toBe('Fig is now Newton.')
  expect((await run('name Newton')).text).toContain('Try')
  expect((await run('name Luna Moss')).text).toContain('already')
  expect((await run('family')).text).toContain('Newton')
  await run('name Luna Moonpie')
  await pass(4)
  expect(mine().cat.name).toBe('Moonpie')
  expect(await says(/Kittens!/)).toBe(false)
  await ui.unmount()
})

test('an older record without genes is passed over', async ($, on) => {
  const { clock, db, pass } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  db.set('session:old', {
    id: 'old', project: 'old', litter: 0, cat: { name: 'Pixel', coat: 'gray', temper: 'shy' }, need: 'permission',
    needSince: 0, needId: 'x', typedAt: 0, beat: clock.now() + 60_000, isFree: true, room: 3, shooed: [], guest: null,
  })
  await pass(40)
  expect(await ui.find({ key: 'luna' })).toBeDefined()
  expect(await ui.find({ key: 'guest-old' })).toBeUndefined()
  await ui.unmount()
})

// Luna and the first male among some strangers.
const couple = (): Resident[] => {
  const luna = newFounder([], 'ai#0')
  for (let i = 0; ; i += 1) {
    const him = newFounder([luna], `project-${i}#0`)
    if (sexOf(him.genome) === 'male') return [luna, him]
  }
}

test('a new project: the mother brings a kitten, leaves it, and goes', async ($, on) => {
  const at = await world($, on, '/x/brand-new', { cattery: { cats: couple() } })
  const { clock, db, other, pals, pass, mine } = at
  const ui = await $.ui.mount(CELL as never)
  const has = async (key: string) => (await ui.find({ key })) !== undefined
  const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
  const kitten = db.get('cattery').cats[2]
  expect(kitten.dam).toBe(LUNA)
  expect(kitten.home).toBe('brand-new#0')
  expect(mine().cat.isSmall).toBe(true)
  pals.push(other('api', { need: 'permission', needSince: clock.now() - 60_000 }))

  // On her way: she carries it, and nobody is home yet.
  await pass(4)
  expect(await has('guest-delivery')).toBe(true)
  expect(await has('luna')).toBe(false)
  expect(await says(/,_,/)).toBe(true)
  await pass(8)
  expect(await has('luna')).toBe(true)
  expect(await says(new RegExp(`Luna: This is ${kitten.name}\\.`))).toBe(true)
  expect(await has('guest-api')).toBe(false)
  await pass(22)
  expect(await has('guest-delivery')).toBe(false)
  expect(await has('luna')).toBe(true)
  // News had waited for her to go.
  expect(await has('guest-api')).toBe(true)

  // The same session starting over does not bring another.
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await pass(4)
  expect(await has('guest-delivery')).toBe(false)
  expect(db.get('cattery').cats.length).toBe(3)
  await ui.unmount()
})

test('a new project with no room, or no visits: the kitten is simply there', async ($, on) => {
  const { pass, mine } = await world($, on, '/x/brand-new', { cattery: { cats: couple() }, visits: 'off' })
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatColumns: 13, floatRows: 5 } } as never)
  await pass(4)
  expect(await ui.find({ key: 'luna' })).toBeDefined()
  expect(await ui.find({ key: 'guest-delivery' })).toBeUndefined()
  expect(mine().cat.isSmall).toBe(true)
  await ui.unmount()
})

test('a nap between good friends can lead to a litter', async ($, on) => {
  const [luna, him] = couple() as [Resident, Resident]
  const guest = cardOf(him)
  // A session whose first visit is a nap, and a lucky one.
  let start = START
  for (;; start += 1) {
    const dice = rngFrom(diceSeed('me', start))
    if (pickEvent(guest, 10, dice.next()) === 'nap' && dice.next() < 0.5) break
  }
  const friends = { [pairOf(luna.id, him.id)]: { score: 10, at: start } }
  const at = await world($, on, '/x/ai', { cattery: { cats: [luna, him] }, friends }, start)
  const ui = await $.ui.mount(CELL as never)
  at.pals.push(at.other('pal', { cat: guest }))
  expect(await untilGuest($, at, 32)).toBe(true)
  const now = at.clock.now()
  const young = at.db.get('cattery').cats.slice(2) as Resident[]
  expect(young.length > 0 && young.length <= 3).toBe(true)
  expect(young.every(cat => cat.dam === LUNA && cat.sire === him.id && cat.home === null && cat.born > now)).toBe(true)
  expect((await at.run('family')).text).toContain('Luna is expecting!')
  await ui.unmount()
})

test('adoption: the cat walks in, moves in, and the other can come back', async ($, on) => {
  const cats = ['ai#0', 'web#0', 'old#0', 'open#0'].reduce<Resident[]>((all, home) => [...all, newFounder(all, home)], [])
  const [, web, old, open] = cats as [Resident, Resident, Resident, Resident]
  const at = await world($, on, '/x/web', { cattery: { cats }, [`treats:${old.id}`]: 7 })
  const { db, other, pals, pass, run, mine } = at
  const ui = await $.ui.mount(CELL as never)
  const has = async (key: string) => (await ui.find({ key })) !== undefined
  pals.push(other('open', { cat: cardOf(open) }))
  await pass(4)
  expect(mine().cat.name).toBe(web.name)
  const listed = (await run('rescue')).text
  expect(listed).toContain(old.name)
  expect(listed).not.toContain(open.name)
  expect((await run('adopt')).text).toContain('Who?')
  expect((await run(`adopt ${open.name}`)).text).toContain('busy')
  expect(mine().cat.name).toBe(web.name)

  expect((await run(`adopt ${old.name}`)).text).toContain(`${old.name} is moving in. ${web.name} is at the rescue`)
  expect(mine().cat.name).toBe(old.name)
  expect(await has('luna')).toBe(false)
  await pass(8)
  expect(await has('luna')).toBe(true)
  expect(await has('guest-delivery')).toBe(false)
  expect((await run('status')).text).toContain(`${old.name} has had 7 treats`)
  expect((await run('rescue')).text).toContain(web.name)

  // It is home for good: after a restart the same cat comes back.
  await $.session.end({ reason: 'prompt_input_exit', sessionId: 'me', resume: {} } as never)
  expect(db.get('cattery').cats.find((cat: Resident) => cat.id === old.id).seen).toBe(at.clock.now())
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await pass(4)
  expect(mine().cat.name).toBe(old.name)
  expect(await has('guest-delivery')).toBe(false)
  await run(`adopt ${web.name}`)
  await pass(8)
  expect(mine().cat.name).toBe(web.name)
  expect(db.get('cattery').cats.length).toBe(4)
  await ui.unmount()
})

test('pixels: at home, out, with visitors and kittens, all within the room there is', async ($, on) => {
  const [luna, him] = couple() as [Resident, Resident]
  const kitten = { ...luna, id: 'k', name: 'Fig', dam: LUNA, sire: him.id, generation: 1, born: START - 1000, home: null }
  const { clock, other, pals, pass, run } = await world($, on, '/x/ai', { cattery: { cats: [luna, him, kitten] }, art: 'pixel' })
  const ui = await $.ui.mount(CELL as never)
  const text = async (where: string) => (await ui.findAll({ type: 'Text', in: where })).map((one: any) => one.text).join('')
  await pass(20)
  expect(await text('luna')).toMatch(/[▀▄█]/)
  expect(await text('luna')).not.toContain('o.o')
  await run('walk')
  await pass(2)
  const walking = await ui.find({ key: 'luna' }) as any
  expect(walking.props.height).toBe(5)
  await pass(20)
  pals.push(other('quarterly-reporting', { cat: cardOf(him), need: 'permission', needSince: clock.now() - 60_000 }))
  await pass(6)
  expect(await text('guest-quarterly-reporting')).toMatch(/[▀▄█]/)
  const boxes = (await ui.findAll({ type: 'Box' })).map((one: any) => one.props).filter((props: any) => props.position === 'absolute')
  expect(boxes.length > 1).toBe(true)
  for (const props of boxes) {
    // A frame is two rows and what it holds.
    const rows = props.height ?? (props.borderStyle ? 4 : 3)
    expect((props.bottom ?? 0) + rows <= 8 && (props.right ?? 0) + props.width <= 40).toBe(true)
  }
  expect((await run('art text')).text).toContain('text')
  await pass(2)
  expect(await text('guest-quarterly-reporting')).toMatch(/\/\\_/)
  await ui.unmount()
})

test('the session that was here first keeps its cat, whatever the ids', async ($, on) => {
  const { clock, other, pals, pass, mine } = await world($, on)
  await pass(4)
  // Ids are random: this newcomer's sorts before "me".
  pals.push(other('a-new', { project: 'ai', joined: clock.now() }))
  await pass(6)
  expect(mine().litter).toBe(0)
  expect(mine().cat.name).toBe('Luna')
  // At the very same moment, the id decides, so that both agree.
  pals[0]!.one.joined = mine().joined!
  await pass(4)
  expect(mine().litter).toBe(1)
})

test('a newcomer takes the next cat at once, and a reload does not lose its place', async ($, on) => {
  const resident = {
    id: 'z-first', project: 'ai', litter: 0, cat: cardOf(newFounder([], 'ai#0')), need: null, needSince: 0, needId: '',
    joined: START - 60_000, typedAt: 0, beat: START, isFree: true, room: 3, shooed: [], guest: null,
  }
  const { clock, db, pass, mine } = await world($, on, '/x/ai', { 'session:z-first': resident })
  expect(mine().litter).toBe(1)
  expect(mine().cat.name === 'Luna').toBe(false)
  const joined = mine().joined
  await pass(10)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(mine().joined).toBe(joined)
  // Back after a crash long ago, it is a newcomer like any other.
  db.set('session:me', { ...mine(), beat: clock.now() - 60 * 60_000 })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(mine().joined).toBe(clock.now())
})

test('a session starts empty, and its cat comes home', async ($, on) => {
  const at = await world($, on, '/x/ai', { visits: 'off' })
  const { pass, mine } = at
  const ui = await $.ui.mount(CELL as never)
  const has = async (key: string) => (await ui.find({ key })) !== undefined
  const start = () => $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(await has('luna')).toBe(false)
  expect(await has('guest-delivery')).toBe(false)
  // Coming home is not a visit, so it happens with visits off too.
  let didWalk = false
  for (let i = 0; i < 80; i += 1) {
    await at.clock.advance(100)
    const [isWalking, isHome] = [await has('guest-delivery'), await has('luna')]
    didWalk ||= isWalking
    expect(isWalking && isHome).toBe(false)
  }
  expect(didWalk).toBe(true)
  expect(await has('luna')).toBe(true)
  expect(await has('guest-delivery')).toBe(false)

  // A reload: she never left.
  await start()
  expect(await has('luna')).toBe(true)

  // Closed and opened again: she was away, and comes back.
  await $.session.end({ reason: 'prompt_input_exit', sessionId: 'me', resume: {} } as never)
  await start()
  expect(await has('luna')).toBe(false)
  await pass(10)
  expect(await has('luna')).toBe(true)
  expect(mine().cat.name).toBe('Luna')
  await ui.unmount()
})

test('with no room to walk in, she is soon there', async ($, on) => {
  const { pass } = await world($, on)
  const ui = await $.ui.mount({ ...CELL, props: { ...CELL.props, floatColumns: 13, floatRows: 5 } } as never)
  expect(await ui.find({ key: 'luna' })).toBeUndefined()
  await pass(8)
  expect(await ui.find({ key: 'luna' })).toBeDefined()
  expect(await ui.find({ key: 'guest-delivery' })).toBeUndefined()
  await ui.unmount()
})

const UNDER = {
  plugin: 'luna', component: 'Underlay', requestId: 'site:underlay', surface: 'terminal',
  props: { columns: 160, rows: 45, isWorking: false, view: {} },
} as const

test('the whole window: cats cross it, and are never drawn twice or outside it', async ($, on) => {
  const [luna, him] = couple() as [Resident, Resident]
  const kitten = { ...luna, id: 'k', name: 'Fig', dam: LUNA, sire: him.id, generation: 1, born: START - 1000, home: null }
  const at = await world($, on, '/x/ai', { cattery: { cats: [luna, him, kitten] }, art: 'pixel' })
  const { clock, other, pals, pass, run } = at
  const under = await $.ui.mount(UNDER as never)
  const ui = await $.ui.mount(CELL as never)
  // Where the grown cats behind the text are: from the left, and up from the foot.
  const far = async () => (await under.findAll({ type: 'Box' }))
    .map((one: any) => one.props).filter((props: any) => props.position === 'absolute')
  const watch = async (seconds: number, key: string) => {
    const seen = { lefts: [] as number[], tops: [] as number[], wasNear: false }
    for (let i = 0; i < seconds * 5; i += 1) {
      await clock.advance(200)
      const boxes = await far()
      for (const { left, bottom, width, height } of boxes) {
        expect(left >= 0 && left + width <= 160 && bottom >= 5 && bottom + height <= 45).toBe(true)
      }
      const grown = boxes.filter((props: any) => props.width === 13)
      const isNear = (await ui.find({ key })) !== undefined
      expect(grown.length + (isNear ? 1 : 0) <= 1).toBe(true)
      seen.wasNear ||= isNear
      seen.lefts.push(...grown.map((props: any) => props.left))
      seen.tops.push(...grown.map((props: any) => props.bottom))
    }
    return seen
  }
  // She comes home from the far side.
  const home = await watch(10, 'guest-delivery')
  expect(Math.min(...home.lefts) < 10).toBe(true)
  expect(await ui.find({ key: 'luna' })).toBeDefined()

  await run('walk')
  const walk = await watch(26, 'luna')
  expect(Math.min(...walk.lefts)).toBe(0)
  expect(walk.wasNear).toBe(true)
  await run('climb')
  const climb = await watch(30, 'luna')
  expect(Math.max(...climb.tops) > 5 + 8).toBe(true)
  expect((await far()).length).toBe(0)

  // A visitor ends up by the prompt, where a click reaches it.
  pals.push(other('api', { cat: cardOf(him), need: 'permission', needSince: clock.now() - 60_000 }))
  pals[0]!.beat()
  await pass(4)
  expect((await far()).length > 0).toBe(true)
  await pass(8)
  expect((await far()).length).toBe(0)
  expect(await ui.find({ key: 'guest-api' })).toBeDefined()
  await run('hide')
  expect((await far()).length).toBe(0)
  await ui.unmount()
  await under.unmount()
})

test('a session named after a cat gets that cat, and the other session another', async ($, on) => {
  const cats = ['ai#0', 'ai#1'].reduce<Resident[]>((all, home) => [...all, newFounder(all, home)], [])
  const [luna, second] = cats as [Resident, Resident]
  on('command.run', { command: 'rename' }, () => ({ text: 'ok' }) as never)
  on('classic.UserPromptSubmit', () => ({}) as never)
  const { db, other, pals, pass, mine } = await world($, on, '/x/ai', {
    cattery: { cats }, 'session:old': {
      ...{ id: 'old', project: 'ai', litter: 0, cat: cardOf(luna), need: null, needSince: 0, needId: '' },
      ...{ joined: 1, typedAt: 0, beat: START, isFree: true, room: 3, shooed: [], guest: null },
    },
  })
  pals.push(other('old', { project: 'ai', cat: cardOf(luna), joined: 1 }))
  await pass(12)
  expect(mine().cat.name).toBe(second.name)
  const rename = (args: string) => $.command.run({ command: 'rename', args } as never)

  // A job matches no cat.
  await rename('fix login bug')
  await pass(4)
  expect(mine().cat.name).toBe(second.name)
  expect(mine().name).toBe('fix login bug')

  await rename('luna')
  expect(mine().cat.name).toBe('Luna')
  expect(mine().isNamed).toBe(true)
  await pass(6)
  // The older one does not take her back, even before it has moved over.
  expect(mine().cat.name).toBe('Luna')

  pals[0]!.one.litter = 1
  await rename('something else')
  await pass(4)
  expect(mine().cat.name).toBe('Luna')
  // A bare /rename lets Claude choose from the conversation: not passed on, only compared.
  await rename('')
  await $.classic.UserPromptSubmit({ prompt: 'hi', session_title: 'secret-plan' } as never)
  expect(mine().name).toBeUndefined()
  expect(JSON.stringify([...db])).not.toContain('secret-plan')
  // A reload keeps the cat.
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(mine().cat.name).toBe('Luna')
  expect(mine().isNamed).toBe(true)
})

test('my session gives its cat up to one named after it', async ($, on) => {
  const { clock, other, pals, pass, mine } = await world($, on)
  await pass(10)
  expect(mine().cat.name).toBe('Luna')
  pals.push(other('new', { project: 'ai', joined: clock.now(), isNamed: true }))
  await pass(4)
  expect(mine().litter).toBe(1)
  expect(mine().cat.name === 'Luna').toBe(false)
})

test('a visitor says which session sent it', async ($, on) => {
  const { clock, other, pals, pass } = await world($, on)
  const ui = await $.ui.mount(CELL as never)
  await pass(20)
  pals.push(other('api', { name: 'login work', need: 'permission', needSince: clock.now() - 60_000 }))
  await pass(6)
  expect(await ui.find({ type: 'Text', text: /login work needs a yes or no/ })).toBeDefined()
  await ui.unmount()
})
