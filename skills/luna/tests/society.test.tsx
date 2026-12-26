import { expect, mock, test } from 'claude-code/testing'

import { catFor } from '../hooks/cats'
import type { Presence } from '../types'

const CELL = {
  plugin: 'luna',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'terminal',
  props: { maxColumns: 40, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const
const START = 1_000_000_000
const SECRET = 'xyzzy-secret'

const world = async ($: any, on: any, root = '/x/ai') => {
  const clock = mock.clock(on, { now: START })
  const db = new Map<string, any>()
  const sounds: string[] = []
  on('store.get', (_: any, e: any) => ({ value: structuredClone(db.get(e.key)) }) as never)
  on('store.set', (_: any, e: any) => (db.set(e.key, structuredClone(e.value)), { value: undefined }) as never)
  on('store.delete', (_: any, e: any) => (db.delete(e.key), { value: undefined }) as never)
  on('store.keys', () => ({ value: [...db.keys()] }) as never)
  on('audio.play', (_: any, e: any) => (sounds.push(JSON.stringify(e)), { value: undefined }) as never)
  on('session.id', () => ({ value: 'me' }) as never)
  on('session.root', () => ({ value: root }) as never)
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }) as never)
  on('session.end', (_: any, e: any) => ({ sessionId: e.sessionId }) as never)
  on('command.register', (_: any, e: any) => ({ value: { command: e.name } }) as never)
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }) as never)
  on('turn.complete', (_: any, e: any) => ({ text: e.answer }) as never)
  on('model.complete', () => ({ value: { isAnswered: false, reason: 'aborted', usage: {} } }) as never)

  // Another session: beats on its own until it is killed.
  const other = (id: string, more: Partial<Presence> = {}) => {
    const one: Presence = {
      id, project: id, litter: 0, cat: catFor(id, 0), need: null, needSince: 0, needId: `${id}-1`,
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
  pals.push(other('a-first', { project: 'ai', cat: catFor('ai', 0) }))
  await pass(6)
  expect(mine().litter).toBe(1)
  expect(mine().cat.coat).toBe('orange')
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
