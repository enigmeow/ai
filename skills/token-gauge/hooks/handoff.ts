import type { SessionContextUsage } from 'claude-code'

/** The share of the room before auto-compaction at which Claude is asked for a handoff. */
export const HANDOFF_AT = 0.85

/**
 * How far the context is toward the point where the engine compacts by itself: the window less its
 * compaction buffer, from a breakdown; 1 is that point. Undefined until a response has been measured.
 */
export function towardCompaction(context: SessionContextUsage): number | undefined {
  if (context.tokens === undefined) return undefined

  const b = context.breakdown
  const buffer = b?.categories.filter(c => c.kind === 'buffer').reduce((sum, c) => sum + c.tokens, 0) ?? 0
  const point = (b?.rawMaxTokens ?? context.window) - buffer

  return point > 0 ? context.tokens / point : undefined
}

export const handoffAsk = (percent: number) =>
  [
    `[token-gauge] COMPACTION SOON: the context is ${percent}% of the way to automatic compaction.`,
    'Before it happens, write a handoff to yourself as a file: the goal or task in the user\'s words, what is done, what is in progress, the next steps in order,',
    'the files, commands and decisions that matter, and anything unverified. Put it in your scratchpad directory (or the project\'s notes location if it has one).',
    'Then call the token-gauge usage tool with detail "handoff-written" and path set to that file, and end your turn.',
    'The conversation is then compacted and you are prompted to read the handoff and continue; an active goal is paused for the compaction and carries on after it.',
  ].join(' ')

export const compactInstructions = (path: string) =>
  `Just before this compaction the assistant wrote a handoff to itself at ${path}. State that path in the summary, and that the file must be read first before continuing the work.`

export const afterCompact = (path: string) =>
  `[token-gauge] COMPACTION DONE: read your handoff at ${path} first, then continue the work from where it says you stopped.`
