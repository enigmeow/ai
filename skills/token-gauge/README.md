# token-gauge

> **Status:** v0.8.0, 2026-10-04, on Claude Code 2.1.288. 19 unit tests pass. The automatic goal pause was reworked on 2026-10-04 (the mod's Stop hook lifts a paused goal's hold; owner approved the edit by hand). **That rework is unit-tested only: run the live test in §6 first.**

A Claude Code mod (a plugin of function hooks). It lets Claude see its own token usage, warns it before a rate limit runs out, wakes the session when the limit resets, adds pause and resume to `/goal`, and has Claude write itself a handoff before a compaction.

This file is for the next Claude session that picks this up, and for the owner.

## 1. Where it lives and how it loads

- **Canonical copy: `~/.claude/skills/token-gauge/`** (this folder). Claude Code auto-loads plugins from `~/.claude/skills/<name>` at session start, as `token-gauge@skills-dir`. **Edit this copy.**
- It was developed in `~/.claude/dev-mods/ecd0abec-ca8d-4115-be22-4edfe7e2627e/token-gauge/`, a folder tied to that one session (hot-reloading). That copy is stale the moment this one is edited; ignore it.
- It is per machine, not per account. Other machines, cloud sessions and the VPS do not have it. Not in git.
- If the skills folder turns out not to load somewhere (desktop app, SDK), the alternative is `CLAUDE_CODE_PLUGIN_DIRS` in the `env` block of `~/.claude/settings.json`.
- Sessions already running when it changes do not pick it up until they restart.

## 2. What it does

| Feature | Behaviour |
|---|---|
| **Usage tool** `mcp__token-gauge__usage` | Returns context tokens / window / percent / left, each rate-limit window (percent used, reset time), session cost, the goal as the mod tracks it, and the mod's last six events. `detail: "summary"` or `"full"` adds the per-category breakdown `/context` shows. |
| **LIMIT CROSSED** | When a **rate limit** reaches its alert threshold (settings `fiveHourPercent` for the five-hour window, `sevenDayPercent` for any seven-day window, `limitPercent` for any other; each default 90), a note is appended to the conversation naming the limit, plus a toast. It tells Claude to wind down: finish the step, start nothing new, save, record where it stopped, tell the user. Once per crossing; re-arms if the limit drops back. |
| **Heavy tool calls refused** (fix 5) | While a real rate limit is past the threshold, the `Agent` and `Workflow` tools are denied with a message naming the limit (two `tool.call` hooks in `register.ts`). Allowed again once the limit is back under. The made-up test limit refuses nothing. |
| **LIMIT RESET** (fix 2) | A timer is set for the limit's `resetsAt` + 60 s (`GRACE_MS`). When it fires, **only a session with something paused is prompted**: a goal the mod paused, or work Claude reported with `detail: "paused-work", note`. The prompt starts a turn by itself and quotes the note. A session with nothing paused gets a toast and a log line, no turn. If a measurement shows the limit back under the threshold first, this happens then and the timer is cancelled. |
| **`/goal pause`, `/goal resume`** | The mod intercepts the built-in `/goal`. Typed by the person, pause runs the built-in `/goal clear` and remembers the condition; resume sets the same condition again. `/goal` shows a paused goal. Everything else passes through. |
| **Goal tracking** (fixes 3, 4) | The mod hooks the `classic.Stop` event (result passed on unchanged unless its goal is paused). A goal is a Stop hook that holds the turn open, so: a Stop that nothing holds open means the goal is over (met, impossible, cleared) and the mod drops it; a goal Claude proposed (`ProposeGoal`) is only **tentative** until a Stop is seen held open, is never paused or resumed while tentative, and is dropped at the next Stop if the person declined it. |
| **Limit-aware goal** | At a rate-limit crossing the mod marks a goal in force as paused. The goal stays set; while it is paused, the mod's `classic.Stop` hook removes the goal's `block` from the Stop result, so Claude's turn can end. At the reset the pause comes off and a prompt starts a turn, and the goal holds the session to its condition again, with its turn count intact. If another limit is still over its threshold at that point, it stays paused for that one. Reworked 2026-10-04; unit-tested, not yet run live. |
| **Compaction handoff** | At the handoff threshold (setting `handoffPercent`, default 85) of the way to the auto-compaction point (the window less the autocompact buffer), Claude gets a `COMPACTION SOON` note: write a handoff file, report its path with `detail: "handoff-written", path`, end the turn. The mod then compacts between turns (summary told to keep the path) and prompts Claude to read the handoff and continue; an active goal is paused for it (the same Stop-hook pause as for a rate limit) and carries on after. |

The context window does **not** trigger the wind-down (it did in v0.2 to v0.4). The handoff flow replaced it.

**Settings (fix 1):** `fiveHourPercent`, `sevenDayPercent`, `limitPercent` and `handoffPercent` are `userConfig` fields in `plugin.json`, so they are rows in `/config` and are stored in settings under `pluginConfigs`. The usage tool prints the values in force ("Alerts: ...").

## 3. Files

| File | What |
|---|---|
| `.claude-plugin/plugin.json` | Manifest; names `types/index.d.ts` as the state contract. |
| `hooks/hooks.json` | Points at `register.ts`. |
| `hooks/register.ts` | All hooks and everything that touches `$`: `session.start` (register tool, re-arm timers), `tool.call` (the usage tool and its modes; `ProposeGoal`), `command.run` on `goal`, `session.compact`, `session.measure`. |
| `hooks/crossings.ts` | Pure: which limits are over, which newly crossed, the note texts. |
| `hooks/format.ts` | Pure: the usage tool's text. |
| `hooks/goal.ts` | Pure: parse `/goal` arguments; the "Goal paused" line. |
| `hooks/handoff.ts` | Pure: distance to compaction; the handoff, summary and after-compaction texts. |
| `types/index.d.ts` | State contract: `warned`, `pending`, `goal`, `log`, `handoff`, `waiting`. |
| `hooks/*.test.ts` | 19 tests; the five fixes of 2026-10-03 are the ones named `fix 1` to `fix 5`. |

## 4. Working on it

```bash
cd ~/.claude/skills/token-gauge
claude plugin validate .      # must pass (one warning: no author)
claude plugin test .          # 19 pass
```

Type-check: once the engine has loaded the mod it lays `.claude-plugin/types/` and `tsc -p .` works. Before that, use a tsconfig outside the folder that includes the API types file the `plugin-authoring` skill names plus `hooks/` and `types/`. Load the `plugin-authoring` skill before editing; it says where the API types are for the running build.

## 5. Gotchas learned the hard way

- **A custom tool's `result` must be a string** (or content blocks). Returning an object passed the tests and failed live.
- **`$` may only be passed to functions declared at the top of the hooks module file.** A closure inside `register` that takes `$` stops the module loading. That is why every `$`-using helper is a top-level function in `register.ts` and the other files are pure.
- **State contract:** `types/index.d.ts` must have a top-level `export type` and no `export {}`, or validate says the keys are not declared.
- **`$.prompt.submit` and `$.command.run` resolve only when the queued turn or command actually runs.** Never await them inside a hook the turn is waiting on. Calling `prompt.submit` un-awaited from inside a `tool.call` hook silently did nothing; calling it from a `$.clock.after` callback worked.
- **`$.session.compact` rejects while a turn runs.** It is called from a 500 ms timer after `session.measure`, and retried at the next measurement if refused.
- **Timers die on reload and restart.** `pending` is in `$.state`, and `session.start` re-arms from it.
- **In tests**, a hook registered by the test stands in for the engine. Operations (`tool.register`, `session.usage`, `ui.toast`) answer `{ value }`; events answer their own result. A `session.append` stand-in cannot store a row (it must call `next`, and nothing is beneath it), so tests assert on toasts instead. `clock.now` needs `mock.clock(on)`. A `session.compact` stand-in must return at least one message.
- The mod's own `/goal` runs carry `origin: { kind: 'plugin', name: 'token-gauge' }`; the `command.run` hook lets those through without touching state.
- `'test'` is filtered out of `warned` in the measure hook so the made-up test limit does not look like a cleared real one.

- **`claude plugin test` can refuse to run** with "hooks modules are turned off in this process: the rollout switch was saved off by an earlier session". Running Claude Code once (`claude -p "Reply ok." --model haiku`) refreshed it and the tests ran again. If it returns after that, mods are turned off remotely.
- **`on(event, { tool }, …)` wants a literal tool name.** A loop over an array of names does not type-check; write one `on` per tool.
- **A command the mod queues (`$.command.run`) runs only when the session is idle,** however long that takes. A queued `/goal <condition>` from a test reset sat through a whole goal and then set that goal a second time once the first one finished. Do not leave such a command queued behind a goal.
- **Claude Code's permission check (auto mode) blocks some edits to this mod as "self-modification":** adding a tool mode that let Claude set its own goal, and making the Stop hook lift a goal's hold. Ordinary edits were allowed. The first was dropped; the second was made on 2026-10-04 after the owner switched to manual approval and approved it at the prompt (saying yes in chat did not clear the check). A blocked write is the owner's to make or allow; do not route around it.
- **Options are per plugin id.** The settings stored for `token-gauge@skills-dir` apply to this folder loaded at session start; a development copy loaded another way is a different id and keeps its defaults.

## 6. What is proven and what is not

**Proven live (2026-10-03, in the building session):**

- The usage tool returns real figures, including the breakdown.
- `test-alert`: the LIMIT CROSSED note arrives in the conversation.
- `test-reset`: the LIMIT RESET prompt starts a turn by itself (through the timer path).

**More proven live during the goal run (2026-10-03):**

- The mod tracked a goal typed as `/goal …` through its command hook.
- **Fix 4:** when the goal was judged met, the mod logged "goal over (met, impossible or cleared): no longer tracked".
- `claude plugin configure token-gauge@skills-dir` lists the four options (none set, so defaults apply).

**Found live on 2026-10-03, with a real goal running:**

- **The first design of the automatic goal pause did not work.** A goal is "a session-scoped Stop hook": when Claude tries to end its turn, the hook blocks the stop and feeds back "continue". The session therefore never goes idle while a goal is in force, and the queued `/goal clear` that v0.5 to v0.7 relied on never ran. (In v0.5 it also failed outright: `$.command.run` rejects when called from inside a `tool.call` hook.) What did work in that test: the mod tracked the typed goal, the LIMIT CROSSED note arrived mid-goal, and the reset timer fired two minutes later.
- **Reworked in v0.8.0 (2026-10-04).** The `classic.Stop` hook now calls `next(e)` and drops `block` from the result while the mod's goal is marked paused; `pauseGoalFor` and `resumeGoal` no longer queue any `/goal` command. Claude Code's auto-mode permission check twice denied Claude writing this as **self-modification** (the mod overrides the goal's hold on the model that wrote it), including after the owner said yes in chat. The owner then switched the session to manual approval and approved the edit at the prompt. If this hook needs changing again, expect the same: it needs the owner's approval at a prompt, not in conversation.
- **Not yet seen live.** The test: set a cheap goal, have Claude call the usage tool with `detail: "test-limit"`, and check that (a) Claude's turn ends instead of being pushed on, (b) two minutes later a LIMIT RESET prompt starts a turn and the goal holds again. The usage tool's event log should show `goal paused (test)`, `stop allowed: goal paused (test)`, `goal resumed`.
- Typed `/goal pause` and `/goal resume` still use the older route (the built-in's clear, then set again), so they restart any turn count in the condition. They could be moved onto the Stop-hook route.
- Typing a multi-line paste of `/goal ...` arrives as a pasted attachment, not a command. Paste it as one line.

**Loose ends from the building session:**

- The owner opened `/config` three times and dismissed it; nobody confirmed whether the four option rows show there. `/plugin configure token-gauge@skills-dir` is the other way in.
- No real rate limit has crossed yet. The seven-day window was at 89% when the session ended, resetting 2026-10-05 07:00 UTC, so the first real LIMIT CROSSED is likely in whichever session is running then.
- Left out on purpose: carrying a goal's turn count across a resume, and an outside job to reopen the session at a reset if the process is not running.

**Not proven live. Test these next, in this order:**

1. **Does it load in a fresh session?** Open a new session and ask Claude to call the usage tool.
2. **The reworked goal pause (v0.8.0), live.** A goal never goes idle between turns (answered 2026-10-03), which is why the pause now works through the Stop hook. Run the test described above under "Not yet seen live".
   - Test: set a cheap goal (`/goal the file /tmp/goal-test.txt contains the word done`, pasted as one line), then have Claude call the usage tool with `detail: "test-limit"`.
   - Expected: Claude's turn ends without being pushed on; two minutes later a LIMIT RESET prompt starts a turn and the goal holds again. The built-in goal is never cleared or set again.
   - Then call the usage tool: "Recent token-gauge events" should show `goal paused (test)`, `stop allowed: goal paused (test)`, `goal resumed`.
   - If the turn is still pushed on: the goal's Stop hook is not reaching the mod's `classic.Stop` hook as a `block`. Log what `next(e)` returns there before changing anything else.
3. **`/goal pause` and `/goal resume` typed by hand** against the real built-in. Unknown: what the built-in prints, and whether its `clear` output shows through.
4. **A real rate-limit crossing and reset.** The seven-day window was at 89% on 2026-10-03, resetting 2026-10-05 07:00 UTC. Unknown: whether the figure after a reset arrives before the 60 s grace, and what `resetsAt` looks like for every window kind.
5. **The handoff flow end to end:** the 85% trigger, the plugin-triggered compaction, and the prompt afterwards. Cheapest way: lower the compaction point for a test session (`/autocompact 200k`) so it triggers early. Unknown: whether `$.session.compact` succeeds when called this way, and whether the summary really keeps the handoff path.
6. **Goal plus compaction.** Claude Code's docs do not say whether an active goal survives a compaction, only that an overflow auto-compaction could not clear ends the goal. Watch what the goal checker does after a compaction.
7. **Restart survival:** do `pending`, `goal` and `handoff` survive a full Claude Code restart with `--continue`, and do the timers re-arm?

**Known weaknesses (by design, not yet fixed):**

- Goal tracking reads any held-open Stop as "the goal is in force" and any Stop not held open as "the goal is over". Another Stop hook that blocks (from settings or another plugin) would be misread as a goal. Unit-tested only; the real `ProposeGoal` and a real goal ending have not been watched.
- If the built-in pauses a goal itself on a rate-limit error and the Stop is not held open, the mod drops its record of the goal; the built-in goal is still set.
- A typed `/goal resume` sets the condition as a new goal, so a turn count written into the condition ("stop after 20 turns") starts over. The automatic pause and resume do not have this problem.
- While a goal is paused, the Stop hook drops **any** `block` on the Stop result, not only the goal's: another Stop hook that wanted to hold the turn open is overridden too.
- Only `Agent` and `Workflow` are refused past the limit. A long Bash command, or one already running, is not stopped.
- A session is prompted at the reset only if Claude remembered to report paused work; if it winds down without reporting, nothing wakes it.
- The reset timer lives in the running process: the terminal must stay open and the machine awake.
- Alerts are checked between steps. A single long command or subagent run finishes before Claude reads the note.
- Rate-limit figures are whatever the last API response reported; they were not compared against the `/usage` screen.

## 7. Test modes of the usage tool

| `detail` | What it does |
|---|---|
| `test-alert` | Sends a sample LIMIT CROSSED note, marked as a test. |
| `test-reset` | One second later, queues a sample LIMIT RESET prompt, marked as a test. |
| `test-limit` | Acts as if a made-up rate limit crossed now and resets in two minutes, through the real code path (pauses and resumes an active goal). |
| `handoff-written` + `path` | Not a test: reports that the handoff file is written, which arms the compaction. |
| `paused-work` + `note` | Not a test: reports work left for the rate-limit reset, so this session is prompted then. An empty note clears it. |

## 8. Background

- Claude Code's `/goal` (docs: https://code.claude.com/docs/en/goal.md): a separate model checks the condition after every turn; no token budget, no pause command; pauses by itself only on a rate-limit error. Codex's `/goal` has pause, resume and a token budget, which is what prompted these additions.
- Auto-compaction cannot be disabled, only moved (`/autocompact`, `autoCompactWindow`). On a 1M window it fires near 967K tokens.
