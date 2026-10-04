import { expect, mock, test } from 'claude-code/testing'
import { formatUsage } from './format'

const NOW = Date.parse('2026-10-03T12:00:00Z')

test('says how full the context is and how much is left', () => {
  const text = formatUsage(
    {
      startedAt: NOW - 90 * 60000,
      context: { tokens: 150000, window: 200000, percent: 75 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 37.4, resetsAt: '2026-10-03T14:30:00Z' }],
      cost: { usd: 4.5 },
    },
    NOW,
  )

  expect(text).toContain('Context: 150,000 of 200,000 tokens, 75% used, 50,000 left.')
  expect(text).toContain('Rate limit five_hour: 37% used, 63% left, resets in 2h 30m (2026-10-03T14:30:00Z).')
  expect(text).toContain('Session cost: $4.50.')
  expect(text).toContain('Session running for 1h 30m.')
})

test('a fresh window and no limits are said plainly', () => {
  const text = formatUsage({ startedAt: NOW, context: { window: 200000 }, rateLimits: [] }, NOW)

  expect(text).toContain('Context: not measured yet')
  expect(text).toContain('Rate limits: none reported')
})

test('the tool is registered and answers with the figures', async ($, on) => {
  const registered: string[] = []

  mock.clock(on)
  const asked: unknown[] = []

  on('session.start', () => ({ cwd: '/' }))
  on('tool.register', (_, e) => {
    registered.push(e.name)

    return { value: { tool: `mcp__token-gauge__${e.name}` } }
  })
  on('session.usage', (_, e) => {
    asked.push(e.breakdown)

    return { value: { startedAt: 0, context: { tokens: 50000, window: 200000, percent: 25 }, rateLimits: [] } }
  })

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  expect(registered).toEqual(['usage'])

  const plain = await $.tool.call({ tool: 'mcp__token-gauge__usage' })

  expect(plain.result).toContain('Context: 50,000 of 200,000 tokens, 25% used, 150,000 left.')

  await $.tool.call({ tool: 'mcp__token-gauge__usage', detail: 'summary' })
  expect(asked).toEqual([undefined, 'summary'])
})
