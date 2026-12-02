// node --test test/  (Node 23+ strips the types). The generator reproduces the spec's reference night with the spec's
// constants (section 3, computed 2026-12-03 by /tmp/agent-tasks/toys-batch9/calc/sneak.mjs); the tuned schedule keeps
// the kind mix and meets the lead's rule (a cue every 2 to 5 s, never more than about 3 s when reading is unsafe); the
// heat punishes the greedy player and not the careful one.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CHAPTERS, CH_MIN, CH_S, type Ev, HEAT, SPEC, TUNED, at, clock, heatLook, heatStep, isEve, minutesAt, night, parseZz, seen, warnOf } from '../src/model.ts'

const r2 = (x: number) => Math.round(x * 100) / 100

test('the spec reference: night(7, 1), first eight events', () => {
  const ev = night(7, 1, SPEC).slice(0, 8)
  assert.deepEqual(ev.map((e) => r2(e.t)), [7.93, 16.51, 27.96, 38.78, 47.52, 57.55, 68.43, 75.9])
  assert.deepEqual(ev.map((e) => e.kind), ['pass', 'check', 'check', 'pass', 'check', 'check', 'check', 'late'])
  // the spec's event shapes
  assert.deepEqual(ev[1].opens, [[0.75, 2.25]])
  assert.equal(r2(ev[1].light), 2.75)
  assert.equal(ev[0].light, 2.6)
  assert.deepEqual(ev[7].opens, [[1.9, 3.4]])
})

/** every seed 0..1999 of night n */
const all = (n: number, P = TUNED) => Array.from({ length: 2000 }, (_, s) => night(s, n, P))

test('the tuned night keeps the kind order and the mix (the same draws per event)', () => {
  // the same seed gives the same kinds as the spec's generator, event for event
  for (const s of [0, 7, 42, 1999])
    for (const n of [1, 2, 3]) {
      const a = night(s, n, SPEC).map((e) => e.kind)
      const b = night(s, n, TUNED).map((e) => e.kind)
      assert.deepEqual(b.slice(0, a.length), a.slice(0, b.length))
    }
  const cnt: Record<string, number> = { pass: 0, check: 0, late: 0, twice: 0 }
  let N = 0
  for (const ev of all(1)) {
    assert.equal(ev[0].kind, 'pass')
    assert.equal(ev[1].kind, 'check')
    for (const e of ev) {
      cnt[e.kind]++
      N++
    }
  }
  // the spec's measured shares: pass 26 %, check 42 %, late 17 %, twice 14 %
  assert.ok(Math.abs(cnt.pass / N - 0.26) < 0.02, `pass ${cnt.pass / N}`)
  assert.ok(Math.abs(cnt.check / N - 0.42) < 0.02, `check ${cnt.check / N}`)
  assert.ok(Math.abs(cnt.late / N - 0.17) < 0.02, `late ${cnt.late / N}`)
  assert.ok(Math.abs(cnt.twice / N - 0.14) < 0.02, `twice ${cnt.twice / N}`)
  assert.deepEqual([1, 2, 3, 4].map((n) => warnOf(n)), [0.75, 0.62, 0.52, 0.52])
})

/** every moment something changes: light on, door open, door shut, light off */
function cues(ev: Ev[]) {
  const c: number[] = [0]
  for (const e of ev) {
    c.push(e.t)
    for (const [a, b] of e.opens) c.push(e.t + a, e.t + b)
    c.push(e.t + e.light)
  }
  return c
}

test('the lead rule: a cue every 2 to 5 s, and never more than ~3.2 s of light on in a row', () => {
  for (const n of [1, 2, 3]) {
    let maxGap = 0
    let maxLight = 0
    let sumGap = 0
    let nGap = 0
    for (const ev of all(n)) {
      const c = cues(ev)
      // between one light-on and the next: the time with no light at all (the reading time)
      for (let i = 0; i < ev.length; i++) {
        maxLight = Math.max(maxLight, ev[i].light)
        if (i) {
          const g = ev[i].t - ev[i - 1].t - ev[i - 1].light
          assert.ok(g >= 1.6 - 1e-9, `gap ${g}`)
          maxGap = Math.max(maxGap, g)
          sumGap += g
          nGap++
        }
      }
      // the first cue comes within 4 s of the start
      assert.ok(c[1] <= 4)
      // cue to cue never more than 4.2 s (the longest dark gap)
      for (let i = 1; i < c.length; i++) assert.ok(c[i] - c[i - 1] <= 4.2 + 1e-9)
    }
    assert.ok(maxGap <= 4.2 + 1e-9, `night ${n} max gap ${maxGap}`)
    assert.ok(maxLight <= 3.2, `night ${n} longest light ${maxLight}`)
    // light on to next light on: about every 4 to 5 s on average
    const mean = sumGap / nGap
    assert.ok(mean > 2.3 && mean < 3.0, `night ${n} mean gap ${mean}`)
  }
  // the four visits on night 1 (warning 0.75 s)
  const k = (kind: string) => night(7, 1).find((e) => e.kind === kind)!
  assert.equal(k('pass').light, 2.0)
  assert.deepEqual(k('check').opens.map((o) => o.map(r2)), [[0.75, 1.85]])
  assert.equal(r2(k('check').light), 2.15)
  assert.deepEqual(k('late').opens.map((o) => o.map(r2)), [[1.4, 2.5]])
  assert.equal(r2(k('late').light), 2.8)
})

/** simulated play of night 1 at 20 Hz; returns hot doors / doors, and the reading share */
function play(policy: (lightOn: boolean, open: boolean) => boolean) {
  let hot = 0
  let doors = 0
  let reading = 0
  let total = 0
  const dt = 0.05
  for (let s = 0; s < 2000; s++) {
    const ev = night(s, 1)
    let h = 0
    let wasOpen = false
    // about one night: 14 chapters of 5 s reading, or 200 s
    let read = 0
    for (let t = 0; t < 200 && read < CHAPTERS * CH_S; t += dt) {
      const a = at(ev, t)
      const open = !!a.open
      if (open && !wasOpen) {
        doors++
        if (h >= HEAT.hot) hot++
      }
      wasOpen = open
      const on = policy(a.i >= 0, open)
      if (on) read += dt
      h = heatStep(h, on, dt)
      total += dt
    }
    reading += read
  }
  return { hot: hot / doors, share: reading / total }
}

test('heat: the careful player is never hot, the greedy one usually is', () => {
  // careful: reads whenever the corridor is dark
  const careful = play((light) => !light)
  // greedy: reads through every light and stops only while a door is open
  const greedy = play((_light, open) => !open)
  assert.equal(careful.hot, 0)
  assert.ok(greedy.hot > 0.6, `greedy hot at ${greedy.hot}`)
  // the careful player still reads more than half the time
  assert.ok(careful.share > 0.5, `careful reads ${careful.share}`)
  // the spec's heat table, in the tuned rate (h = s / 8 from cold)
  assert.deepEqual([3, 5, 8, 10].map((s) => r2(Math.min(1.3, s * HEAT.up))), [0.38, 0.63, 1, 1.25])
  let h = 1.3
  let n = 0
  while (h >= 1) {
    h = heatStep(h, false, 0.01)
    n++
  }
  assert.ok(Math.abs(n * 0.01 - 1.05) < 0.03)
  assert.deepEqual([0, 0.59, 0.6, 0.99, 1, 1.3].map(heatLook), [0, 0, 1, 1, 2, 2])
})

test('where the night is: light, opening, grace', () => {
  const ev = night(7, 1)
  const c = ev[1]
  assert.equal(c.kind, 'check')
  assert.equal(at(ev, c.t - 0.01).i, -1)
  assert.equal(at(ev, c.t + 0.1).i, 1)
  assert.equal(at(ev, c.t + 0.1).open, null)
  const o = at(ev, c.t + 0.8).open!
  assert.equal(r2(o.since), 0.05)
  // within the swing the glow is not seen; after it, it is
  assert.equal(seen(true, o), false)
  assert.equal(seen(true, at(ev, c.t + 0.95).open), true)
  assert.equal(seen(false, at(ev, c.t + 0.95).open), false)
  assert.equal(at(ev, c.t + c.light + 0.01).i, -1)
  assert.equal(at(ev, c.t + c.light + 0.01).next, 2)
})

test('the clock, the dates, the link', () => {
  assert.equal(clock(0), '23:00')
  assert.equal(clock(minutesAt(2)), '00:00')
  assert.equal(clock(minutesAt(4)), '01:00')
  assert.equal(clock(minutesAt(14)), '06:00')
  assert.equal(minutesAt(20), CHAPTERS * CH_MIN)
  const d = (s: string) => new Date(`${s}T12:00:00`)
  assert.ok(isEve(d('2027-02-05')) && !isEve(d('2027-02-04')) && !isEve(d('2027-02-06')) && !isEve(d('2026-02-05')))
  assert.equal(parseZz('420'), 420)
  assert.equal(parseZz('421'), null)
  assert.equal(parseZz('0'), 0)
  assert.equal(parseZz('1000'), null)
  assert.equal(parseZz('4a'), null)
  assert.equal(parseZz(null), null)
})
