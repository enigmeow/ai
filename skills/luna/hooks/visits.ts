import type { Need, Presence, Stage } from '../types'

export type Visit = { from: Presence; stage: Stage }

export const STALE = 30_000
export const MOST_VISITORS = 3

const SECOND = 1_000
const FINISHED_FROM = 15 * SECOND
const FINISHED_FOR = 12 * SECOND

// When each stage begins, counted from when the need began.
const STAGES: Record<'permission' | 'question' | 'asked', readonly (readonly [number, Stage])[]> = {
  permission: [[180 * SECOND, 'yowl'], [90 * SECOND, 'tap'], [30 * SECOND, 'sit']],
  question: [[180 * SECOND, 'yowl'], [90 * SECOND, 'tap'], [30 * SECOND, 'sit']],
  asked: [[420 * SECOND, 'tap'], [120 * SECOND, 'sit']],
}

const stageOf = (need: Need, waited: number): Stage | undefined => {
  if (need === null) return undefined
  if (need === 'finished') {
    return waited >= FINISHED_FROM && waited < FINISHED_FROM + FINISHED_FOR ? 'pass' : undefined
  }
  return STAGES[need].find(([after]) => waited >= after)?.[1]
}

const rank = (need: Need): number =>
  need === 'permission' || need === 'question' ? 0 : need === 'asked' ? 1 : 2

export const alive = (all: readonly Presence[], now: number): Presence[] =>
  all.filter(one => now - one.beat < STALE)

// The session the person typed in last: the only one that has guests.
export const hostOf = (all: readonly Presence[], now: number): Presence | undefined =>
  alive(all, now).sort((a, b) => b.typedAt - a.typedAt || (a.id < b.id ? -1 : 1))[0]

export const visitorsOf = (all: readonly Presence[], now: number): Visit[] => {
  const host = hostOf(all, now)
  if (host === undefined) return []

  return alive(all, now)
    .filter(one => one.id !== host.id && !host.shooed.includes(one.needId))
    .flatMap(from => {
      const stage = stageOf(from.need, now - from.needSince)
      return stage === undefined ? [] : [{ from, stage }]
    })
    .sort((a, b) => rank(a.from.need) - rank(b.from.need) || a.from.needSince - b.from.needSince)
    .slice(0, Math.min(MOST_VISITORS, host.room))
}

// Whether this session's own cat is out visiting, for news or for fun.
export const isVisiting = (all: readonly Presence[], me: string, now: number): boolean =>
  visitorsOf(all, now).some(one => one.from.id === me) || hostOf(all, now)?.guest === me

// The last line that says something ends in a question.
export const endsWithQuestion = (answer: string): boolean => {
  const last = answer.trim().split('\n').filter(line => line.trim() !== '').pop() ?? ''
  return /\?["')\]*_`\s\p{Extended_Pictographic}\u{FE0F}]*$/u.test(last)
}

export const newsLine = ({ from, stage }: Visit): string => {
  const { need } = from
  const place = from.name ?? from.project
  if (stage === 'pass') return `${place} is done.`
  if (stage === 'yowl') return `MROWW! ${place} is still waiting!`
  const wants =
    need === 'permission' ? 'needs a yes or no' : need === 'question' ? 'has a question' : 'asked you something'
  return stage === 'tap' ? `*tap tap* ${place} ${wants}.` : `${place} ${wants}.`
}
