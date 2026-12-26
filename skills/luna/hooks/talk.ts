import type { Temper } from '../types'

// What the person wants of the cat, from a message meant for it.
export type Heard =
  | 'scold' | 'feed' | 'sleep' | 'play' | 'explore' | 'home' | 'come' | 'praise' | 'greet' | 'unsure'

const words = (text: string): string[] => text.split(' ')

// In order: "bad kitty, come here" is a scolding.
const ASKS: readonly [Exclude<Heard, 'unsure'>, readonly string[]][] = [
  ['scold', words('no bad naughty')],
  ['feed', words('hungry treat treats fish snack snacks food eat dinner breakfast feed')],
  ['sleep', words('sleep sleepy nap bed bedtime goodnight night')],
  ['play', words('play chase pounce zoom zoomies yarn catch playtime')],
  ['explore', words('explore climb wander stroll roam walk adventure')],
  ['home', words('home down')],
  ['come', words('come here pspsps psps pspspsps')],
  ['praise', words('good love pretty cute beautiful best sweet adorable purr pet pets cuddle cuddles snuggle boop thank thanks')],
  ['greet', words('hey hi hello morning')],
]
const SMALL_WORDS = words(
  "oh ok okay on over to from there up go get have want wanna do some time for now please then let us let's lets "
  + "me my i you you're your are is it it's a an the and or so very such little girl boy baby cat who who's whos "
  + 'with sit lap again more where what up sup doing how',
)
// Where she may go. These are words of work too, so they count only after one of the openers.
const PLACES = words('screen window whole all around across side edge corner top bottom left right outside this')
const OPENERS = words("go come play explore climb wander stroll roam walk chase get let's lets")
const POLITE = words('hey hi hello ok okay oh now please good girl boy')
const KNOWN = new Set([...ASKS.flatMap(([, them]) => them), ...SMALL_WORDS, ...PLACES])
const ANY_CAT = ['kitty', 'kitten']
const LONGEST = 90

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Null unless the message names the cat and every other word is one people say to cats.
// Anything in doubt belongs to Claude: losing a request is worse than missing a cuddle.
export const hear = (text: string, name: string, didClaudeAsk: boolean): Heard | null => {
  const said = text.trim().toLowerCase().replace(/[’‘]/g, "'")
  if (said === '' || said.length > LONGEST || said.includes('\n')) return null
  const call = new RegExp(`(?<![\\w'-])(?:${[name.toLowerCase(), ...ANY_CAT].map(escaped).join('|')})(?![\\w'-])`, 'g')
  const rest = said.replace(call, ' ')
  if (rest === said || !/^[a-z' ,.!?~]*$/.test(rest)) return null
  const others = rest.split(/[^a-z']+/).filter(word => word !== '')
  if (!others.every(word => KNOWN.has(word))) return null
  const opener = others.find(word => !POLITE.includes(word)) ?? ''
  if (others.some(word => PLACES.includes(word)) && !OPENERS.includes(opener)) return null
  const heard = ASKS.find(([, them]) => others.some(word => them.includes(word)))?.[0]
  // "Luna", or "no, Luna", may be the answer to what Claude just asked.
  if (didClaudeAsk && (heard === undefined || heard === 'scold')) return null
  return heard ?? (others.length === 0 ? 'greet' : 'unsure')
}

// Whether a message to Claude may be about the cat, so that Claude should be told of it.
export const mentionsCat = (text: string, name: string): boolean =>
  new RegExp(`(?<!\\w)(?:${escaped(name)}|cats?|kitty|kitties|kittens?|meow|critter)(?!\\w)`, 'i').test(text)

const REPLIES: Record<Heard, readonly string[]> = {
  scold: ["That wasn't me.", 'I regret nothing.', '...I meant to do that.'],
  feed: ['Fish! My favorite.', 'Nom nom nom.', 'I was starving.'],
  sleep: ['Fine. Five minutes.', 'Zzz...', 'Good night.'],
  play: ['Zoomies! Catch me!', 'Pounce!', 'You are it!'],
  explore: ['Off I go!', 'Adventure!', 'I shall inspect the top.'],
  home: ['Fine, fine.', 'I was done anyway.'],
  come: ['Coming!', 'Here I am!', 'You called?'],
  praise: ['Prrrrrr.', 'I know.', 'A little to the left.'],
  greet: ['Mrow!', 'Hello, human.', 'Meow.'],
  unsure: ['Mrow?', '*tilts head*', '*blinks slowly*'],
}
const MOODY: Record<Temper, Partial<Record<Heard, readonly string[]>>> = {
  bold: {},
  shy: { come: ['...okay.', '*creeps closer*'], praise: ['*hides face* Prrr.'], greet: ['...hi.'] },
  thief: { come: ['Got snacks?', 'I took nothing.'], praise: ['Still not giving it back.'], scold: ['What fish?'] },
  grump: { come: ['Ugh. Fine.'], praise: ['Hmph. Prrr.'], greet: ['What.'], play: ['One zoom. One.'] },
  sleepy: { come: ['*yawn* Coming...'], greet: ['Mm? Hi.'], play: ['*yawn* Okay, zoom.'], sleep: ['Finally.'] },
}
const REFUSALS: Partial<Record<Temper, string>> = { grump: 'No.', sleepy: 'Five more minutes.' }

// What the cat makes of it. Some cats come only when they feel like it.
export const respond = (heard: Heard, temper: Temper, roll: number): { will: boolean; line: string } => {
  const refusal = REFUSALS[temper]
  if (refusal !== undefined && (heard === 'come' || heard === 'play') && roll < 0.3) return { will: false, line: refusal }
  const lines = [...(MOODY[temper][heard] ?? REPLIES[heard])]
  return { will: true, line: lines[Math.floor(roll * lines.length) % lines.length] ?? 'Mrow.' }
}
