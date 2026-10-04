import { expect, mock, test } from 'claude-code/testing'
import { crossings, limits, notice, refusal } from './crossings'

const at = (context: number, five: number, seven: number) =>
  limits({
    context: { window: 200000, tokens: context * 2000, percent: context },
    rateLimits: [
      { kind: 'five_hour', percentUsed: five },
      { kind: 'seven_day', percentUsed: seven, resetsAt: '2026-10-05T07:00:00Z' },
    ],
  })

test('a limit warns once when it reaches 90 and not again while it stays there', () => {
  expect(crossings(at(20, 10, 89), []).crossed).toEqual([])

  const first = crossings(at(20, 10, 90), [])

  expect(first.crossed.map(l => l.name)).toEqual(['seven_day'])
  expect(crossings(at(21, 11, 93), first.over).crossed).toEqual([])
})

test('a second limit crossing later warns for itself, and a limit that drops back warns again', () => {
  expect(crossings(at(91, 10, 95), ['seven_day']).crossed.map(l => l.name)).toEqual(['context'])

  const reset = crossings(at(20, 10, 5), ['seven_day'])

  expect(reset.over).toEqual([])
  expect(crossings(at(20, 10, 92), reset.over).crossed.map(l => l.name)).toEqual(['seven_day'])
})

test('the notice names the limit that crossed', () => {
  const all = at(20, 10, 91)
  const text = notice(crossings(all, []).crossed, all)

  expect(text).toContain('LIMIT CROSSED 90%: the seven_day rate limit (seven_day) is at 91%, resets 2026-10-05T07:00:00Z.')
  expect(text).toContain('Other limits: context 20%, five_hour 10%.')
})

test('a measurement past 90 alerts once, naming the limit', async ($, on) => {
  const toasts: string[] = []

  mock.clock(on)

  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  const measure = (seven: number) =>
    $.session.measure({ context: { window: 200000, tokens: 40000, percent: 20 }, rateLimits: [{ kind: 'seven_day', percentUsed: seven }], changed: ['rateLimits'] })

  await measure(89)
  expect(toasts).toEqual([])
  await measure(90)
  await measure(91)
  expect(toasts).toEqual(['seven_day 90%: past 90%, Claude told to wind down'])
})

const HOUR = { kind: 'seven_day', percentUsed: 91, resetsAt: '2026-10-03T13:00:00Z' }
const QUIET = { context: { window: 200000, tokens: 40000, percent: 20 } }

test('fix 2: at a reset only a session that reported paused work is prompted', async ($, on) => {
  const clock = mock.clock(on, { now: Date.parse('2026-10-03T12:00:00Z') })
  const prompts: string[] = []
  const toasts: string[] = []

  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)

    return { text: e.text }
  })

  // Nothing reported: the reset is a toast and no prompt.
  await $.session.measure({ ...QUIET, rateLimits: [HOUR], changed: ['rateLimits'] })
  await clock.advance(62 * 60000)
  await clock.settle()
  expect(prompts).toEqual([])
  expect(toasts).toContain('seven_day limit reset')

  // Paused work reported: the next crossing's reset prompts with it.
  await $.session.measure({ ...QUIET, rateLimits: [{ ...HOUR, percentUsed: 5 }], changed: ['rateLimits'] })
  await $.session.measure({ ...QUIET, rateLimits: [{ ...HOUR, resetsAt: '2026-10-03T15:00:00Z' }], changed: ['rateLimits'] })
  await $.tool.call({ tool: 'mcp__token-gauge__usage', detail: 'paused-work', note: 'the solver refit, see docs/handoff.md' })
  await clock.advance(121 * 60000)
  await clock.settle()
  expect(prompts.length).toBe(1)
  expect(prompts[0]).toContain('LIMIT RESET: the seven_day rate limit (seven_day)')
  expect(prompts[0]).toContain('Paused for it: the solver refit, see docs/handoff.md')
})

test('fix 2: a rate limit measured back under the threshold prompts paused work at once, and its timer never fires', async ($, on) => {
  const clock = mock.clock(on, { now: Date.parse('2026-10-03T12:00:00Z') })
  const prompts: string[] = []

  on('ui.toast', () => ({ value: undefined }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)

    return { text: e.text }
  })

  await $.session.measure({ ...QUIET, rateLimits: [{ ...HOUR, percentUsed: 95 }], changed: ['rateLimits'] })
  await $.tool.call({ tool: 'mcp__token-gauge__usage', detail: 'paused-work', note: 'the refit' })
  await $.session.measure({ ...QUIET, rateLimits: [{ ...HOUR, percentUsed: 3 }], changed: ['rateLimits'] })
  await clock.settle()
  expect(prompts.length).toBe(1)
  expect(prompts[0]).toContain('is back to 3% used')
  await clock.advance(2 * 3600000)
  expect(prompts.length).toBe(1)
})

test('fix 1: the alert threshold is a setting', { options: { sevenDayPercent: 80 } }, async ($, on) => {
  const toasts: string[] = []

  mock.clock(on)
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure({ ...QUIET, rateLimits: [{ kind: 'seven_day', percentUsed: 79 }], changed: ['rateLimits'] })
  expect(toasts).toEqual([])
  await $.session.measure({ ...QUIET, rateLimits: [{ kind: 'seven_day', percentUsed: 81 }], changed: ['rateLimits'] })
  expect(toasts).toEqual(['seven_day 81%: past 80%, Claude told to wind down'])
})

test('fix 5: a subagent or workflow is refused while a rate limit is past the threshold, and allowed again after', async ($, on) => {
  const ran: string[] = []

  mock.clock(on)
  on('ui.toast', () => ({ value: undefined }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('tool.call', { tool: 'Agent' }, () => {
    ran.push('Agent')

    return { result: 'done' } as never
  })

  const agent = () => $.tool.call({ tool: 'Agent', description: 'x', prompt: 'y' } as never)

  await agent()
  expect(ran).toEqual(['Agent'])

  await $.session.measure({ ...QUIET, rateLimits: [{ kind: 'seven_day', percentUsed: 92 }], changed: ['rateLimits'] })
  expect((await agent()).deny).toBe(refusal('Agent', ['seven_day'], 90))
  expect(ran).toEqual(['Agent'])

  await $.session.measure({ ...QUIET, rateLimits: [{ kind: 'seven_day', percentUsed: 4 }], changed: ['rateLimits'] })
  await agent()
  expect(ran).toEqual(['Agent', 'Agent'])
})

test('the five-hour and weekly windows each have their own threshold', { options: { fiveHourPercent: 70, sevenDayPercent: 95 } }, async ($, on) => {
  const toasts: string[] = []

  mock.clock(on)
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  const measure = (five: number, seven: number) =>
    $.session.measure({ ...QUIET, rateLimits: [{ kind: 'five_hour', percentUsed: five }, { kind: 'seven_day', percentUsed: seven }], changed: ['rateLimits'] })

  await measure(69, 94)
  expect(toasts).toEqual([])
  await measure(71, 94)
  expect(toasts).toEqual(['five_hour 71%: past 70%, Claude told to wind down'])
  await measure(72, 96)
  expect(toasts[1]).toBe('seven_day 96%: past 95%, Claude told to wind down')
})
