export type Mood = 'idle' | 'happy' | 'puffed' | 'purring' | 'eating' | 'stretching' | 'asleep'
export type Look = { mood: Mood; frame: number; line: string }

// Where a cat is on an outing, in cells: in from the right edge, up from the prompt.
export type Spot = { right: number; up: number; pose: 'left' | 'right' | 'climb' | 'sit' }

export type Coat = 'orange' | 'gray' | 'brown' | 'lilac' | 'tuxedo' | 'calico'
export type Temper = 'bold' | 'shy' | 'thief' | 'grump' | 'sleepy'
export type Cat = { name: string; coat: Coat; temper: Temper }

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
}

declare module 'claude-code' {
  interface PluginState {
    luna: {
      look: Shaped<Look>
      isHidden: boolean
      spot: Spot | null
      hasMouse: boolean
      cat: Cat
      guests: Guest[]
      isOutVisiting: boolean
    }
  }
}
