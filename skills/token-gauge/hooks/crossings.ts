import type { SessionMeasureInput } from 'claude-code'

export const THRESHOLD = 90

export type Limit = { name: string; label: string; percent: number; resetsAt?: string }

/** Every limit the measurement carries, context first: its name, how it is said, and its fill. */
export function limits(e: Pick<SessionMeasureInput, 'context' | 'rateLimits'>): Limit[] {
  const context: Limit[] = e.context.percent === undefined ? [] : [{ name: 'context', label: 'the context window', percent: e.context.percent }]

  return context.concat(e.rateLimits.map(r => ({ name: r.kind, label: `the ${r.kind} rate limit`, percent: r.percentUsed, resetsAt: r.resetsAt })))
}

/**
 * Which limits are at or past the threshold, and which of those were not already warned about.
 * `over` becomes the next `warned`, so a limit that drops back (a reset, a compaction) warns again later.
 */
export function crossings(all: readonly Limit[], warned: readonly string[], threshold: number | ((name: string) => number) = THRESHOLD) {
  const at = typeof threshold === 'number' ? () => threshold : threshold
  const over = all.filter(l => l.percent >= at(l.name))

  return { over: over.map(l => l.name), crossed: over.filter(l => !warned.includes(l.name)) }
}

/** The note the model reads: which limit crossed, where it stands, and what to do about it. */
export function notice(crossed: readonly Limit[], all: readonly Limit[], threshold = THRESHOLD, pausedGoal?: string): string {
  const which = crossed.map(l => `${l.label} (${l.name}) is at ${Math.round(l.percent)}%${l.resetsAt ? `, resets ${l.resetsAt}` : ''}`).join('; ')
  const rest = all.filter(l => !crossed.includes(l)).map(l => `${l.name} ${Math.round(l.percent)}%`).join(', ')

  return [
    `[token-gauge] LIMIT CROSSED ${threshold}%: ${which}.`,
    rest ? `Other limits: ${rest}.` : '',
    'Wind down now: finish the step in hand, start nothing new, save and commit what is safe, record where you stopped so the work can resume, and tell the user which limit crossed.',
    'Subagents and workflows are refused until the limit resets.',
    pausedGoal === undefined
      ? 'If you are leaving work to resume at the reset, call the token-gauge usage tool with detail "paused-work" and note saying what; only then is this session prompted when the limit resets.'
      : `The goal is marked paused and is set again when the limit resets, but its stop check may still push you to continue until it is cleared: if it does, do no further work, reply in one line each time, and tell the user to run /goal pause. The goal: ${pausedGoal}`,
  ].filter(Boolean).join(' ')
}

/** The prompt that wakes the session when a rate-limit window it was waiting on resets. */
export function resetNotice(name: string, detail: string, work: string): string {
  return [
    `[token-gauge] LIMIT RESET: the ${name} rate limit (${name}) ${detail}.`,
    `Paused for it: ${work}`,
    'Call the usage tool to confirm the figures, then resume from where you recorded stopping.',
  ].join(' ')
}

/** Why a heavy tool call is refused while a rate limit is past the threshold. */
export const refusal = (tool: string, over: readonly string[], threshold = THRESHOLD) =>
  `token-gauge: ${tool} refused: the ${over.join(' and ')} rate limit is past ${threshold}%. Do the work directly and briefly, or leave it for after the reset.`
