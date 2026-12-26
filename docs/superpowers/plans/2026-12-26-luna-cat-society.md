# Luna's Cat Society Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cats from other sessions visit: with news when their session needs the person, and for fun when it is quiet.

**Architecture:** Every session publishes one small record in the mod's shared store and reads the others'. Pure modules decide who a cat is, who visits and what happens; `register.tsx` does the timing, storage and drawing. The host session decides who appears on it.

**Tech Stack:** Claude Code mod API, TypeScript/TSX, `claude plugin test`.

**Spec:** `docs/superpowers/specs/2026-12-26-luna-cat-society-design.md`

## Global Constraints

- No conversation text, command or question in any record: project name, cat, state and times only.
- No AI calls for any of this. News always interrupts play. At most three visitors.
- Heartbeat older than 30 s: the record is ignored.
- Sessions meet only when they load Luna from the same place (the store is per install source).

## Review Focus

- `/clear` changes the session id mid-process: the old record goes, the cat stays.
- Two sessions in one folder: neither overwrites the other's record.
- A session is killed while its cat is visiting: she leaves within 30 s.
- The need is answered while she is mid-walk: she turns back, no yowl.
- A narrow window: visitors are left out before Luna is.

## Files (under `skills/luna/`)

- `hooks/cats.ts`: identity. `hooks/visits.ts`: who visits and why. `hooks/social.ts`: events and friendships.
- `hooks/register.tsx`, `hooks/cat.ts`, `types/index.d.ts`: wiring, art, contract.
- `tests/cats.test.ts`, `tests/visits.test.ts`, `tests/social.test.ts`, `tests/society.test.tsx`

### Task 1: Spike (throwaway, outside the repo)

- [ ] Two real sessions each read the other's record within 5 s.
- [ ] A permission prompt and a question are each noticed within 5 s of showing, and so is their end.
- [ ] Stop and report if either fails.

### Task 2: Separate cats

**Produces:** `type Cat = { name: string; coat: Coat; temper: 'bold'|'shy'|'thief'|'grump'|'sleepy' }`; `catFor(project: string, littermate: number): Cat`; `paint(row, coat)`.

- [ ] Tests: `catFor('ai', 0)` is Luna, orange; the same project always gives the same cat; littermate 1 has the same coat and another name; no other project is given the name Luna.
- [ ] Implement, draw the session's own cat, run all tests.

### Task 3: Records and news visits

**Produces:** `type Need = 'blocked'|'asked'|'finished'|null`; `type Presence = { id; project; cat; need: Need; needSince; needId; typedAt; beat }`; `endsWithQuestion(answer: string): boolean`; `visitors(all: Presence[], me: string, shooed: string[], now: number): Visit[]` with `Visit = { from: Presence; stage: 'sit'|'tap'|'yowl'|'pass' }`.

- [ ] Tests: blocked sits at 30 s, taps at 90 s, yowls at 180 s; asked sits at 120 s, taps at 420 s, never yowls; finished passes once; only the session typed in last hosts; no visit to oneself; blocked first, then longest waiting, three at most; shooed and stale records are left out; a published record holds no text from the prompt or answer.
- [ ] Implement, wire events, draw visitors and "gone visiting, back soon", click to shoo, one meow at yowl, `/luna visits on|news|off`.
- [ ] Each Review Focus line gets a test here.

### Task 4: Social visits

**Produces:** `type Event = 'sniff'|'nap'|'chase'|'theft'|'spot'|'hiss'`; `pickEvent(a: Cat, b: Cat, score: number, roll: number): Event`; `befriend(score: number, event: Event): number`; `drift(score: number, days: number): number`.

- [ ] Tests: friends nap and never hiss; rivals steal and hiss; scores stay in -10..10 and drift to 0; theft never takes a count below 0; about one visit an hour, never the same cat twice running; news ends an event at once.
- [ ] Implement, wire, add `/luna friends`, update `/luna help` and the README.

### Task 5: Live check

- [ ] Three real sessions: a blocked one's cat arrives, escalates and leaves on the answer.
