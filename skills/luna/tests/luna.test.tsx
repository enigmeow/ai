import { expect, mock, test } from 'claude-code/testing'

// By then she has walked in, and her hello is over.
const ARRIVES = 20_000

const CELL = {
  plugin: 'luna',
  component: 'BesidePrompt',
  requestId: 'beside',
  props: { maxColumns: 40, floatRows: 8, floatColumns: 40, isWorking: false, view: {} },
} as const

for (const surface of ['terminal', 'desktop'] as const) {
  test(`Luna lives beside the prompt on ${surface}`, async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    on('audio.play', () => ({ value: undefined }))
    let isError = false
    on('env.get', () => ({ value: undefined }) as never)
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.id', () => ({ value: 'me' }))
    on('session.root', () => ({ value: '/x/ai' }))
    on('tool.call', () => (isError ? { result: 'no', isError: true } : { result: {} }) as never)
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...CELL, surface })
    await clock.advance(ARRIVES)
    const sees = async (text: RegExp) => (await ui.find({ type: 'Text', text, in: 'luna' })) !== undefined

    expect(await sees(/o\.o/)).toBe(true)

    await $.tool.call({ tool: 'Bash', command: 'git commit -m hi' })
    expect(await sees(/>w</)).toBe(true)

    isError = true
    await $.tool.call({ tool: 'Bash', command: 'false' })
    expect(await sees(/O\.O/)).toBe(true)

    await clock.advance(5 * 60_000)
    expect(await sees(/\(""?\)_|\("\)_\("\)/)).toBe(true)

    await $.command.run({ command: 'pet', args: '' } as never)
    expect(await sees(/♥/)).toBe(true)

    await $.command.run({ command: 'luna', args: 'walk' } as never)
    await clock.advance(1_000)
    expect(await sees(/"\s{3,}"/)).toBe(true)
    await clock.advance(20_000)
    expect(await sees(/"\s{3,}"/)).toBe(false)

    await $.command.run({ command: 'pet', args: '' } as never)
    await $.command.run({ command: 'luna', args: 'hide' } as never)
    expect(await ui.find({ key: 'luna' })).toBeUndefined()
    await ui.unmount()
  })
}

test('Luna roams when it is quiet, unless told not to, and eats treats', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('audio.play', () => ({ value: undefined }))
  on('env.get', () => ({ value: undefined }) as never)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.id', () => ({ value: 'me' }))
    on('session.root', () => ({ value: '/x/ai' }))
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...CELL, surface: 'terminal' })
  await clock.advance(ARRIVES)
  const sees = async (text: RegExp) => (await ui.find({ type: 'Text', text, in: 'luna' })) !== undefined
  const run = (command: string, args = '') => $.command.run({ command, args } as never)
  // Purrs keep her awake; then watch one quiet stretch.
  const roams = async () => {
    for (let i = 0; i < 7; i += 1) {
      await run('pet')
      for (let second = 0; second < 110; second += 2) {
        await clock.advance(2_000)
        if (await sees(/"\s{3,}"/)) return true
      }
    }
    return false
  }

  await run('luna', 'roam off')
  expect(await roams()).toBe(false)
  await run('luna', 'roam on')
  expect(await roams()).toBe(true)

  expect((await run('feed')).text).toMatch(/Treats so far: 1/)
  expect(await sees(/><>/)).toBe(true)
  await run('feed')
  await run('feed')
  expect((await run('feed')).text).toMatch(/full/)
  await clock.advance(11 * 60_000)
  expect((await run('feed')).text).toMatch(/Treats so far: 4/)
  await ui.unmount()
})

for (const surface of ['terminal', 'desktop'] as const) {
  test(`Luna climbs and minds the mouse on ${surface}`, async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    const sounds: string[] = []
    let asks = 0
    on('audio.play', (_, e) => {
      sounds.push(JSON.stringify(e))
      return { value: undefined }
    })
    on('model.complete', () => {
      asks += 1
      return { value: { isAnswered: true, text: 'I like that bug.', usage: {} } } as never
    })
    on('env.get', () => ({ value: undefined }) as never)
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.id', () => ({ value: 'me' }))
    on('session.root', () => ({ value: '/x/ai' }))
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    on('turn.complete', (_, e) => ({ text: e.answer }))
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...CELL, surface })
    await clock.advance(ARRIVES)
    const cat = async (text: RegExp) =>
      (await ui.find({ type: 'Text', text, in: 'luna' })) !== undefined
    const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
    const run = (args: string) => $.command.run({ command: 'luna', args } as never)
    const turn = (durationMs: number, more = {}) =>
      $.turn.complete({
        answer: 'Fixed.', durationMs, isAborted: false, turnId: 't', reason: 'answer', ...more,
      } as never)

    // The pointer: she looks, and a click pets her.
    await ui.pointer({ type: 'move', x: 0, y: 1, in: 'luna' } as never)
    await ui.advance(50)
    expect(await cat(/\(o\.o {2}\)/)).toBe(true)
    await ui.pointer({ type: 'down', x: 2, y: 1, button: 'left', in: 'luna' } as never)
    await clock.advance(10)
    expect(await cat(/♥/)).toBe(true)
    expect(sounds.some(one => one.includes('purr'))).toBe(true)

    // Help, alone or by name, hides nothing.
    for (const args of ['', 'help']) {
      const { text } = await run(args)
      for (const word of ['/pet', '/feed', 'walk', 'climb', 'status', 'hide', 'roam', 'sound', 'talk']) {
        expect(text).toContain(word)
      }
    }
    // It fits on a small screen, and so does each topic it names.
    const help = (await run('')).text ?? ''
    const topics = help.split('/luna help ')[1]?.split(/, | or /) ?? []
    expect(topics.length).toBe(5)
    for (const text of [help, ...(await Promise.all(topics.map(async (topic: string) => (await run(`help ${topic}`)).text)))]) {
      const lines = (text ?? '').split('\n')
      expect(lines.length <= 14 && lines.every((line: string) => line.length <= 86)).toBe(true)
    }
    expect(new Set(await Promise.all(topics.map(async (topic: string) => (await run(`help ${topic}`)).text))).size).toBe(5)
    expect((await run('help nonsense')).text).toBe(help)
    expect((await run('juggle')).text).toMatch(/luna help/)
    expect(await ui.find({ key: 'luna' })).toBeDefined()

    // Up over the conversation, and home again.
    await run('climb')
    let didClimb = false
    for (let i = 0; i < 300 && !didClimb; i += 1) {
      await clock.advance(200)
      didClimb = await cat(/\/ {3}\|/)
    }
    expect(didClimb).toBe(true)
    await clock.advance(60_000)
    expect(await cat(/"\s{3,}"/)).toBe(false)
    await ui.unmount()
  })

  test(`Luna speaks up, but not too often, on ${surface}`, async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    const sounds: string[] = []
    let asks = 0
    on('audio.play', (_, e) => {
      sounds.push(JSON.stringify(e))
      return { value: undefined }
    })
    on('model.complete', () => {
      asks += 1
      return { value: { isAnswered: true, text: 'I like that bug.', usage: {} } } as never
    })
    on('env.get', () => ({ value: undefined }) as never)
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.id', () => ({ value: 'me' }))
    on('session.root', () => ({ value: '/x/ai' }))
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    on('turn.complete', (_, e) => ({ text: e.answer }))
    await $.session.start({ cwd: '/', surface, isInteractive: true })
    const ui = await $.ui.mount({ ...CELL, surface })
    await clock.advance(ARRIVES)
    const cat = async (text: RegExp) =>
      (await ui.find({ type: 'Text', text, in: 'luna' })) !== undefined
    const says = async (text: RegExp) => (await ui.find({ type: 'Text', text })) !== undefined
    const run = (args: string) => $.command.run({ command: 'luna', args } as never)
    const turn = (durationMs: number, more = {}) =>
      $.turn.complete({
        answer: 'Fixed.', durationMs, isAborted: false, turnId: 't', reason: 'answer', ...more,
      } as never)

    // A remark, at most one in ten minutes, and none for a subagent.
    await $.prompt.submit({ text: 'fix it', origin: { kind: 'composer' } } as never)
    await turn(1_000, { agentId: 'a1' })
    await clock.advance(10)
    expect(asks).toBe(0)
    await turn(1_000)
    await clock.advance(10)
    expect(await says(/I like that bug/)).toBe(true)
    await turn(1_000)
    await clock.advance(10)
    expect(asks).toBe(1)

    // A long task ends with a meow; quiet when sound is off.
    await turn(180_000)
    await clock.advance(10)
    expect(sounds.filter(one => one.includes('meow')).length).toBe(1)
    await run('sound off')
    await turn(180_000)
    await clock.advance(10)
    expect(sounds.filter(one => one.includes('meow')).length).toBe(1)
    await ui.unmount()
  })

  test(`Luna suggests a break after an hour, on ${surface}`, async ($, on) => {
    const clock = mock.clock(on)
    mock.store(on)
    const sounds: string[] = []
    let asks = 0
    on('audio.play', (_, e) => {
      sounds.push(JSON.stringify(e))
      return { value: undefined }
    })
    on('model.complete', () => {
      asks += 1
      return { value: { isAnswered: true, text: 'I like that bug.', usage: {} } } as never
    })
    on('env.get', () => ({ value: undefined }) as never)
    on('command.register', (_, e) => ({ value: { command: e.name } }))
    on('session.start', (_, e) => ({ cwd: e.cwd }))
    on('session.id', () => ({ value: 'me' }))
    on('session.root', () => ({ value: '/x/ai' }))
    on('prompt.submit', (_, e) => ({ text: e.text }) as never)
    on('turn.complete', (_, e) => ({ text: e.answer }))
    await $.session.start({ cwd: '/', surface, isInteractive: true })


    const run = (args: string) => $.command.run({ command: 'luna', args } as never)

    await run('talk off')
    // Drawn only for a look: an hour of drawing is slow.
    const nudges = async () => {
      const ui = await $.ui.mount({ ...CELL, surface })
      const found = await ui.find({ type: 'Text', text: /An hour already|Paws off|Water break/ })
      await ui.unmount()
      return found !== undefined
    }
    let didNudge = false
    for (let i = 0; i < 13 && !didNudge; i += 1) {
      await clock.advance(5 * 60_000)
      await $.prompt.submit({ text: 'more', origin: { kind: 'composer' } } as never)
      didNudge = await nudges()
    }
    expect(didNudge).toBe(true)
    expect(asks).toBe(0)
  })
}

test('answers are not led by the name of the mod, and other commands are left alone', async ($, on) => {
  let drawn = ''
  on('ui.render', { component: 'CommandOutput' }, (_, e) => {
    drawn = e.props.text
    return { type: 'Text', props: {}, children: [drawn] } as never
  })
  for (const [command, text, shown] of [
    ['luna', 'luna: Luna: female, bold\nluna: x', 'Luna: female, bold\nluna: x'],
    ['pet', 'luna: Luna purrs.', 'Luna purrs.'],
    ['luna', 'Luna purrs.', 'Luna purrs.'],
    ['other', 'luna: hello', 'luna: hello'],
  ]) {
    const ui = await $.ui.mount({
      plugin: 'luna', component: 'CommandOutput', requestId: 'row', surface: 'terminal',
      props: { command, args: '', text, isErrored: false },
    } as never)
    expect(drawn).toBe(shown)
    await ui.unmount()
  }
})

test('called by name she answers, and Claude hears only what is for Claude', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const entered: { text: string; context?: readonly string[] }[] = []
  on('audio.play', () => ({ value: undefined }))
  on('env.get', () => ({ value: undefined }) as never)
  on('command.register', (_, e) => ({ value: { command: e.name } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.id', () => ({ value: 'me' }))
  on('session.root', () => ({ value: '/x/ai' }))
  on('prompt.submit', (_, e) => {
    entered.push({ text: e.text, ...(e.context ? { context: e.context } : {}) })
    return { text: e.text } as never
  })
  on('turn.complete', (_, e) => ({ text: e.answer }))
  const fills: string[] = []
  on('prompt.fill', (_, e) => {
    fills.push(e.text)
    return { isFilled: true, text: e.text } as never
  })
  on('prompt.change', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const say = (text: string, more = {}) =>
    $.prompt.submit({ text, origin: { kind: 'composer' }, wait: false, ...more } as never) as Promise<{ drop?: string }>

  const box = (text: string, kind = 'engine') => ($ as any).prompt.change({ text, cursor: 0, origin: { kind } })

  // Where she is not drawn, nobody can be calling her.
  await say('come here luna')
  expect(entered.length).toBe(1)

  const ui = await $.ui.mount({ ...CELL, surface: 'terminal' })
  await clock.advance(ARRIVES)
  const sees = async (text: RegExp) => (await ui.find({ type: 'Text', text, in: 'luna' })) !== undefined
  expect((await say('Hey luna, come play luna!  come here luna!')).drop).toMatch(/^Luna: ./)
  expect(entered.length).toBe(1)
  expect(await sees(/>w<|\^\.\^/)).toBe(true)
  // Her words are cleared from the box once; what the person types is left alone.
  await box('Something else')
  expect(fills).toEqual([])
  await box('Hey luna, come play luna!  come here luna!')
  expect(fills).toEqual([''])
  await box('Hey luna, come play luna!  come here luna!')
  expect(fills).toEqual([''])
  await clock.advance(3_000)
  expect(await sees(/"\s{3,}"/)).toBe(true)
  await clock.advance(20_000)
  await say('come here luna')
  expect(await sees(/"\s{3,}"/)).toBe(true)
  await clock.advance(20_000)
  expect((await say('are you hungry luna?')).drop).toMatch(/^Luna gobbles up a fish/)
  expect(await sees(/><>/)).toBe(true)
  await say('go to sleep luna')
  expect(await sees(/-\.-/)).toBe(true)
  await clock.advance(5_000)
  expect(await sees(/-\.-/)).toBe(true)
  await $.command.run({ command: 'luna', args: 'hide' } as never)
  await say('here kitty')
  expect(await ui.find({ key: 'luna' })).toBeDefined()
  expect(entered.length).toBe(1)

  // Claude's: work, a picture, an answer to its question.
  await say('luna, fix the tests')
  await say('come here luna', { attachments: [{ type: 'image' }] })
  await say('run the build')
  expect(entered[3]).toEqual({ text: 'run the build' })
  await $.turn.complete({ answer: 'What should I call it?', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as never)
  await say('Luna')
  expect(entered.length).toBe(5)

  await say('What is the name of my cat?')
  expect(entered[5]?.text).toBe('What is the name of my cat?')
  const told = entered[5]?.context?.join() ?? ''
  for (const fact of ['Luna', 'female', 'red mackerel tabby', 'bold', '1 treats']) expect(told).toContain(fact)
  await ui.unmount()
})
