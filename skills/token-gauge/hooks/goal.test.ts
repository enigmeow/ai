import { expect, mock, test } from 'claude-code/testing'
import { parseGoal } from './goal'

const PRESENTATION = { isFullscreen: false, columns: 80 }
const CONDITION = 'all tests in test/auth pass'

test('pause, resume and the clear words are told apart from a condition', () => {
  expect(parseGoal('')).toEqual({ kind: 'view' })
  expect(parseGoal(' Pause ')).toEqual({ kind: 'pause' })
  expect(parseGoal('resume')).toEqual({ kind: 'resume' })
  expect(parseGoal('cancel')).toEqual({ kind: 'clear' })
  expect(parseGoal('pause the deploy job and confirm it stopped')).toEqual({ kind: 'set', condition: 'pause the deploy job and confirm it stopped' })
})

test('/goal pause clears the built-in goal and /goal resume sets the same condition again', async ($, on) => {
  const ran: string[] = []

  mock.clock(on)
  on('command.run', { command: 'goal' }, (_, e) => {
    ran.push(e.args)

    return { text: `core: ${e.args}` }
  })

  const goal = (args: string) => $.command.run({ command: 'goal', args, origin: { kind: 'composer' }, presentation: PRESENTATION } as never)

  expect((await goal('pause')).text).toContain('nothing to pause')
  await goal(CONDITION)
  expect((await goal('pause')).text).toContain(`Goal paused (by /goal pause): ${CONDITION}`)
  expect((await goal('')).text).toContain('Goal paused')
  await goal('resume')
  expect((await goal('resume')).text).toContain('No paused goal')
  expect(ran).toEqual([CONDITION, 'clear', CONDITION])
})

const STOP = { hook_event_name: 'Stop', stop_hook_active: false } as never

const usage = async ($: { tool: { call: (e: never) => Promise<{ result?: unknown }> } }) => String((await $.tool.call({ tool: 'mcp__token-gauge__usage' } as never)).result)

test('fix 4: a goal is dropped once a Stop is no longer held open (met, impossible or cleared)', async ($, on) => {
  let held = true

  mock.clock(on)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('command.run', { command: 'goal' }, () => ({ text: '' }))
  on('classic.Stop', () => (held ? { block: 'not yet met' } : {}))

  await $.command.run({ command: 'goal', args: CONDITION, origin: { kind: 'composer' }, presentation: PRESENTATION } as never)
  expect((await $.classic.Stop(STOP)).block).toBe('not yet met')
  expect(await usage($)).toContain(`Goal (in force): ${CONDITION}`)

  held = false
  expect((await $.classic.Stop(STOP)).block).toBe(undefined)
  expect(await usage($)).toContain('Goal: none tracked.')
  expect(await usage($)).toContain('goal over (met, impossible or cleared): no longer tracked')
})

test('fix 3: a proposed goal is only tentative, and a declined one is dropped at the next Stop', async ($, on) => {
  let held = false

  mock.clock(on)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('tool.call', { tool: 'ProposeGoal' }, () => ({ result: { condition: CONDITION, askUser: true } }) as never)
  on('classic.Stop', () => (held ? { block: 'not yet met' } : {}))

  const propose = () => $.tool.call({ tool: 'ProposeGoal', condition: CONDITION } as never)

  // Declined: nothing holds the Stop open, so the proposal is dropped; a limit crossing meanwhile pauses nothing.
  await propose()
  expect(await usage($)).toContain('Goal (proposed, not yet seen in force)')
  await $.session.measure({ context: { window: 200000, tokens: 40000, percent: 20 }, rateLimits: [{ kind: 'five_hour', percentUsed: 95 }], changed: ['rateLimits'] })
  expect(await usage($)).toContain('Goal (proposed, not yet seen in force)')
  await $.classic.Stop(STOP)
  expect(await usage($)).toContain('Goal: none tracked.')

  // Accepted: the first Stop it holds open confirms it.
  held = true
  await propose()
  await $.classic.Stop(STOP)
  expect(await usage($)).toContain(`Goal (in force): ${CONDITION}`)
})

test('a rate limit crossing pauses the goal: its hold on the turn is lifted, and the reset prompts it on', async ($, on) => {
  const NOW = Date.parse('2026-10-03T12:00:00Z')
  const clock = mock.clock(on, { now: NOW })
  const ran: string[] = []
  const prompts: string[] = []

  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)

    return { text: e.text }
  })
  on('command.run', { command: 'goal' }, (_, e) => {
    ran.push(e.args)

    return { text: '' }
  })
  // The goal is never met in this test: its Stop hook always holds the turn open.
  on('classic.Stop', () => ({ block: 'not yet met' }))

  await $.command.run({ command: 'goal', args: CONDITION, origin: { kind: 'composer' }, presentation: PRESENTATION } as never)
  expect((await $.classic.Stop(STOP)).block).toBe('not yet met')

  await $.session.measure({
    context: { window: 200000, tokens: 40000, percent: 20 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 92, resetsAt: '2026-10-03T13:00:00Z' }],
    changed: ['rateLimits'],
  })

  // Paused: the turn may end, and the built-in goal was neither cleared nor set again.
  expect((await $.classic.Stop(STOP)).block).toBe(undefined)
  expect(await usage($)).toContain('Goal paused (waiting for the five_hour rate limit to reset)')
  expect(ran).toEqual([CONDITION])

  await clock.advance(62 * 60000)
  await clock.settle()
  expect(prompts.length).toBe(1)
  expect(prompts[0]).toContain('LIMIT RESET: the five_hour rate limit (five_hour)')
  expect(prompts[0]).toContain(`The goal carries on: ${CONDITION}`)

  // Resumed: the goal holds the turn open again, still tracked, and still never re-set.
  expect((await $.classic.Stop(STOP)).block).toBe('not yet met')
  expect(await usage($)).toContain(`Goal (in force): ${CONDITION}`)
  expect(ran).toEqual([CONDITION])
})
