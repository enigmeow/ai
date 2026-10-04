const CLEAR = ['clear', 'stop', 'off', 'reset', 'none', 'cancel']

export type GoalAsk = { kind: 'view' | 'pause' | 'resume' | 'clear' } | { kind: 'set'; condition: string }

/** What `/goal <args>` asks for: the built-in's own words, plus the two this mod adds. */
export function parseGoal(args: string): GoalAsk {
  const text = args.trim()
  const word = text.toLowerCase()

  if (word === '') return { kind: 'view' }
  if (word === 'pause') return { kind: 'pause' }
  if (word === 'resume') return { kind: 'resume' }
  if (CLEAR.includes(word)) return { kind: 'clear' }

  return { kind: 'set', condition: text }
}

export const pausedLine = (condition: string, why: string) =>
  `Goal paused (${why === 'user' ? 'by /goal pause' : why === 'compaction' ? 'for a compaction' : `waiting for the ${why} rate limit to reset`}): ${condition}\n/goal resume carries on with it now; /goal clear drops it.`
