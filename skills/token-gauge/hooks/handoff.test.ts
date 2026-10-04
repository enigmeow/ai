import { expect, mock, test } from 'claude-code/testing'
import { towardCompaction } from './handoff'

const breakdown = (rawMaxTokens: number, buffer: number) =>
  ({ rawMaxTokens, categories: [{ name: 'Autocompact buffer', tokens: buffer, color: '', isDeferred: false, kind: 'buffer' }] }) as never

test('the distance to compaction is measured against the window less its buffer', () => {
  expect(towardCompaction({ window: 200000 })).toBe(undefined)
  expect(towardCompaction({ window: 200000, tokens: 83500, breakdown: breakdown(200000, 33000) })).toBe(0.5)
})

test('near compaction Claude is asked once for a handoff, and once it is written the session compacts and is prompted on', async ($, on) => {
  const clock = mock.clock(on)
  const toasts: string[] = []
  const compacts: (string | undefined)[] = []
  const prompts: string[] = []

  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.usage', () => ({ value: { startedAt: 0, rateLimits: [], context: { window: 200000, tokens: 150000, percent: 75, breakdown: breakdown(200000, 33000) } } }))
  on('session.compact', (_, e) => {
    compacts.push(e.instructions)

    return { messages: [{ role: 'user', text: 'summary', toolUses: [] }] } as never
  })
  on('prompt.submit', (_, e) => {
    prompts.push(e.text)

    return { text: e.text }
  })

  const measure = () => $.session.measure({ context: { window: 200000, tokens: 150000, percent: 75 }, rateLimits: [], changed: ['context'] })

  await measure()
  await measure()
  expect(toasts.filter(t => t.includes('asked for a handoff')).length).toBe(1)
  expect(compacts).toEqual([])

  const said = await $.tool.call({ tool: 'mcp__token-gauge__usage', detail: 'handoff-written', path: '/tmp/handoff.md' })

  expect(said.result).toContain('Handoff noted')
  await measure()
  await clock.advance(1000)
  await clock.settle()
  expect(compacts.length).toBe(1)
  expect(compacts[0]).toContain('/tmp/handoff.md')
  expect(prompts.length).toBe(1)
  expect(prompts[0]).toContain('COMPACTION DONE: read your handoff at /tmp/handoff.md')
})
