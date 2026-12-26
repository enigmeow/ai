import type { Coat, Guest, Mood, Spot } from '../types'
import { COATS } from './cats'

export const WIDTH = 11

// Each mood is a loop of frames; each frame is three rows.
export const ART: Record<Mood | 'playing', readonly (readonly string[])[]> = {
  idle: [
    [' /\\_/\\', '( o.o )', ' > ^ <'],
    [' /\\_/\\', '( o.o )', ' > ^ < ~'],
    [' /\\_/\\', '( o.o )', ' > ^ <'],
    [' /\\_/\\', '( -.- )', ' > ^ < ~'],
  ],
  playing: [
    [' /\\_/\\', '( o.o )', ' > ^ <  @'],
    [' /\\_/\\', '( o.O )', ' > ^ <~@'],
    [' /\\_/\\', '( >w< )', ' > ^ \\_@'],
    [' /\\_/\\', '( ^.^ )', ' > ^ <   @'],
  ],
  happy: [
    [' /\\_/\\  *', '( >w< )', '~/   \\~'],
    ['* /\\_/\\', ' ( ^.^ )', '  > ♥ <'],
  ],
  puffed: [
    ['^/\\_/\\^', '{ O.O }', '^> ^ <^ !'],
    ['^/\\_/\\^', '{ O.O }', '^> ^ <^'],
  ],
  purring: [
    [' /\\_/\\  ♥', '( ^.^ )', ' > ♥ <'],
    [' /\\_/\\', '( ^.^ ) ♥', ' > ♥ < ~'],
  ],
  eating: [
    [' /\\_/\\', '( o.o )', ' > ^ < ><>'],
    [' /\\_/\\', '( >o< )', ' > ^ <><>'],
    [' /\\_/\\', '( ^~^ )', ' > ^ <>'],
    [' /\\_/\\  ♥', '( ^.^ )', ' > ^ < ~'],
  ],
  stretching: [
    [' /\\_/\\', '( -o- )', '_/   \\_~'],
    [' /\\_/\\', '( ^o^ )', '_/   \\_ ~'],
  ],
  asleep: [
    [' /\\_/\\', '( -.- ) z', '(")_(")~'],
    [' /\\_/\\  Z', '( -.- )', '(")_(")~'],
  ],
}

export const LINES = {
  idle: [
    'I sat on your semicolon.',
    'Is that cursor for me?',
    'I pushed a cup to main.',
    'Your lap has great uptime.',
    'I reviewed it. Needs more fish.',
  ],
  happy: ['Pounce!', 'We did it. Mostly me.', 'Victory zoomies!', 'Treats now?'],
  puffed: ['...I meant to do that.', "That wasn't me.", 'Nobody saw that.'],
  purring: ['Prrrrrr.', 'A little to the left.', 'Okay, you may stay.'],
  eating: ['Nom nom nom.', 'Fish! My favorite.', 'Crunch crunch.', 'More, please.'],
  hungry: ['Is it snack time?', 'My bowl returned null.', 'I smell fish. Do you?'],
  full: ['So full. Belly up.', 'Saving that one for later.'],
  done: ['All done! Come look.', 'Finished. I supervised.', 'Meow! It is ready.'],
  rest: ['An hour already! Stretch?', 'Paws off the keys a minute.', 'Water break? I want some.'],
  caught: ['You caught me!', 'Hey! I was exploring.'],
  stretching: ['Oh! You came back.', 'Big stretch.'],
} as const

const TEST_COMMAND =
  /\b(pytest|vitest|jest|rspec|(cargo|go|swift|dotnet|mvn|gradle|make|npm|pnpm|yarn|bun|deno)\s+(run\s+)?test)\b/

export const isGoodNews = (command: string): boolean =>
  /\bgit\b[^|;&]*\scommit\b/.test(command) || TEST_COMMAND.test(command)

export const STROLL_WIDTH = 13

// Side views for a stroll: two steps each way.
export const STROLL = {
  left: [
    [' /\\_/\\ ____', '( o.o )    )~', '  " "   " "'],
    [' /\\_/\\ ____ ~', '( o.o )    )', '   ""    ""'],
  ],
  right: [
    ['  ____ /\\_/\\', '~(    ( o.o )', '  " "   " "'],
    ['~ ____ /\\_/\\', ' (    ( o.o )', '  ""    ""'],
  ],
} as const

export const CLIMB = [
  [' /\\_/\\', '( o.o )', ' /   |'],
  [' /\\_/\\', '( o.o )', ' |   \\'],
] as const

// Her eyes and a paw follow the pointer's column.
export const watch = (x: number): string[] => {
  if (x < 3) return [' /\\_/\\', '(o.o  )', '\\> ^ <  ~']
  if (x > 5) return [' /\\_/\\', '(  o.o)', ' > ^ </ ~']
  return [' /\\_/\\', '( O.O )', ' > ^ <  ~']
}

const STRIDE = 2

const across = (from: number, to: number, up: number): Spot[] => {
  const spots: Spot[] = []
  const pose = to > from ? 'left' : 'right'
  const count = Math.ceil(Math.abs(to - from) / STRIDE)
  for (let i = 1; i <= count; i += 1) {
    const moved = Math.min(i * STRIDE, Math.abs(to - from))
    spots.push({ right: to > from ? from + moved : from - moved, up, pose })
  }
  return spots
}

export const planWalk = (span: number): Spot[] => [
  ...across(0, span, 0),
  ...across(span, 0, 0),
]

// Out along the prompt, up over the conversation, a look around, and home.
export const planClimb = (span: number, height: number): Spot[] => {
  const base = Math.floor(span * (0.2 + Math.random() * 0.4))
  const far = Math.floor(base + (span - base) * (0.4 + Math.random() * 0.6))
  const top = Math.max(1, Math.floor(Math.min(height, 24) * (0.5 + Math.random() * 0.5)))
  const spots = across(0, base, 0)
  for (let up = 1; up <= top; up += 1) spots.push({ right: base, up, pose: 'climb' })
  spots.push(...across(base, far, top))
  for (let i = 0; i < 12; i += 1) spots.push({ right: far, up: top, pose: 'sit' })
  for (let up = top - 2; up > 0; up -= 2) spots.push({ right: far, up, pose: 'climb' })
  spots.push(...across(far, 0, 0))
  return spots
}

export type Run = { text: string; color: string }

const PINK = '#E8709A'
const YARN = '#4A90D9'
const DREAM = '#9A86D6'

const colorOf = (char: string, coat: Coat, column: number): string => {
  if (char === '♥' || char === '.') return PINK
  if (char === '@') return YARN
  if (char === 'z' || char === 'Z') return DREAM
  if (char === '*' || char === '!') return '#D9A514'
  const { fur, patch, eyes } = COATS[coat]
  if (char === 'o' || char === 'O') return eyes
  return column > 3 ? patch : fur
}

// One row as runs of a color.
export const paint = (row: string, coat: Coat): Run[] => {
  const runs: Run[] = []
  ;[...row].forEach((char, column) => {
    const last = runs[runs.length - 1]
    const color = char === ' ' && last ? last.color : colorOf(char, coat, column)
    if (last?.color === color) last.text += char
    else runs.push({ text: char, color })
  })
  return runs
}

const GUEST_ART: Record<Guest['pose'], readonly (readonly string[])[]> = {
  left: STROLL.left,
  right: STROLL.right,
  sit: ART.idle,
  tap: [
    [' /\\_/\\', '( o.o )', ' > ^ </'],
    [' /\\_/\\', '( o.o )', ' > ^ <_ *'],
  ],
  yowl: [
    [' /\\_/\\  \\_/', '( >O< )/', ' > ^ <  ~'],
    [' /\\_/\\', '( >O< )__', ' > ^ <  (_/'],
  ],
  nap: ART.asleep,
  hiss: ART.puffed,
}

export const guestRows = (pose: Guest['pose'], beat: number): readonly string[] => {
  const frames = GUEST_ART[pose]
  return frames[Math.abs(beat) % frames.length] ?? []
}
