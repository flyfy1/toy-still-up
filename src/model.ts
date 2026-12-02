// Still Up? / 还不睡: the numbers (spec section 3, tuned by the lead's "simple, fast, no waiting"). Pure: no DOM, no
// location, so `node --test` loads it. Times are seconds of play time (the clock that drives the schedule stops while
// a caught sequence plays and while a portal bubble is up).
//
// The generator is the spec's, ported exactly (same draws per event, so the same kinds in the same order for a seed);
// only its timing constants are parameters. SPEC reproduces the spec's reference night; TUNED is what the toy plays:
// a cue (light on, door open, door shut, light off) at least every ~4.5 s, and never more than ~3.2 s in a row when
// reading is unsafe, so a careful player is never sat idle for long.

export type Visit = 'pass' | 'check' | 'late' | 'twice'
export interface Ev {
  /** the corridor light comes on (play time, s) */
  t: number
  kind: Visit
  /** how long the light stays on, s after t */
  light: number
  /** the door's openings, [from, to] in s after t */
  opens: [number, number][]
}

export interface Sched {
  /** the first event at first[0] + r * first[1] */
  first: readonly [number, number]
  /** the dark gap: gap[0] + r * (gap[1] - gap[2] * hard) */
  gap: readonly [number, number, number]
  /** light on to door opening, by night 1, 2, 3+ */
  warn: readonly [number, number, number]
  passLight: number
  /** check: open this long, light off this long after it shuts */
  checkOpen: number
  tail: number
  /** late: the door opens at lateAt, open lateOpen */
  lateAt: number
  lateOpen: number
  /** twice: open, shut, open again */
  twiceOpen: number
  twiceShut: number
}

/** the spec's constants (2026-12-03): the reference night and the measured shares */
export const SPEC: Sched = {
  first: [6, 2],
  gap: [3.5, 6.5, 1],
  warn: [0.75, 0.62, 0.52],
  passLight: 2.6,
  checkOpen: 1.5,
  tail: 0.5,
  lateAt: 1.9,
  lateOpen: 1.5,
  twiceOpen: 1.2,
  twiceShut: 0.9,
}
/** what the toy plays: shorter visits and dark gaps of 1.6 to 4.2 s (night 1), the same warnings and kind mix */
export const TUNED: Sched = {
  first: [3, 1],
  gap: [1.6, 2.6, 0.3],
  warn: [0.75, 0.62, 0.52],
  passLight: 2.0,
  checkOpen: 1.1,
  tail: 0.3,
  lateAt: 1.4,
  lateOpen: 1.1,
  twiceOpen: 0.8,
  twiceShut: 0.55,
}

/** the night ends well before this much play time; the generator stops here */
export const NIGHT_S = 400

/** mulberry32, exactly as the spec writes it */
export function rng(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const hardOf = (n: number) => Math.min(Math.max(1, n) - 1, 2)
export const warnOf = (n: number, P: Sched = TUNED) => P.warn[hardOf(n)]

/** a night's events (n = 1, 2, 3 ...): the first is always a pass, the second always a check */
export function night(seed: number, n: number, P: Sched = TUNED): Ev[] {
  const r = rng(seed * 1000 + n)
  const ev: Ev[] = []
  const hard = hardOf(n)
  const warn = P.warn[hard]
  let t = P.first[0] + r() * P.first[1]
  let k = 0
  while (t < NIGHT_S) {
    const u = r()
    k++
    const kind: Visit = k === 1 ? 'pass' : k === 2 ? 'check' : u < 0.42 ? 'check' : u < 0.67 ? 'pass' : u < 0.85 ? 'late' : 'twice'
    const e: Ev = { t, kind, light: 0, opens: [] }
    if (kind === 'pass') e.light = P.passLight
    if (kind === 'check') {
      e.opens = [[warn, warn + P.checkOpen]]
      e.light = warn + P.checkOpen + P.tail
    }
    if (kind === 'late') {
      e.opens = [[P.lateAt, P.lateAt + P.lateOpen]]
      e.light = P.lateAt + P.lateOpen + P.tail
    }
    if (kind === 'twice') {
      const b = warn + P.twiceOpen + P.twiceShut
      e.opens = [[warn, warn + P.twiceOpen], [b, b + P.twiceOpen]]
      e.light = b + P.twiceOpen + P.tail
    }
    ev.push(e)
    t += e.light + P.gap[0] + r() * (P.gap[1] - P.gap[2] * hard)
  }
  return ev
}

/** where the night is at play time t: the event whose light is on (or null), and the opening in progress */
export interface At {
  /** index of the event whose light is on, or -1 */
  i: number
  /** seconds since that event's light came on */
  rel: number
  /** the opening in progress: its index in opens, and seconds since it started; or null */
  open: { j: number; since: number; left: number } | null
  /** the index of the next event to start (for the scheduler's wake-up) */
  next: number
}
export function at(evs: readonly Ev[], t: number): At {
  // the events are sorted and never overlap
  let lo = 0
  let hi = evs.length
  while (lo < hi) {
    const m = (lo + hi) >> 1
    if (evs[m].t <= t) lo = m + 1
    else hi = m
  }
  const i = lo - 1
  if (i >= 0 && t < evs[i].t + evs[i].light) {
    const e = evs[i]
    const rel = t - e.t
    let open: At['open'] = null
    e.opens.forEach(([a, b], j) => {
      if (rel >= a && rel < b) open = { j, since: rel - a, left: b - rel }
    })
    return { i, rel, open, next: lo }
  }
  return { i: -1, rel: 0, open: null, next: lo }
}

// ---------------------------------------------------------------- reading, heat, the clock
/** a chapter is this many seconds of reading; 14 of them run 23:00 to 06:00 */
export const CH_S = 5
export const CHAPTERS = 14
export const CH_MIN = 30
/** a press turns the device on after this long; released sooner it is a tap and never lights anything */
export const ON_MS = 150
/** the door takes this long to swing: the glow is not seen before it */
export const GRACE = 0.15
/** a caught sequence: glow out, input ignored, the door stays open, the line shows */
export const CAUGHT_S = 2.0
/** three overacting taps in one opening */
export const TAPS_OUT = 3

/** heat: up while on, down while off, clamped; hot from HOT. The torch has none. Tuned with the shorter gaps so that
 *  a careful player is (almost) never hot and a greedy one usually is (test/model.test.ts). */
export const HEAT = { up: 1 / 8, down: 1 / 3.5, max: 1.3, hot: 1 } as const
export const heatStep = (h: number, on: boolean, dt: number) =>
  Math.min(HEAT.max, Math.max(0, h + (on ? dt * HEAT.up : -dt * HEAT.down)))
/** the glow's three looks: cool below 0.6, warm from 0.6, hot (orange, wisps) from 1 */
export const heatLook = (h: number): 0 | 1 | 2 => (h >= HEAT.hot ? 2 : h >= 0.6 ? 1 : 0)

/** minutes after 23:00 when `ch` chapters are done (0 to 420) */
export const minutesAt = (ch: number, frac = 0) => Math.min(CHAPTERS * CH_MIN, Math.round((ch + frac) * CH_MIN))
/** HH:MM for minutes after 23:00 */
export function clock(min: number) {
  const m = (23 * 60 + Math.max(0, Math.round(min))) % (24 * 60)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** the devices, in the order Mum takes them: the phone, the old phone from under the pillow, the torch and a paperback */
export type Device = 0 | 1 | 2
export const hasHeat = (d: Device) => d !== 2

/** New Year's Eve (除夕), 5 February 2027 (device date; ?date= overrides): the light is on all night, the door never
 *  opens; chapter 3 makes you sleepy, and at the end of chapter 4 you fall asleep. */
export const isEve = (d: Date) => d.getFullYear() === 2027 && d.getMonth() === 1 && d.getDate() === 5
export const EVE_SLEEPY = 3
export const EVE_END = 4

/** `?zz=` (minutes reached, for a recipient): accepted when ^\d{1,3}$ and at most 420 */
export function parseZz(raw: string | null): number | null {
  const m = /^\d{1,3}$/.exec(raw || '')
  if (!m) return null
  const v = Number(m[0])
  return v <= CHAPTERS * CH_MIN ? v : null
}

// ---------------------------------------------------------------- caught
export type How = 0 | 1 | 2 // seen, hot, overacting
/** seen: the device is on while a door is open, after the swing */
export const seen = (on: boolean, open: At['open']) => on && !!open && open.since >= GRACE
