import type { Fur, Guest, Mood, Spot } from '../types'
import type { Picture, Run } from './pixels'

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

// What a kitten has been up to, told by its mother.
export const TROUBLE = [
  '{kitten}, down from there!',
  '{kitten} ate a bracket.',
  'Who taught {kitten} to rebase?',
  '{kitten} is inside the keyboard.',
  '{kitten}! Not the tail!',
  '{kitten} pounced on your cursor.',
] as const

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

const across = (from: number, to: number, up: number, stride = STRIDE): Spot[] => {
  const spots: Spot[] = []
  const pose = to > from ? 'left' : 'right'
  const count = Math.ceil(Math.abs(to - from) / stride)
  for (let i = 1; i <= count; i += 1) {
    const moved = Math.min(i * stride, Math.abs(to - from))
    spots.push({ right: to > from ? from + moved : from - moved, up, pose })
  }
  return spots
}

// A whole window is far, so she steps out.
const strideFor = (span: number): number => Math.max(STRIDE, Math.min(5, Math.round(span / 40)))

export const planWalk = (span: number): Spot[] => [
  ...across(0, span, 0, strideFor(span)),
  ...across(span, 0, 0, strideFor(span)),
]

// From the far end, back to her person.
export const planCome = (span: number): Spot[] => across(span, 0, 0, strideFor(span))

// Out along the prompt, up over the conversation, a look around, and home.
export const planClimb = (span: number, height: number): Spot[] => {
  const base = Math.floor(span * (0.2 + Math.random() * 0.4))
  const far = Math.floor(base + (span - base) * (0.4 + Math.random() * 0.6))
  const top = Math.max(1, Math.floor(Math.min(height, 40) * (0.5 + Math.random() * 0.5)))
  const spots = across(0, base, 0)
  for (let up = 1; up <= top; up += 1) spots.push({ right: base, up, pose: 'climb' })
  spots.push(...across(base, far, top))
  for (let i = 0; i < 12; i += 1) spots.push({ right: far, up: top, pose: 'sit' })
  for (let up = top - 2; up > 0; up -= 2) spots.push({ right: far, up, pose: 'climb' })
  spots.push(...across(far, 0, 0))
  return spots
}


const PINK = '#E8709A'
const YARN = '#4A90D9'
const DREAM = '#9A86D6'

const EXTRAS: Record<string, string> = {
  '♥': PINK, '.': PINK, '@': YARN, z: DREAM, Z: DREAM, '*': '#D9A514', '!': '#D9A514',
}

// One row as runs of a color. `place` is which row: ears, then face, then body.
export const paint = (row: string, fur: Fur, place: number): Run[] => {
  const runs: Run[] = []
  const part = place === 0 ? fur.ears : place === 1 ? fur.face : fur.body
  let eyesSeen = 0
  ;[...row].forEach((char, column) => {
    const last = runs[runs.length - 1]
    let color = EXTRAS[char]
    if (color === undefined && (char === 'o' || char === 'O')) {
      color = fur.eyes[eyesSeen === 0 ? 0 : 1]
      eyesSeen += 1
    }
    if (color === undefined && char === '_' && column % 2 === 1 && fur.stripe !== null) color = fur.stripe
    color ??= part[column > 3 ? 1 : 0]
    if (char === ' ' && last?.color) color = last.color
    if (last?.color === color) last.text += char
    else runs.push({ text: char, color })
  })
  return runs
}

export const textPicture = (rows: readonly string[], fur: Fur, width: number): Picture =>
  rows.map((row, place) => paint(row.padEnd(width), fur, place))

export const KITTEN_WIDTH = 7
const PAWS = '(" ")'
const SMALL: Record<Mood | 'playing', readonly (readonly string[])[]> = {
  idle: [[' ,_,', '(o.o)', PAWS], [' ,_,', '(o.o)', `${PAWS}~`], [' ,_,', '(-.-)', PAWS]],
  playing: [[' ,_,', '(o.o)', `${PAWS} @`], [' ,_,', '(>w<)', `${PAWS}@`]],
  happy: [[' ,_, *', '(>w<)', PAWS], ['*,_,', '(^.^)', PAWS]],
  puffed: [[' ,_, !', '(O.O)', PAWS]],
  purring: [[' ,_, ♥', '(^.^)', PAWS], [' ,_,', '(^.^)', `${PAWS}~`]],
  eating: [[' ,_,', '(o.o)', `${PAWS}><>`], [' ,_,', '(>o<)', `${PAWS}<>`]],
  stretching: [[' ,_,', '(-o-)', `${PAWS}~`]],
  asleep: [[' ,_,', '(-.-)z', PAWS], [' ,_, Z', '(-.-)', PAWS]],
}
const frameOf = (frames: readonly (readonly string[])[], beat: number): readonly string[] =>
  frames[Math.abs(beat) % frames.length] ?? []

export const catRows = (mood: Mood | 'playing', beat: number, isSmall: boolean): readonly string[] =>
  frameOf((isSmall ? SMALL : ART)[mood], beat)

const ROMP = ['idle', 'purring', 'idle', 'puffed', 'asleep', 'idle', 'happy'] as const
// Each kitten at its mother's side has a beat of its own.
export const kittenRows = (index: number, beat: number): readonly string[] =>
  frameOf(SMALL[ROMP[Math.floor(beat / 6 + index * 2) % ROMP.length] ?? 'idle'], beat + index)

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

const SMALL_POSE = {
  left: 'idle', right: 'idle', sit: 'idle', tap: 'playing', yowl: 'puffed', nap: 'asleep', hiss: 'puffed',
} as const
export const guestRows = (pose: Guest['pose'], beat: number, isSmall = false): readonly string[] =>
  isSmall ? catRows(SMALL_POSE[pose], beat, true) : frameOf(GUEST_ART[pose], beat)
