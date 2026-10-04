import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'
import { crossings, limits, notice, refusal, resetNotice } from './crossings'
import type { Limit } from './crossings'
import { formatUsage } from './format'
import { parseGoal, pausedLine } from './goal'
import { afterCompact, compactInstructions, handoffAsk, towardCompaction } from './handoff'
import type { Goal, Handoff, Pending, Waiting, Warned } from '../types'

const NAME = 'usage'

/** How long after a window's stated reset time the session is prompted, so the reset has taken hold. */
const GRACE_MS = 60_000

// The settings (`userConfig`), read when the module loads; a change in /config reloads it.
let fiveHourPercent = 90
let sevenDayPercent = 90
let limitPercent = 90
let handoffAt = 0.85

/** The alert threshold of a rate-limit window, by its name: the five-hour one, a seven-day one, or any other. */
const thresholdFor = (name: string) => (name === 'five_hour' ? fiveHourPercent : name.startsWith('seven_day') ? sevenDayPercent : limitPercent)

const percentOption = (value: unknown, fallback: number) => (typeof value === 'number' && value > 0 && value <= 100 ? value : fallback)

const describe = () =>
  [
    'Reads your own token usage for this session: how full the context window is (tokens used, window size, percent, tokens left),',
    'each rate-limit window with its percent used and reset time, and the session cost. These are the figures /context and /usage show the person.',
    'Call it before starting long work, when deciding whether to delegate or wrap up, or when asked how close you are to running out.',
    'Pass detail "summary" for a per-category estimate of what fills the context (fast, local) or "full" for exact per-category counts (slower).',
    `You are also told, without calling it, when a rate limit crosses its alert threshold (LIMIT CROSSED: five-hour ${fiveHourPercent}%, weekly ${sevenDayPercent}%); subagents and workflows are refused from then until it resets.`,
    'With no goal, report work you are leaving for the reset with detail "paused-work" and note: only a session that did so is prompted at the reset (LIMIT RESET).',
    'The output lists the goal as this mod tracks it and its last few events.',
    'As automatic compaction nears you are asked (COMPACTION SOON) to write a handoff file; report it with detail "handoff-written" and path, and the mod compacts and prompts you to continue.',
    'Tests, each marked as a test: detail "test-alert" sends a sample LIMIT CROSSED note, "test-reset" a sample LIMIT RESET prompt a second later,',
    'and "test-limit" acts as if a made-up rate limit crossed now and resets in two minutes.',
  ].join(' ')

const warned = atom({ plugin: 'token-gauge', key: 'warned' } as const, [] as Warned)
const pending = atom({ plugin: 'token-gauge', key: 'pending' } as const, {} as Pending)
const goal = atom({ plugin: 'token-gauge', key: 'goal' } as const, null as Goal)
const log = atom({ plugin: 'token-gauge', key: 'log' } as const, [] as string[])
const handoff = atom({ plugin: 'token-gauge', key: 'handoff' } as const, null as Handoff)
const waiting = atom({ plugin: 'token-gauge', key: 'waiting' } as const, null as Waiting)

// A reload drops the timers with the module; `pending` is the host's, and session.start arms them again from it.
const timers = new Map<string, Timer>()

/** Keeps the last few things the mod did, with the time, for the usage tool to show. */
async function record($: EngineInterface, line: string): Promise<void> {
  const at = new Date(await $.clock.now()).toISOString().slice(11, 19)

  await update($, log, l => [...l, `${at}Z ${line}`].slice(-8))
}

/** Tells the person (a toast) and the model (a row it reads at its next step) at once. */
async function deliver($: EngineInterface, toast: string, text: string): Promise<boolean> {
  $.ui.toast(toast)

  // A session that takes no plugin rows (settings hooks off) refuses the note; the toast still tells the person.
  const isSent = await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } }).then(r => r.deny === undefined, () => false)

  await record($, `note ${isSent ? 'sent' : 'refused'}: ${toast}`)

  return isSent
}

/** Tells the person and starts a turn with `text` once the session is idle: what resumes paused work. */
async function wake($: EngineInterface, toast: string, text: string): Promise<void> {
  $.ui.toast(toast)
  await record($, `prompt queued: ${toast}`)
  // Not awaited by callers' dispatches: the call resolves only as the prompt's own turn starts.
  void $.prompt.submit({ text }).then(
    r => record($, r.drop === undefined ? `prompt started a turn: ${toast}` : `prompt dropped (${r.drop}): ${toast}`),
    (x: unknown) => record($, `prompt failed (${String(x).slice(0, 80)}): ${toast}`),
  )
}

/** Runs the built-in /goal with `args`, off the calling dispatch; this mod's own command hook lets it through. */
function runGoal($: EngineInterface, args: string, what: string): void {
  $.clock.after(300, () => {
    void record($, `/goal ${what} queued`)
    void $.command.run({ command: 'goal', args }).then(
      () => record($, `/goal ${what} ran`),
      (x: unknown) => record($, `/goal ${what} failed (${String(x).slice(0, 80)})`),
    )
  })
}

/**
 * Marks a goal in force as paused and queues the built-in's clear. KNOWN GAP: the queued clear runs only once
 * the session is idle, and a goal holds the turn open, so a goal in force is not actually stopped by this
 * (README §6). Answers the condition, or undefined when there was no goal to pause.
 */
async function pauseGoalFor($: EngineInterface, why: string): Promise<string | undefined> {
  const g = await read($, goal)

  if (g === null || g.paused !== undefined || g.tentative) return undefined

  await update($, goal, () => ({ condition: g.condition, paused: why }))
  runGoal($, 'clear', `clear (paused for ${why})`)

  return g.condition
}

/** Sets the paused goal again, as a new goal with the same condition, and says why. */
async function resumeGoal($: EngineInterface, g: { condition: string }, toast: string, text: string): Promise<void> {
  await update($, goal, () => ({ condition: g.condition }))
  await deliver($, toast, `${text} The goal paused for it is being set again: ${g.condition}`)
  runGoal($, g.condition, 'set again')
}

/**
 * A rate limit reset. A goal paused for it is set again (unless another limit is still waited on); work Claude
 * said it left for the reset gets a prompt; a session with neither is told nothing but a toast.
 */
async function afterReset($: EngineInterface, name: string, detail: string): Promise<void> {
  const g = await read($, goal)

  if (g !== null && g.paused === name) {
    const other = Object.keys(await read($, pending)).find(k => k !== name)

    if (other === undefined) return resumeGoal($, g, `${name} limit reset: goal resumed`, `[token-gauge] LIMIT RESET: the ${name} rate limit (${name}) ${detail}.`)

    await update($, goal, () => ({ condition: g.condition, paused: other }))
    await record($, `${name} reset; goal still paused for ${other}`)
    $.ui.toast(`${name} reset; goal still paused for ${other}`)

    return
  }

  const work = await read($, waiting)

  if (work === null) {
    $.ui.toast(`${name} limit reset`)

    return record($, `${name} reset: nothing was paused here, no prompt`)
  }

  if (Object.keys(await read($, pending)).some(k => k !== name)) return record($, `${name} reset: another limit still waited on, work stays paused`)

  await update($, waiting, () => null)
  await wake($, `${name} limit reset: Claude prompted to resume`, resetNotice(name, detail, work))
}

/**
 * Compacts between turns once the handoff is written, then starts the work again: the goal paused for it set
 * again, or a prompt. A turn still running refuses the compaction; the handoff stays `ready` and the next
 * measurement tries again.
 */
async function compactAndContinue($: EngineInterface): Promise<void> {
  const h = await read($, handoff)

  if (h === null || h.stage !== 'ready' || h.path === undefined) return

  const path = h.path
  const done = await $.session.compact({ instructions: compactInstructions(path) }).then(
    r => (r.skip === undefined ? '' : `skipped (${r.skip})`),
    (x: unknown) => `refused (${String(x).slice(0, 80)})`,
  )

  if (done !== '') return record($, `compaction ${done}; will retry`)

  await update($, handoff, () => null)
  await record($, 'compacted after handoff')

  const g = await read($, goal)

  if (g !== null && g.paused === 'compaction') await resumeGoal($, g, 'compacted: goal resumed', afterCompact(path))
  else await wake($, 'compacted: Claude prompted to continue', afterCompact(path))
}

/** Asks for the handoff when the context nears automatic compaction; once it is written, compacts after the turn. */
async function onContext($: EngineInterface, percent: number | undefined): Promise<void> {
  const h = await read($, handoff)

  if (h !== null && h.stage === 'ready') {
    // Out of this dispatch: the compaction runs between turns, not inside the measurement of one.
    $.clock.after(500, () => void compactAndContinue($))

    return
  }

  if (percent === undefined || percent < 50) {
    if (h !== null) await update($, handoff, () => null)

    return
  }

  const toward = await $.session.usage({ breakdown: 'summary' }).then(u => towardCompaction(u.context), () => undefined)

  if (toward === undefined) return
  if (toward < handoffAt * 0.6 && h !== null) await update($, handoff, () => null)

  if (toward >= handoffAt && h === null) {
    await update($, handoff, () => ({ stage: 'asked' as const }))
    await deliver($, `context ${Math.round(toward * 100)}% of the way to compaction: Claude asked for a handoff`, handoffAsk(Math.round(toward * 100)))
  }
}

function disarm(name: string): void {
  timers.get(name)?.cancel()
  timers.delete(name)
}

/** Runs once, a little after the limit's reset time, unless the limit was seen to reset before then. */
async function onReset($: EngineInterface, name: string, at: number): Promise<void> {
  timers.delete(name)
  if ((await read($, pending))[name] === undefined) return

  await update($, pending, p => Object.fromEntries(Object.entries(p).filter(([k]) => k !== name)))
  await update($, warned, w => w.filter(k => k !== name))
  await afterReset($, name, `window was due to reset at ${new Date(at).toISOString()} and that time has passed`)
}

function arm($: EngineInterface, name: string, at: number, now: number): void {
  disarm(name)
  timers.set(
    name,
    $.clock.after(Math.max(0, at - now) + GRACE_MS, () => void onReset($, name, at)),
  )
}

/** Rate limits newly past the threshold: marks a goal in force as paused, and tells the model which limit it was. */
async function onCrossed($: EngineInterface, crossed: readonly Limit[], all: readonly Limit[], suffix = ''): Promise<void> {
  const first = crossed[0]
  const paused = first === undefined ? undefined : await pauseGoalFor($, first.name)

  const threshold = first === undefined ? limitPercent : thresholdFor(first.name)

  await deliver($, `${crossed.map(l => `${l.name} ${Math.round(l.percent)}%`).join(', ')}: past ${threshold}%, Claude told to wind down`, notice(crossed, all, threshold, paused) + suffix)
}

/** A made-up rate limit that crosses now and resets in two minutes, through the same code a real one runs. */
async function testLimit($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  const at = now + 120_000 - GRACE_MS
  const sample: Limit[] = [{ name: 'test', label: 'a made-up limit', percent: limitPercent, resetsAt: new Date(at).toISOString() }]

  await update($, pending, p => ({ ...p, test: at }))
  arm($, 'test', at, now)
  await onCrossed($, sample, sample, ' THIS IS A TEST: no real limit crossed. End your turn; the reset follows in two minutes.')
}

function testReset($: EngineInterface): void {
  $.clock.after(1000, () => void wake($, 'token-gauge: test reset', `${resetNotice('test', 'is a made-up limit', 'nothing; this is a test.')} THIS IS A TEST: nothing reset; reply in one line that the test prompt arrived.`))
}

/** The real rate limits now past the threshold (never the made-up test one): what refuses a heavy tool call. */
async function overNow($: EngineInterface): Promise<string[]> {
  return (await read($, warned)).filter(name => name !== 'test' && name !== 'context')
}

export const register: Register = (on, options) => {
  fiveHourPercent = percentOption(options.fiveHourPercent, 90)
  sevenDayPercent = percentOption(options.sevenDayPercent, 90)
  limitPercent = percentOption(options.limitPercent, 90)
  handoffAt = percentOption(options.handoffPercent, 85) / 100

  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: NAME,
      description: describe(),
      inputSchema: {
        type: 'object',
        properties: {
          detail: {
            type: 'string',
            enum: ['none', 'summary', 'full', 'handoff-written', 'paused-work', 'test-alert', 'test-reset', 'test-limit'],
            description: 'Per-category context breakdown, a report (handoff written, work paused for a reset), or a test of an alert; default none.',
          },
          path: { type: 'string', description: 'With detail "handoff-written": the absolute path of the handoff file.' },
          note: { type: 'string', description: 'With detail "paused-work": what is left to resume at the reset and where it is recorded. Empty clears it.' },
        },
      },
    })

    const now = await $.clock.now()

    for (const [name, at] of Object.entries(await read($, pending))) arm($, name, at, now)

    return next(e)
  })

  on('tool.call', { tool: 'mcp__token-gauge__usage' }, async ($, e) => {
    const detail = (e as { detail?: unknown }).detail

    if (detail === 'handoff-written') {
      const path = (e as { path?: unknown }).path

      if (typeof path !== 'string' || path.trim() === '') return { result: 'Pass path: the absolute path of the handoff file you wrote.' }

      await update($, handoff, () => ({ stage: 'ready' as const, path: path.trim() }))
      await pauseGoalFor($, 'compaction')

      return { result: 'Handoff noted. End your turn now: the conversation is compacted, then you are prompted to read the handoff and continue.' }
    }

    if (detail === 'paused-work') {
      const note = (e as { note?: unknown }).note
      const text = typeof note === 'string' ? note.trim() : ''

      await update($, waiting, () => (text === '' ? null : text))

      return { result: text === '' ? 'Cleared: this session is not prompted at a reset.' : 'Noted: this session is prompted with it when the rate limit resets.' }
    }

    if (detail === 'test-alert') {
      const sample = [{ name: 'test', label: 'a made-up limit', percent: limitPercent }]
      const isSent = await deliver($, 'token-gauge: test alert', `${notice(sample, sample, limitPercent)} THIS IS A TEST: no limit crossed, do not wind down.`)

      return { result: isSent ? 'Test alert sent: it appears as a note in the conversation.' : 'The toast was shown, but the session refused the note.' }
    }

    if (detail === 'test-reset') {
      testReset($)

      return { result: 'Test reset queued: it starts a turn of its own once this turn ends.' }
    }

    if (detail === 'test-limit') {
      await testLimit($)

      return { result: 'Test limit crossed; it resets in two minutes. With paused work reported, a LIMIT RESET prompt arrives then.' }
    }

    const usage = await $.session.usage(detail === 'summary' || detail === 'full' ? { breakdown: detail } : undefined)
    const g = await read($, goal)
    const work = await read($, waiting)
    const events = await read($, log)

    return {
      result: [
        formatUsage(usage, Date.now()),
        `Alerts: five-hour limit at ${fiveHourPercent}%, weekly at ${sevenDayPercent}%, other rate limits at ${limitPercent}%, compaction handoff at ${Math.round(handoffAt * 100)}% of the way to compaction.`,
        g === null ? 'Goal: none tracked.' : g.paused !== undefined ? pausedLine(g.condition, g.paused) : `Goal (${g.tentative ? 'proposed, not yet seen in force' : 'in force'}): ${g.condition}`,
        work === null ? '' : `Work left for the reset: ${work}`,
        events.length > 0 ? `Recent token-gauge events:\n${events.map(l => `  ${l}`).join('\n')}` : '',
      ].filter(Boolean).join('\n'),
    }
  })

  // Past a rate limit, nothing that fans work out is started; the made-up test limit refuses nothing.
  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    const over = await overNow($)

    return over.length > 0 ? { deny: refusal('Agent', over, thresholdFor(over[0] ?? '')) } : next(e)
  })

  on('tool.call', { tool: 'Workflow' }, async ($, e, next) => {
    const over = await overNow($)

    return over.length > 0 ? { deny: refusal('Workflow', over, thresholdFor(over[0] ?? '')) } : next(e)
  })

  // /goal as the built-in has it, plus pause and resume, and a record of the condition.
  on('command.run', { command: 'goal' }, async ($, e, next) => {
    if (e.origin.kind === 'plugin' && e.origin.name === $.plugin.name) return next(e)

    const ask = parseGoal(e.args)
    const g = await read($, goal)

    if (ask.kind === 'pause') {
      if (g === null || g.tentative) return { text: 'No goal is set, so there is nothing to pause.' }
      if (g.paused !== undefined) return { text: pausedLine(g.condition, g.paused) }

      await next({ ...e, args: 'clear' })
      await update($, goal, () => ({ condition: g.condition, paused: 'user' }))

      return { text: pausedLine(g.condition, 'user') }
    }

    if (ask.kind === 'resume') {
      if (g === null || g.paused === undefined) return { text: 'No paused goal to resume.' }

      await update($, goal, () => ({ condition: g.condition }))

      return next({ ...e, args: g.condition })
    }

    if (ask.kind === 'view' && g !== null && g.paused !== undefined) return { text: pausedLine(g.condition, g.paused) }
    if (ask.kind === 'clear') await update($, goal, () => null)
    if (ask.kind === 'set') await update($, goal, () => ({ condition: ask.condition }))

    return next(e)
  })

  // A goal Claude proposed is tentative: the person may decline it. The first Stop it holds open confirms it.
  on('tool.call', { tool: 'ProposeGoal' }, async ($, e, next) => {
    const r = await next(e)

    if (r.deny === undefined && r.isError === undefined) await update($, goal, () => ({ condition: e.condition, tentative: true as const }))

    return r
  })

  // Observes the Stop event and passes its result on unchanged. The goal is a Stop hook that holds the turn open
  // until its condition is met: a Stop held open confirms a proposed goal is in force, and a Stop nothing holds
  // open means the goal is over (met, judged impossible, cleared, or a proposal declined), so it is dropped.
  on('classic.Stop', async ($, e, next) => {
    const r = await next(e)
    const g = await read($, goal)

    if (g === null || g.paused !== undefined) return r

    if (r.block === undefined) {
      await update($, goal, () => null)
      await record($, g.tentative ? 'proposed goal not in force: dropped' : 'goal over (met, impossible or cleared): no longer tracked')
    } else if (g.tentative) {
      await update($, goal, () => ({ condition: g.condition }))
    }

    return r
  })

  // A compaction that comes by another road (the threshold, /compact) still carries the handoff's path in its summary.
  on('session.compact', async ($, e, next) => {
    const h = await read($, handoff)

    if (h === null || h.path === undefined || e.agentId !== undefined || e.trigger === 'plugin' || e.trigger === 'precompute') return next(e)

    return next({ ...e, instructions: [e.instructions, compactInstructions(h.path)].filter(Boolean).join(' ') })
  })

  on('session.measure', async ($, e, next) => {
    // The context is not wound down for: nearing compaction it gets a handoff, a compaction and a fresh start.
    const all = limits(e).filter(l => l.name !== 'context')
    const before = (await read($, warned)).filter(name => name !== 'test' && name !== 'context')
    const { over, crossed } = crossings(all, before, thresholdFor)
    const cleared = before.filter(name => !over.includes(name))
    const now = await $.clock.now()
    const waitingOn = { ...(await read($, pending)) }

    for (const l of all) {
      const at = l.resetsAt === undefined ? NaN : Date.parse(l.resetsAt)

      if (over.includes(l.name) && !Number.isNaN(at) && waitingOn[l.name] !== at) {
        waitingOn[l.name] = at
        arm($, l.name, at, now)
      }
    }

    for (const name of cleared) {
      delete waitingOn[name]
      disarm(name)
    }

    await update($, warned, () => over)
    await update($, pending, () => waitingOn)

    if (crossed.length > 0) await onCrossed($, crossed, all)

    // A rate limit seen back under the threshold before its timer ran: the paused goal set again, or a prompt.
    for (const name of cleared) await afterReset($, name, `is back to ${Math.round(all.find(l => l.name === name)?.percent ?? 0)}% used`)

    await onContext($, e.context.percent)

    return next(e)
  })
}
