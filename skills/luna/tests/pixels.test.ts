import { expect, test } from 'claude-code/testing'

import { cardOf, newFounder } from '../hooks/cattery'
import { FACE_WIDTH, gazes, homePicture, kittenPicture, outPicture } from '../hooks/pixels'
import type { Picture } from '../hooks/pixels'

const MOODS = ['idle', 'playing', 'happy', 'puffed', 'purring', 'eating', 'stretching', 'asleep'] as const
const POSES = ['left', 'right', 'sit', 'climb', 'tap', 'yowl', 'nap', 'hiss'] as const
const widths = (picture: Picture) => picture.map(row => row.reduce((sum, run) => sum + [...run.text].length, 0))
const cats = Array.from({ length: 60 }, (_, i) => cardOf(newFounder([], `project-${i}#0`)))
const COLOR = /^#[0-9A-F]{6}$/

test('every pose of every coat fits its place, in real colors', () => {
  const wrong: string[] = []
  const check = (what: string, picture: Picture, rows: number, width: number) => {
    const isRight = picture.length === rows && widths(picture).every(one => one <= width) && picture.flat().every(run =>
      (run.text.trim() === '' || COLOR.test(run.color ?? '')) && (run.bg === undefined || COLOR.test(run.bg)))
    if (!isRight) wrong.push(what)
  }
  for (const { fur, coat } of cats) {
    for (let beat = 0; beat < 4; beat += 1) {
      for (const mood of MOODS) for (const isSmall of [false, true]) check(`${coat} ${mood}`, homePicture(fur, mood, beat, isSmall), 3, 11)
      for (const pose of POSES) {
        check(`${coat} ${pose}`, outPicture(fur, pose, beat, false, true), 5, 13)
        check(`${coat} ${pose} low`, outPicture(fur, pose, beat, false, false), 3, 13)
        check(`${coat} ${pose} small`, outPicture(fur, pose, beat, true, true), 3, 13)
      }
      check(`${coat} kitten`, kittenPicture(fur, beat, beat * 7), 3, 7)
    }
    for (const gaze of gazes(fur, false)) check(`${coat} gaze`, gaze, 3, FACE_WIDTH)
  }
  expect(wrong).toEqual([])
})

test('she looks where the pointer is, and different coats look different', () => {
  const [left, middle, right] = gazes(cardOf(newFounder([], 'ai#0')).fur, false).map(one => JSON.stringify(one))
  expect(new Set([left, middle, right]).size).toBe(3)
  expect(new Set(cats.map(cat => JSON.stringify(homePicture(cat.fur, 'idle', 0, false)))).size > 25).toBe(true)
})

test('a cat from an older session, without a pelt, is still drawn', () => {
  const { pelt: _, ...fur } = cardOf(newFounder([], 'ai#0')).fur
  expect(outPicture(fur, 'sit', 0, false, true).length).toBe(5)
})
