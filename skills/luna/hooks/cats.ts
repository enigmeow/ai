import type { Cat, Coat, Temper } from '../types'

type Paint = { fur: string; patch: string; eyes: string }

export const COATS: Record<Coat, Paint> = {
  orange: { fur: '#E08A3C', patch: '#E08A3C', eyes: '#3FA66B' },
  gray: { fur: '#8C97A6', patch: '#8C97A6', eyes: '#D9A514' },
  brown: { fur: '#A9744F', patch: '#A9744F', eyes: '#3FA66B' },
  lilac: { fur: '#A78BD0', patch: '#A78BD0', eyes: '#4A90D9' },
  tuxedo: { fur: '#6F7480', patch: '#B9BEC8', eyes: '#3FA66B' },
  calico: { fur: '#C98A4B', patch: '#8A7F78', eyes: '#4A90D9' },
}

const NAMES = [
  'Pixel', 'Mochi', 'Biscuit', 'Widget', 'Olive', 'Pepper', 'Waffles', 'Domino',
  'Ziggy', 'Clementine', 'Moss', 'Noodle', 'Juniper', 'Tofu', 'Bramble', 'Pickles',
  'Marble', 'Socks', 'Dumpling', 'Fig', 'Hazel', 'Gizmo', 'Truffle', 'Beans',
]
const OTHER_COATS: Coat[] = ['gray', 'brown', 'lilac', 'tuxedo', 'calico']
const TEMPERS: Temper[] = ['bold', 'shy', 'thief', 'grump', 'sleepy']

const LUNA_LIVES_IN = 'ai'

const hash = (text: string): number => {
  let value = 2166136261
  for (const char of text) {
    value = Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0
  }
  // Mix the high bits down, so that short names spread out.
  value = Math.imul(value ^ (value >>> 15), 2246822507) >>> 0
  return (value ^ (value >>> 13)) >>> 0
}

export const projectName = (root: string): string =>
  (root.split(/[\\/]/).filter(Boolean).pop() ?? 'home').replace(/[^\x20-\x7e]/g, '?').slice(0, 20)

// The same project always gets the same cat; a second session there, a littermate.
export const catFor = (project: string, littermate: number): Cat => {
  const seed = hash(project)
  const isLunas = project === LUNA_LIVES_IN
  if (isLunas && littermate === 0) return { name: 'Luna', coat: 'orange', temper: 'bold' }

  return {
    name: NAMES[(seed + littermate * 7) % NAMES.length] ?? 'Pixel',
    coat: isLunas ? 'orange' : (OTHER_COATS[(seed >>> 8) % OTHER_COATS.length] ?? 'gray'),
    temper: TEMPERS[((seed >>> 16) + littermate) % TEMPERS.length] ?? 'bold',
  }
}
