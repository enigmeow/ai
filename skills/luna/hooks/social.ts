import type { Cat, SocialEvent } from '../types'

export type Friendship = { score: number; at: number }

const DAY = 24 * 60 * 60_000
const LIMIT = 10
const FRIENDS = 4

const EFFECT: Record<SocialEvent | 'fed', number> = {
  sniff: 1, nap: 2, chase: 1, theft: -3, spot: -2, hiss: -1, fed: 2,
}

export const pairOf = (a: string, b: string): string => [a, b].sort().join('|')

export const befriend = (score: number, event: SocialEvent | 'fed'): number =>
  Math.max(-LIMIT, Math.min(LIMIT, score + EFFECT[event]))

// Feelings fade toward neutral, one point a day.
export const drift = (score: number, days: number): number =>
  Math.sign(score) * Math.max(0, Math.abs(score) - Math.floor(days))

export const scoreNow = (held: Friendship | undefined, now: number): number =>
  held === undefined ? 0 : drift(held.score, (now - held.at) / DAY)

export const feeling = (score: number): string =>
  score >= FRIENDS ? 'friends' : score <= -FRIENDS ? 'rivals' : 'acquainted'

const WEIGHTS: Record<string, Partial<Record<SocialEvent, number>>> = {
  friends: { nap: 4, sniff: 2, chase: 3 },
  rivals: { hiss: 4, theft: 3, spot: 3 },
  acquainted: { sniff: 4, chase: 2, nap: 1, theft: 1, spot: 1, hiss: 1 },
}
const FAVORITE: Record<Cat['temper'], SocialEvent> = {
  bold: 'chase', shy: 'sniff', thief: 'theft', grump: 'hiss', sleepy: 'nap',
}

// `roll` is from 0 up to 1. A guest leans to what suits it, within how the two get on.
export const pickEvent = (guest: Cat, score: number, roll: number): SocialEvent => {
  const weights = Object.entries(WEIGHTS[feeling(score)] ?? {}) as [SocialEvent, number][]
  const leaning = weights.map(([event, weight]) =>
    [event, event === FAVORITE[guest.temper] ? weight * 2 : weight] as const)
  let left = roll * leaning.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [event, weight] of leaning) {
    left -= weight
    if (left < 0) return event
  }
  return 'sniff'
}

export const SOCIAL_LINES: Record<SocialEvent, readonly string[]> = {
  sniff: ['*sniff sniff*', '*boop*', 'You smell like tabs.'],
  nap: ['Scoot over.', 'Zzz. Good sunbeam.'],
  chase: ['Tag! You are it!', 'Zoom zoom zoom!'],
  theft: ['Yoink! My fish now.', 'What fish? *burp*'],
  spot: ['This is my spot now.', 'Finders keepers.'],
  hiss: ['Hssss!', 'I still remember the fish.'],
}
