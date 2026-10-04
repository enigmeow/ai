export type Warned = string[]

/** Rate-limit windows past the threshold that are being waited on: the limit's name to its reset time, epoch ms. */
export type Pending = Record<string, number>

/**
 * The goal as this mod last saw it set: its condition; when paused, why (`user` for /goal pause, `compaction`,
 * else the name of the rate limit it waits on); `tentative` while it is only a proposal not yet seen to be in force.
 */
export type Goal = { condition: string; paused?: string; tentative?: true } | null

/**
 * The handoff before a compaction: `asked` once Claude was told to write one, `ready` once it said where it is;
 * null when none is under way.
 */
export type Handoff = { stage: 'asked' | 'ready'; path?: string } | null

/** What Claude said it left to resume at a rate-limit reset; null when nothing waits, so the reset wakes nobody. */
export type Waiting = string | null

declare module 'claude-code' {
  interface PluginState {
    'token-gauge': { warned: Warned; pending: Pending; goal: Goal; log: string[]; handoff: Handoff; waiting: Waiting }
  }
}
