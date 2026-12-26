import type { Fur } from '../types'
import type { Color, Eyes, Phenotype } from './genes'
import { showsTabby } from './genes'

// Chosen to read on dark and light terminals alike, so black is a soft gray.
const COLORS: Record<Color, string> = {
  black: '#6F7480', chocolate: '#8A5A44', cinnamon: '#B0704F', blue: '#8C97A6',
  lilac: '#B7A6B4', fawn: '#C9AE93', red: '#E08A3C', cream: '#E3BE93',
}
const EYES: Record<Exclude<Eyes, 'odd'>, string> = {
  gold: '#D9A514', blue: '#4A90D9', aqua: '#4DB8B0', green: '#3FA66B',
}
const WHITE = '#D5D9E0'
const PALE = '#D9CBB8'
const DARK = '#3A3530'

const mix = (from: string, to: string, share: number): string =>
  `#${[1, 3, 5]
    .map(at => {
      const a = parseInt(from.slice(at, at + 2), 16)
      const b = parseInt(to.slice(at, at + 2), 16)
      return Math.round(a + (b - a) * share).toString(16).padStart(2, '0')
    })
    .join('')
    .toUpperCase()}`

const PALER = { none: 0, sepia: 0.3, mink: 0.6, point: 1 } as const

// What three rows of text can show: ears, face and body, each with a left and a right.
export const furOf = (look: Phenotype): Fur => {
  const eyes: Fur['eyes'] =
    look.eyes === 'odd' ? [EYES.blue, EYES.gold] : [EYES[look.eyes], EYES[look.eyes]]
  if (look.isWhite || look.isAlbino) {
    return {
      ears: [WHITE, WHITE], face: [WHITE, WHITE], body: [WHITE, WHITE], stripe: null, eyes,
      pelt: { base: [WHITE, WHITE], white: 0, marks: null, isLong: look.isLonghair },
    }
  }
  const tone = (color: Color) => (look.isSilver ? mix(COLORS[color], WHITE, 0.4) : COLORS[color])
  const left = tone(look.color)
  const right = look.isTortie ? tone(look.redSide) : left
  // Points keep their color at the ears and fade it elsewhere.
  const fade = PALER[look.points]
  const plain: [string, string] = [mix(left, PALE, fade), mix(right, PALE, fade)]
  return {
    ears: [left, right],
    face: look.spotting >= 7 ? [WHITE, WHITE] : plain,
    body: look.spotting >= 3 ? [WHITE, WHITE] : plain,
    stripe: showsTabby(look) && look.pattern !== 'ticked' ? mix(left, DARK, 0.4) : null,
    eyes,
    pelt: {
      base: plain,
      white: look.spotting >= 7 ? 3 : look.spotting >= 3 ? 2 : look.spotting >= 1 ? 1 : 0,
      marks: showsTabby(look) && look.pattern !== 'ticked' ? look.pattern : null,
      isLong: look.isLonghair,
    },
  }
}
