import type { Fur, Guest, Mood, Spot } from '../types'

// Cats as pixels. A terminal cell holds two, one above the other, as a half block in
// two colors. A letter below is a part of the cat; its coat decides the color.
//   e r  ears           P  inner ear, blush    h j  top of the head
//   F G  fur            s z  stripes           1 2  mackerel only, classic only
//   W  muzzle and bib   m  belly               w  paws      t  tail    y  long fur only
//   O Q  eyes           K  pupil               X  closed eye
//   N  nose             V  open mouth          B  fish      Y  yarn
// Of a pair, the first is the left side and the second the right.
export type Run = { text: string; color?: string; bg?: string }
export type Picture = Run[][]
type Sprite = readonly string[]

export const FACE_WIDTH = 9
export const BODY_ROWS = 5

const PINK = '#E79AA6'
const NOSE = '#D9707F'
const MOUTH = '#A8404A'
const PUPIL = '#1B1B1F'
const WHITE = '#F4F1EA'
const FISH = '#6FA8DC'
const YARN = '#C9576B'
const DREAM = '#8FA3C8'
const STAR = '#D9A514'

const mix = (from: string, to: string, share: number): string =>
  `#${[1, 3, 5]
    .map(at => {
      const a = parseInt(from.slice(at, at + 2), 16)
      return Math.round(a + (parseInt(to.slice(at, at + 2), 16) - a) * share).toString(16).padStart(2, '0')
    })
    .join('')
    .toUpperCase()}`

type Palette = Record<string, string | undefined>
export const paletteOf = (fur: Fur): Palette => {
  // A cat from a session with an older Luna has no pelt.
  const pelt = fur.pelt ?? { base: fur.face, white: 0, marks: null, isLong: false }
  const [left, right] = pelt.base
  const isMostlyWhite = pelt.white >= 3
  const F = isMostlyWhite ? WHITE : left
  const G = isMostlyWhite ? WHITE : right
  const dark = (color: string) => mix(color, '#2A2018', 0.42)
  const mark = (color: string, over: string, isOn: boolean) => (isOn && !isMostlyWhite ? dark(color) : over)
  const hasMarks = pelt.marks !== null
  const hasPoints = fur.ears[0] !== left
  return {
    e: fur.ears[0], r: fur.ears[1], P: PINK, F, G,
    h: left, j: right,
    s: hasMarks ? dark(left) : left, z: hasMarks ? dark(right) : right,
    1: mark(left, F, pelt.marks === 'mackerel'), 2: mark(left, F, pelt.marks === 'classic'),
    W: pelt.white >= 1 ? WHITE : mix(left, '#FFFFFF', 0.5),
    m: pelt.white >= 2 ? WHITE : mix(left, '#FFFFFF', 0.25),
    w: hasPoints ? fur.ears[0] : pelt.white >= 1 ? WHITE : mix(left, '#FFFFFF', 0.35),
    t: hasPoints ? fur.ears[1] : right, y: pelt.isLong ? mix(right, '#FFFFFF', 0.15) : undefined,
    O: fur.eyes[0], Q: fur.eyes[1], K: PUPIL, X: mix(left, '#101014', 0.65),
    N: hasPoints ? fur.ears[0] : NOSE, V: MOUTH, B: FISH, Y: YARN,
  }
}

export const pictureOf = (sprite: Sprite, palette: Palette): Picture => {
  const picture: Picture = []
  for (let y = 0; y < sprite.length; y += 2) {
    const runs: Run[] = []
    const upper = sprite[y] ?? ''
    const lower = sprite[y + 1] ?? ''
    for (let x = 0; x < upper.length; x += 1) {
      const top = palette[upper[x] ?? '.']
      const under = palette[lower[x] ?? '.']
      const run: Run =
        top === undefined && under === undefined ? { text: ' ' }
        : top === undefined ? { text: '▄', color: under ?? '' }
        : under === undefined ? { text: '▀', color: top }
        : top === under ? { text: '█', color: top } : { text: '▀', color: top, bg: under }
      const last = runs[runs.length - 1]
      if (last && last.text[0] === run.text && last.color === run.color && last.bg === run.bg) last.text += run.text
      else runs.push(run)
    }
    picture.push(runs)
  }
  return picture
}

const EARS = ['ee.....rr', 'ePhsFzjPr']
const BROW = 'hhhFsGjjj'
const OPEN = 'FOKFFGKQG'
const SHUT = 'FXXFFGXXG'
const MUZZLE = 'FFWWNWWGG'
const BLUSH = 'FPWWNWWPG'
const CHIN = '.sFWWWGz.'
const face = (eyes = OPEN, muzzle = MUZZLE, chin = CHIN, brow = BROW): Sprite => [...EARS, brow, eyes, muzzle, chin]

const FACES = {
  calm: face(), blink: face(SHUT), happy: face(SHUT, BLUSH), grin: face(SHUT, BLUSH, '.sFVVVGz.'),
  wide: face(OPEN, MUZZLE, CHIN, 'hOOFsGQQj'), yowl: face(SHUT, 'FFWVVVWGG', '.sFVVVGz.'),
  hiss: face(OPEN, 'FFWVVVWGG', CHIN, 'hOOFsGQQj'),
  yawn: face(SHUT, 'FFWWNWWGG', '.sFVVVGz.'), fish: face(OPEN, MUZZLE, '.FBBBBB.B'), chew: face(SHUT, BLUSH, '.sFBBBGz.'),
  left: face('FKOFFGKQG'), right: face('FOKFFGQKG'),
} as const
type Face = keyof typeof FACES

const TINY_EARS = ['e.....r', 'ePhsjPr']
const tiny = (brow = 'hOKhKQj', eyes = 'FOKFKQG', muzzle = '.FWNWG.', foot = '..FWG.t'): Sprite =>
  [...TINY_EARS, brow, eyes, muzzle, foot]
const TINY_SHUT = ['hhhsjjj', 'FXXFXXG'] as const
const TINY: Record<Face, Sprite> = {
  calm: tiny(), blink: tiny(...TINY_SHUT), happy: tiny(...TINY_SHUT, '.PWNWP.'), grin: tiny(...TINY_SHUT, '.PVVVP.'),
  wide: tiny(), yowl: tiny(...TINY_SHUT, '.FVVVG.'), hiss: tiny(undefined, undefined, '.FVVVG.'),
  yawn: tiny(...TINY_SHUT, '.FVVVG.'), fish: tiny(undefined, undefined, '.BBBB.B'), chew: tiny(...TINY_SHUT, '.PBBBP.'),
  left: tiny(undefined, 'FKOFKQG'), right: tiny(undefined, 'FOKFQKG'),
}

// The whole cat, 13 by 10.
const sitting = (which: Face, body: Sprite): Sprite => [...FACES[which].map(row => `..${row}..`), ...body]
const SAT = ['...FFWWWGG...', '..F1FmmmG1G.y', '..FFFmmmGGGtt', '..wwF...Gwwt.']
const SAT_TAIL = ['...FFWWWGG..y', '..F1FmmmG1G.t', '..FFFmmmGGGtt', '..wwF...Gww..']
const PAW_UP = ['...FFWWWGGGGw', '..F1FmmmG1G..', '..FFFmmmGGGtt', '..wwF...Gwwt.']
const NAPPING = [
  '.............', '.............', '.............', '.............',
  '..e...r.y....', '.ePhsjPrGGG..', '.hhhsjjG1G1G.', '.FXXFXXG1G1Gt', '.FWWNWWGGGGGt', '..ttttttttttt',
]
const BREATHING = [
  '.............', '.............', '.............', '..........y..',
  '..e...r.GGG..', '.ePhsjPrG1G1.', '.hhhsjjG1G1G.', '.FXXFXXG2G2Gt', '.FWWNWWGGGGGt', '..ttttttttttt',
]
const WALKING = [
  [
    '......e.....r', 'tt....ePhsjPr', '.t....hhhsjjj', '.t1F1FFOKFKQG', '..FFGG1FWNWG.',
    '.F2FG1FFWWWG.', '.FF2GGFFmmF..', '..Fmmmmmmm...', '..FF...F.F...', '..ww...w.w...',
  ],
  [
    '......e.....r', '......ePhsjPr', 'ttt...hhhsjjj', '..t1F1FOKFKQG', '..FFGG1FWNWG.',
    '.F2FG1FFWWWG.', '.FF2GGFFmmF..', '..Fmmmmmmm...', '..F.F...FF...', '..w.w...ww...',
  ],
] as const
const mirrored = (sprite: Sprite): Sprite => sprite.map(row => [...row].reverse().join(''))

type Extra = { text: string; color: string }
type Frame = { face: Face; beside?: readonly (Extra | undefined)[] }
const z = (text: string): Extra => ({ text, color: DREAM })
const heart: Extra = { text: ' ♥', color: PINK }
const star: Extra = { text: ' *', color: STAR }
const bang: Extra = { text: ' !', color: STAR }
const yarn = (text: string): Extra => ({ text, color: YARN })
const HOME: Record<Mood | 'playing', readonly Frame[]> = {
  idle: [{ face: 'calm' }, { face: 'calm' }, { face: 'calm' }, { face: 'blink' }],
  playing: [
    { face: 'right', beside: [undefined, undefined, yarn(' ●')] }, { face: 'right', beside: [undefined, undefined, yarn('● ')] },
    { face: 'grin', beside: [undefined, undefined, yarn('● ')] }, { face: 'calm', beside: [undefined, undefined, yarn(' ●')] },
  ],
  happy: [{ face: 'grin', beside: [star] }, { face: 'happy', beside: [undefined, star] }],
  puffed: [{ face: 'wide', beside: [bang] }, { face: 'wide' }],
  purring: [{ face: 'happy', beside: [heart] }, { face: 'happy', beside: [undefined, heart] }],
  eating: [{ face: 'fish' }, { face: 'chew' }, { face: 'chew' }, { face: 'happy', beside: [heart] }],
  stretching: [{ face: 'yawn' }, { face: 'blink' }],
  asleep: [{ face: 'blink', beside: [undefined, z(' z')] }, { face: 'blink', beside: [z(' Z')] }],
}

const frameOf = <T>(frames: readonly T[], beat: number): T | undefined => frames[Math.abs(beat) % frames.length]
const smallOr = (isSmall: boolean, which: Face): Sprite => (isSmall ? TINY : FACES)[which]

// Beside the prompt: a face and what goes with it, 11 columns by 3 rows.
export const homePicture = (fur: Fur, mood: Mood | 'playing', beat: number, isSmall: boolean): Picture => {
  const frame = frameOf(HOME[mood], beat) ?? { face: 'calm' as const }
  return pictureOf(smallOr(isSmall, frame.face), paletteOf(fur)).map((runs, row) => {
    const extra = frame.beside?.[row]
    return extra === undefined ? runs : [...runs, extra]
  })
}

// Looking left, at you, and right.
export const gazes = (fur: Fur, isSmall: boolean): Picture[] =>
  (['left', 'wide', 'right'] as const).map(which => pictureOf(smallOr(isSmall, which), paletteOf(fur)))

const ROMP: readonly Face[] = ['calm', 'happy', 'calm', 'wide', 'blink', 'calm', 'grin']
export const kittenPicture = (fur: Fur, index: number, beat: number): Picture =>
  pictureOf(TINY[beat % 5 === 4 ? 'blink' : frameOf(ROMP, Math.floor(beat / 6 + index * 2)) ?? 'calm'], paletteOf(fur))

// Out and about: the whole cat, or a face where there is no height for one.
export const outPicture = (
  fur: Fur, pose: Guest['pose'] | Spot['pose'], beat: number, isSmall: boolean, isTall: boolean,
): Picture => {
  const palette = paletteOf(fur)
  const FACE_FOR: Partial<Record<typeof pose, Face>> = { yowl: 'yowl', nap: 'blink', hiss: 'hiss', tap: 'wide' }
  if (isSmall || !isTall) return pictureOf(smallOr(isSmall, FACE_FOR[pose] ?? (beat % 4 === 3 ? 'blink' : 'calm')), palette)
  const isEven = beat % 2 === 0
  const step = WALKING[isEven ? 0 : 1]
  switch (pose) {
    case 'right': return pictureOf(step, palette)
    case 'left': case 'climb': return pictureOf(mirrored(step), palette)
    case 'nap': return pictureOf(isEven ? NAPPING : BREATHING, palette)
    case 'tap': return pictureOf(sitting('calm', isEven ? PAW_UP : SAT), palette)
    case 'yowl': return pictureOf(sitting(isEven ? 'yowl' : 'wide', SAT_TAIL), palette)
    case 'hiss': return pictureOf(sitting('hiss', isEven ? SAT : SAT_TAIL), palette)
    default: return pictureOf(sitting(beat % 4 === 3 ? 'blink' : 'calm', isEven ? SAT : SAT_TAIL), palette)
  }
}
