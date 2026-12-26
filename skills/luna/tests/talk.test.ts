import { expect, test } from 'claude-code/testing'

import { hear, mentionsCat, respond } from '../hooks/talk'

test('what is said to a cat is heard', () => {
  for (const [text, heard] of [
    ['Hey luna, come play luna!  come here luna!', 'play'], ['Luna, come here!', 'come'], ['here kitty kitty', 'come'],
    ['good girl, Luna', 'praise'], ['I love you luna', 'praise'], ['are you hungry luna?', 'feed'],
    ['Luna, go to sleep', 'sleep'], ['luna go explore', 'explore'], ['get down from there luna!', 'home'],
    ['Hi Luna', 'greet'], ['LUNA!!!', 'greet'], ['luna what are you doing?', 'unsure'], ['bad kitty', 'scold'],
    ['Luna, you’re so cute', 'praise'], ['luna, go play on the screen', 'play'], ['hey luna, please go explore the whole window', 'explore'],
    ['Luna, climb to the top!', 'explore'], ['go play outside kitty', 'play'], ['come over to this side luna', 'come'],
  ] as const) expect([text, hear(text, 'Luna', false)]).toEqual([text, heard])
  expect(hear('come here Pixel 2', 'Pixel 2', false)).toBe('come')
})

test('work, and anything in doubt, goes to Claude', () => {
  for (const text of [
    "Luna's walk is broken, fix it", 'What is the name of my cat?', 'luna, fix the tests', 'make luna climb higher',
    'does luna sleep too much?', 'come here', 'good job', 'luna.ts', 'pet luna 3 times', '/luna walk', 'commit and push luna',
    'feed luna\nand run the tests', 'luna-cat', 'add treats to luna', 'why did luna come here',
    `luna ${'come '.repeat(30)}`, '', 'yes, luna', 'play', 'lunar play', 'install kitty', 'luna? come here domino',
    'the luna screen is down', 'luna window', 'is luna on the left or right', 'the walk on the luna screen', 'luna, all good',
  ]) expect([text, hear(text, 'Luna', false)]).toEqual([text, null])
  // Answers to a question of Claude's.
  for (const text of ['Luna', 'luna!', 'no, luna']) expect(hear(text, 'Luna', true)).toBe(null)
  expect(hear('come here luna', 'Luna', true)).toBe('come')
})

test('Claude is told of the cat only when a message may be about it', () => {
  for (const text of ['What is the name of my cat?', 'is Luna a girl?', 'tell me about my kitten']) expect(mentionsCat(text, 'Luna')).toBe(true)
  for (const text of ['fix the category page', 'concatenate these', 'run the tests', 'lunar']) expect(mentionsCat(text, 'Luna')).toBe(false)
})

test('temperament decides how, and sometimes whether', () => {
  for (let roll = 0; roll < 1; roll += 0.05) {
    expect(respond('come', 'bold', roll).will).toBe(true)
    expect(respond('feed', 'grump', roll).will).toBe(true)
    for (const temper of ['bold', 'shy', 'thief', 'grump', 'sleepy'] as const) {
      for (const heard of ['scold', 'feed', 'sleep', 'play', 'explore', 'home', 'come', 'praise', 'greet', 'unsure'] as const) {
        const { line } = respond(heard, temper, roll)
        expect(line.length > 0 && line.length <= 36).toBe(true)
      }
    }
  }
  expect(respond('come', 'grump', 0.1)).toEqual({ will: false, line: 'No.' })
})
