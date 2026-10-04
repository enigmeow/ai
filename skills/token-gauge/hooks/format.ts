import type { SessionUsage } from 'claude-code'

const n = (v: number) => Math.round(v).toLocaleString('en-US')

const span = (ms: number) => {
  const min = Math.max(0, Math.round(ms / 60000))
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60

  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`
}

/** The session's usage as the few lines the model reads: context first, then limits, then cost. */
export function formatUsage(u: SessionUsage, now: number): string {
  const { context, rateLimits, cost } = u
  const lines: string[] = []

  if (context.tokens === undefined) {
    lines.push(`Context: not measured yet in this window (fresh or just compacted). Window: ${n(context.window)} tokens.`)
  } else {
    const pct = context.percent ?? Math.round((context.tokens / context.window) * 100)

    lines.push(`Context: ${n(context.tokens)} of ${n(context.window)} tokens, ${pct}% used, ${n(Math.max(0, context.window - context.tokens))} left.`)
  }

  const b = context.breakdown

  if (b) {
    lines.push(`By category (estimates, against the compaction window of ${n(b.rawMaxTokens)}): ${n(b.totalTokens)} in use, ${b.percentage}%.`)
    for (const c of b.categories) {
      if (c.tokens > 0) lines.push(`  ${c.name}: ${n(c.tokens)}${c.kind === 'used' ? '' : ` (${c.kind})`}`)
    }
  }

  if (rateLimits.length === 0) {
    lines.push('Rate limits: none reported (no response yet, or this account is billed per token).')
  } else {
    for (const r of rateLimits) {
      const at = r.resetsAt === undefined ? NaN : Date.parse(r.resetsAt)
      const reset = r.resetsAt === undefined ? '' : Number.isNaN(at) ? `, resets ${r.resetsAt}` : `, resets in ${span(at - now)} (${r.resetsAt})`

      lines.push(`Rate limit ${r.kind}: ${Math.round(r.percentUsed)}% used, ${Math.max(0, 100 - Math.round(r.percentUsed))}% left${reset}.`)
    }
  }

  if (cost) lines.push(`Session cost: $${cost.usd.toFixed(2)}.`)
  lines.push(`Session running for ${span(now - u.startedAt)}.`)

  return lines.join('\n')
}
