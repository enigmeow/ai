// Two alleles, the mother's first.
export type Pair = [number, number]
export type Genome = {
  a: Pair; b: Pair; d: Pair; mc: Pair; ti: Pair; w: Pair; c: Pair; i: Pair; l: Pair
  spot: number
  k: 'XX' | 'XY' | 'XXY'
  x: Pair
}

export type Mood = 'idle' | 'happy' | 'puffed' | 'purring' | 'eating' | 'stretching' | 'asleep'
export type Look = { mood: Mood; frame: number; line: string }

// Where a cat is on an outing, in cells: in from the right edge, up from the prompt.
export type Spot = { right: number; up: number; pose: 'left' | 'right' | 'climb' | 'sit' }

// Colors by place, left and right; the stripe is null on a cat without any.
export type Fur = {
  ears: [string, string]
  face: [string, string]
  body: [string, string]
  stripe: string | null
  eyes: [string, string]
  // What only pixels can show: fur under the white, how much white there is, and markings.
  pelt?: {
    base: [string, string]
    white: number
    marks: 'mackerel' | 'classic' | null
    isLong: boolean
  }
}
export type Temper = 'bold' | 'shy' | 'thief' | 'grump' | 'sleepy'
export type Cat = { id: string; name: string; sex: 'female' | 'male'; temper: Temper; coat: string; fur: Fur; isSmall: boolean }

// Every cat there has been. A kitten has no home until it moves into a project.
export type Resident = {
  id: string
  name: string
  temper: Temper
  genome: Genome
  dam: string | null
  sire: string | null
  generation: number
  born: number
  home: string | null
  // Where it lived before another cat was adopted in its place. It waits at the rescue.
  from?: string
  // When a session last had it.
  seen?: number
}
export type Cattery = { cats: Resident[] }

export type Need = 'permission' | 'question' | 'asked' | 'finished' | null
export type Stage = 'sit' | 'tap' | 'yowl' | 'pass'
export type SocialEvent = 'sniff' | 'nap' | 'chase' | 'theft' | 'spot' | 'hiss'

// One session's record, which the others read. It never holds what was said.
export type Presence = {
  id: string
  project: string
  litter: number
  cat: Cat
  need: Need
  needSince: number
  needId: string
  // When the session began; older versions of the mod leave it out.
  joined?: number
  // What the person called the session. Never a title that Claude made up from the conversation.
  name?: string
  // The session is named after this cat, so the cat is not given to an older one.
  isNamed?: boolean
  typedAt: number
  beat: number
  isFree: boolean
  room: number
  shooed: string[]
  guest: string | null
}

// A visiting cat as the host draws it.
export type Guest = {
  id: string
  cat: Cat
  right: number
  pose: 'left' | 'right' | 'sit' | 'tap' | 'yowl' | 'nap' | 'hiss'
  line: string
  // Which way it is walking, while it is.
  heading?: 'left' | 'right'
  // The kitten that a mother is bringing.
  carrying?: Cat
}

declare module 'claude-code' {
  interface PluginState {
    luna: {
      look: Shaped<Look>
      isHidden: boolean
      spot: Spot | null
      hasMouse: boolean
      resident: Cat | null
      visitors: Guest[]
      kittens: Cat[]
      isOutVisiting: boolean
      isArriving: boolean
    }
  }
}
