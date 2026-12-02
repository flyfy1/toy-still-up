// Still Up? / 还不睡: under the quilt with a phone. Hold anywhere: the screen comes on (150 ms after the press), the
// tent glows and the chapter fills. Let go: dark. The corridor light comes on under the door every few seconds;
// sometimes the door opens. The numbers and the night's schedule are model.ts; the room and the lights art.ts.
//
// One canvas. The room is baked (dark; lit by the open door, cut to the wedge; dawn), the glows are baked sprites
// drawn with 'lighter'. Frames run only while something moves or the device is on; idle in the dark there are none,
// and a timer wakes the loop for the next cue. A `?shot=` still is the real state at a scripted moment.
import {
  CAUGHT_S, CHAPTERS, CH_S, type Device, EVE_END, EVE_SLEEPY, type How, ON_MS, TAPS_OUT, type Visit,
  at, clock, hasHeat, heatStep, isEve, minutesAt, night, seen,
} from './model'
import {
  CAT, CLOCK, FONT, GLOW_BOX, type GlowKind, GLOW_COL, SH, SW, type Spr, bakeClock, bakeGlow, doorLeaf, drawBook, drawCatEyes,
  drawDoorway, drawHem, drawMouth, drawPhone, drawRoom, drawStrip, drawWisps, mk, mouthClip, put, wedgeMask,
} from './art'

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const SEED = Number.isFinite(Number(Q.get('seed'))) && Q.get('seed') !== null ? Number(Q.get('seed')) : Math.floor(Math.random() * 1e6)
const qnum = (k: string, lo: number, hi: number) => {
  const v = Number(Q.get(k))
  return Q.get(k) !== null && Number.isFinite(v) && v >= lo && v <= hi ? v : null
}
export const today = () => {
  const q = Q.get('date')
  if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return new Date(`${q}T12:00:00`)
  return new Date()
}

export interface Words {
  /** "第 {n} 章" / "Chapter {n}" */
  chapter: (n: number) => string
  /** the chapter's text on the screen (by chapter) */
  page: (n: number) => string
  /** 「呼……」 */
  snore: string
}
export type Caught = { how: How; ch: number; device: Device; catches: number; night: number }
export interface GameHooks {
  onReady(): void
  /** the first hold of the visit */
  onFirst?(): void
  /** any press */
  onTouch?(): void
  /** a chapter finished (1..14) */
  onChapter?(n: number, night: number): void
  /** the corridor light came on: the visit, the device on or off, the event's index in the night */
  onCorridor?(visit: Visit, on: boolean, k: number, night: number): void
  /** a visit ended without a catch */
  onSurvived?(visit: Visit): void
  /** a door opened while the device was off (the fake sleep); `duck`: it was on within the last second */
  onDoorDark?(duck: boolean): void
  /** a fake snore (a tap during an opening): 1, 2, 3 */
  onSnore?(n: number): void
  onCaught?(c: Caught): void
  /** the caught sequence is over; the next device is out (or the night is lost) */
  onCaughtDone?(c: Caught): void
  /** the glow turned orange for the first time this night */
  onHot?(): void
  /** a door opened on 10 s of unbroken torch reading */
  onTorchCold?(): void
  onDawn?(night: number, catches: number, ms: number): void
  onLost?(night: number, ch: number): void
  /** New Year's Eve: sleepy after chapter 3, asleep at the end of chapter 4 */
  onEve?(stage: 'sleepy' | 'end', ch: number): void
  /** a new night started (2, 3, ...) */
  onNight?(n: number): void
  onTap?(what: 'cat' | 'clock'): void
  /** the corridor light, for the sound: on / off; the door: open / shut */
  onCue?(what: 'light' | 'dark' | 'open' | 'shut'): void
  /** the device came on / went off (the sound) */
  onDevice?(on: boolean): void
  /** a beat of the heat while reading */
  onPulse?(heat: number): void
}
export interface Hud {
  ch: number
  prog: number
  min: number
  heat: number
  device: Device
  catches: number
  night: number
  on: boolean
}
export interface GameApi {
  snapshot(): HTMLCanvasElement
  hud(): Hud
  catAt(): readonly [number, number]
  phoneAt(): readonly [number, number]
  /** the schedule's clock stops while true (a portal bubble is up) */
  hold(paused: boolean): void
  dispose(): void
}

interface Layout {
  W: number
  H: number
  k: number
  dpr: number
  ox: number
  oy: number
}
export function layoutFor(W: number, H: number): Layout {
  const dpr = Math.min(window.devicePixelRatio || 1, SHOT ? 8 : 2)
  // scaled by height (capped at 1.6) and centred; on a narrow phone, by width
  const k = Math.min(H / SH, 1.6, W / 380)
  return { W, H, k, dpr, ox: (W / k - SW) / 2, oy: Math.max(0, (H / k - SH) / 2) }
}
export function sceneToScreen(x: number, y: number): [number, number] {
  const L = layoutFor(innerWidth, innerHeight)
  return [(x + L.ox) * L.k, (y + L.oy) * L.k]
}

type Mode = 'intro' | 'play' | 'caught' | 'dawn' | 'over'
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const ease = (t: number) => t * t * (3 - 2 * t)

export function startGame(host: HTMLElement, hooks: GameHooks, words: Words): GameApi {
  const cv = document.createElement('canvas')
  cv.style.position = 'fixed'
  cv.style.left = '0'
  cv.style.top = '0'
  cv.style.touchAction = 'none'
  host.appendChild(cv)
  const g = cv.getContext('2d', { alpha: false })!
  let L = layoutFor(innerWidth, innerHeight)

  const eve = isEve(today()) && SHOT !== 'dark'
  // ---------------------------------------------------------------- state
  let nightN = qnum('night', 1, 9) ?? 1
  let evs = eve ? [] : night(SEED, nightN)
  let mode: Mode = 'intro'
  let ch = clamp(Math.round(qnum('ch', 1, CHAPTERS) ?? 1) - 1, 0, CHAPTERS - 1)
  let prog = 0
  let heat = qnum('heat', 0, 1.3) ?? 0
  let device = (qnum('device', 0, 2) ?? 0) as Device
  let catches = 0
  let hotSaid = false
  /** play time: performance.now() minus the paused stretches, from the first hold */
  let t0 = 0
  let pausedAt: number | null = null
  let bubble = false
  let now = performance.now()
  const playT = () => (mode === 'intro' ? 0 : ((pausedAt ?? now) - t0) / 1000)
  // the press
  let down = false
  let downAt = 0
  let on = false
  let offAt = -1e9
  let unbroken = 0
  let pulseAt = 0
  let lift = 0
  // the corridor, as last seen by step()
  let evI = -1
  let openKey = ''
  let stripA = 0
  let doorU = 0
  let taps = 0
  let snoreAt = -1e9
  let catEyes = 0
  let catTapAt = -1e9
  let caught: Caught | null = null
  let caughtAt = 0
  let caughtEnd = 0
  let nightStart = 0
  let dawnAt: number | null = null
  let dawnU = 0
  let dim = 1
  let wispT = 0
  let first = true
  let freeze = !!SHOT
  let torchSaid = false
  const frameMs: number[] = []

  // ---------------------------------------------------------------- bakes
  let S = 1
  let room: Spr
  let roomDawn: Spr | null = null
  let lit: Spr
  const glows = new Map<GlowKind, Spr>()
  let clk: { key: string; spr: Spr } | null = null
  const glowOf = (k: GlowKind) => {
    let s = glows.get(k)
    if (!s) glows.set(k, (s = bakeGlow(S, k)))
    return s
  }
  function bakeRoom(isLit: boolean, dawn: number): Spr {
    const { c, g: b } = mk(SW * S, SH * S)
    b.scale(S, S)
    drawRoom(b, isLit, dawn, 0, SW)
    if (isLit) {
      // only the wedge is lit: cut the lit room down to its soft-edged polygon (the mask on its own canvas)
      const m = mk(SW * S, SH * S)
      m.g.scale(S, S)
      wedgeMask(m.g, 24, S)
      b.setTransform(1, 0, 0, 1, 0, 0)
      b.globalCompositeOperation = 'destination-in'
      b.drawImage(m.c, 0, 0)
    }
    return { c, s: S, x: 0, y: 0 }
  }
  function bake() {
    S = L.dpr * L.k
    room = bakeRoom(false, 0)
    lit = bakeRoom(true, 0)
    roomDawn = dawnAt !== null || SHOT === 'dawn' ? bakeRoom(false, 1) : null
    glows.clear()
    clk = null
  }
  function resize() {
    L = layoutFor(innerWidth, innerHeight)
    cv.width = Math.round(L.W * L.dpr)
    cv.height = Math.round(L.H * L.dpr)
    cv.style.width = `${L.W}px`
    cv.style.height = `${L.H}px`
    bake()
    draw()
  }

  // ---------------------------------------------------------------- drawing
  const glowKind = (): [GlowKind, GlowKind, number] => {
    if (device === 1) return ['old', 'old', 0]
    if (device === 2) return ['torch', 'torch', 0]
    // cool below 0.6, warm from 0.6, orange from 1, cross-faded over 0.08
    if (heat < 0.56) return ['cool', 'cool', 0]
    if (heat < 0.64) return ['cool', 'warm', (heat - 0.56) / 0.08]
    if (heat < 0.96) return ['warm', 'warm', 0]
    if (heat < 1.04) return ['warm', 'hot', (heat - 0.96) / 0.08]
    return ['hot', 'hot', 0]
  }
  const minutes = () => minutesAt(ch)
  function draw() {
    const t = performance.now()
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.fillStyle = '#0D111B'
    g.fillRect(0, 0, cv.width, cv.height)
    const s = L.dpr * L.k
    g.setTransform(s, 0, 0, s, L.ox * s, L.oy * s)
    put(g, room)
    if (roomDawn && dawnU > 0) {
      g.globalAlpha = dawnU
      put(g, roomDawn)
      g.globalAlpha = 1
    }
    // the open door: the doorway, the leaf swung toward the hinge, the wedge across the floor and the bed
    if (doorU > 0) {
      drawDoorway(g, doorU)
      doorLeaf(g, doorU, false)
      g.globalAlpha = doorU
      put(g, lit)
      g.globalAlpha = 1
    }
    drawStrip(g, stripA * (doorU > 0 ? 0.6 : 1))
    // your glow
    if (lift > 0) {
      const [a, b, w] = glowKind()
      const k = lift * dim
      g.globalCompositeOperation = 'lighter'
      g.globalAlpha = k * (1 - w)
      put(g, glowOf(a))
      if (w > 0) {
        g.globalAlpha = k * w
        put(g, glowOf(b))
      }
      g.globalAlpha = 1
      g.globalCompositeOperation = 'source-over'
      const col = GLOW_COL[w > 0.5 ? b : a]
      const u = ease(lift)
      drawMouth(g, u, col, dim)
      const n = Math.min(ch + 1, CHAPTERS)
      // the device stands inside the tent: clipped to the mouth, the hem over its top
      g.save()
      mouthClip(g, u)
      if (device === 2) drawBook(g, words.chapter(n), words.page(n), prog, prog, u)
      else drawPhone(g, device, words.chapter(n), words.page(n), prog, prog, u)
      g.restore()
      drawHem(g, u, col, dim)
      if (heat >= 1 && hasHeat(device)) drawWisps(g, wispT, clamp((heat - 1) / 0.1, 0, 1) * lift)
    }
    // the clock: always readable
    const key = clock(minutes())
    if (!clk || clk.key !== key) clk = { key, spr: bakeClock(S, key) }
    put(g, clk.spr)
    drawCatEyes(g, catEyes)
    // 「呼……」: drifting up from the pillow by itself
    const sa = snoreAlpha(t)
    if (sa > 0) {
      const u = clamp((t - snoreAt) / 1800, 0, 1)
      g.save()
      g.globalAlpha = sa
      g.font = `500 15px ${FONT}`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#DCE4F4'
      g.shadowColor = 'rgba(0,0,0,0.6)'
      g.shadowBlur = 4 * s
      g.fillText(words.snore, 104 + u * 10, 486 - (REDUCED ? 0 : u * 26))
      g.restore()
    }
    drawHud()
  }
  /** the snore's fade: in 0.2 s, held, out over the last 0.4 s of 1.8 s; held for the still */
  const snoreAlpha = (t: number) => {
    if (SHOT && snoreAt > 0) return 1
    const e = (t - snoreAt) / 1000
    if (e < 0 || e > 1.8) return 0
    return Math.min(1, e / 0.2, (1.8 - e) / 0.4)
  }

  /** the interface, in screen px, top left: 「第 3 章」 with the chapter's ring, the clock under it, the heat */
  function drawHud() {
    if (SHOT === 'og' || SHOT === 'card') return
    const progress = prog
    const d = L.dpr
    g.setTransform(d, 0, 0, d, 0, 0)
    const x = 14
    const y = 14
    // the ring: the chapter filling (at dawn, and at the end of New Year's Eve, the last chapter read, full)
    const end = ch >= CHAPTERS || (eve && mode === 'over')
    const shown = end ? ch : ch + 1
    const ring = end ? 1 : progress
    const cx = x + 17
    const cy = y + 17
    g.lineWidth = 3.5
    g.strokeStyle = 'rgba(255,255,255,0.16)'
    g.beginPath()
    g.arc(cx, cy, 14, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = '#FFE2A8'
    g.lineCap = 'round'
    g.beginPath()
    g.arc(cx, cy, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(ring, 0, 1))
    if (ring > 0.002) g.stroke()
    g.fillStyle = 'rgba(255,255,255,0.9)'
    g.font = `700 13px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(shown), cx, cy + 0.5)
    g.textAlign = 'left'
    g.font = `600 20px ${FONT}`
    g.fillStyle = 'rgba(255,255,255,0.92)'
    g.fillText(words.chapter(shown), x + 40, y + 11)
    g.font = `500 15px ${FONT}`
    g.fillStyle = 'rgba(255,255,255,0.62)'
    g.fillText(clock(minutes()), x + 40, y + 33)
    // the heat: a short bar beside the time, blue to cream to orange (the torch has none)
    if (hasHeat(device)) {
      const bx = x + 92
      const by = y + 31
      const bw = 52
      g.fillStyle = 'rgba(255,255,255,0.14)'
      g.beginPath()
      g.roundRect(bx, by, bw, 5, 2.5)
      g.fill()
      const hcol = heat >= 1 ? '#FFB070' : heat >= 0.6 ? '#FFE2A8' : '#9FD0FF'
      g.fillStyle = hcol
      g.beginPath()
      g.roundRect(bx, by, Math.max(5, (bw * Math.min(heat, 1.3)) / 1.3), 5, 2.5)
      if (heat > 0.01) g.fill()
      // the hot mark at 1.0
      g.fillStyle = 'rgba(255,255,255,0.5)'
      g.fillRect(bx + bw / 1.3 - 0.5, by - 2, 1, 9)
    }
    // the devices left: three small dots (filled while still yours)
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.arc(x + 158 + i * 10, y + 33.5, 3, 0, Math.PI * 2)
      g.fillStyle = i >= catches ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.16)'
      g.fill()
    }
  }

  // ---------------------------------------------------------------- the loop: only while something moves
  let raf = 0
  let timer = 0
  let prevT = 0
  let coolDt = 0
  /** frames run while the device is on, a visit is under way, or something is fading; never idle in the dark */
  const busy = () =>
    down ||
    on ||
    lift > 0 ||
    mode === 'caught' ||
    (mode === 'play' && !eve && at(evs, playT()).i >= 0) ||
    (stripA > 0 && stripA < 1) ||
    (eve && stripA < 1 && (mode === 'intro' || mode === 'play')) ||
    (doorU > 0 && doorU < 1) ||
    (dawnAt !== null && dawnU < 1) ||
    (catEyes > 0 && catEyes < 1) ||
    now - catTapAt < 1700 ||
    snoreAlpha(now) > 0
  /** the last step's time: heat cools by the real time since, even across an idle stretch with no frames */
  let lastStep = 0
  const tick = (t: number) => {
    raf = 0
    const dt = clamp((t - (prevT || t)) / 1000, 0, 0.1)
    coolDt = lastStep ? clamp((t - lastStep) / 1000, 0, 60) : dt
    lastStep = t
    prevT = t
    now = t
    const c0 = performance.now()
    step(dt)
    draw()
    frameMs.push(performance.now() - c0)
    if (frameMs.length > 600) frameMs.shift()
    if (freeze) return
    if (busy()) raf = requestAnimationFrame(tick)
    else {
      prevT = 0
      arm()
    }
  }
  const wake = () => {
    if (!raf && !freeze) raf = requestAnimationFrame(tick)
  }
  /** idle: sleep until the next cue (light on, door, light off) */
  function arm() {
    window.clearTimeout(timer)
    if (mode !== 'play' || pausedAt !== null) return
    const T = playT()
    const a = at(evs, T)
    const e = evs[a.next]
    if (!e) return
    timer = window.setTimeout(wake, Math.max(0, (e.t - T) * 1000 - 20))
  }

  function pause(p: boolean) {
    if (p && pausedAt === null) pausedAt = performance.now()
    if (!p && pausedAt !== null) {
      t0 += performance.now() - pausedAt
      pausedAt = null
    }
  }

  function step(dt: number) {
    const T0 = performance.now()
    // the press: the device comes on 150 ms after it, unless the night is not playable
    const can = mode === 'intro' || mode === 'play'
    if (down && !on && can && now - downAt >= ON_MS) setOn(true)
    if (on && !can) setOn(false)
    // the tent mouth opens and shuts in 0.12 s (a cut under reduced motion)
    const target = on ? 1 : 0
    lift = REDUCED ? target : lift < target ? Math.min(1, lift + dt / 0.12) : Math.max(0, lift - dt / 0.1)
    if (on) wispT += dt
    // heat and the chapter
    if (can) {
      if (hasHeat(device)) {
        const before = heat
        heat = heatStep(heat, on, on ? dt : coolDt)
        if (before < 1 && heat >= 1 && !hotSaid) {
          hotSaid = true
          hooks.onHot?.()
        }
      } else heat = 0
      if (on) {
        unbroken += dt
        // the risk, heard: a beat every 0.9 s from cold, every 0.4 s when hot (the torch has no heat: no beat)
        if (hasHeat(device) && now - pulseAt > (0.9 - 0.5 * Math.min(1, heat)) * 1000) {
          pulseAt = now
          hooks.onPulse?.(heat)
        }
        prog += dt / CH_S
        if (prog >= 1) chapterDone()
      } else unbroken = 0
    }
    // the corridor
    if (mode === 'play') corridor()
    // the caught sequence
    if (mode === 'caught' && caught && T0 >= caughtEnd) caughtDone()
    // the door's swing and the strip's fade follow the schedule (or the caught sequence)
    const a = mode === 'play' || mode === 'caught' ? at(evs, playT()) : null
    const lightOn = eve ? mode !== 'over' && mode !== 'dawn' : !!a && a.i >= 0
    const doorTarget = mode === 'caught' || (mode === 'over' && !eve) ? 1 : a?.open ? 1 : 0
    stripA = REDUCED ? (lightOn ? 1 : 0) : lightOn ? Math.min(1, stripA + dt / 0.08) : Math.max(0, stripA - dt / 0.25)
    doorU = REDUCED ? doorTarget : doorTarget ? Math.min(1, doorU + dt / 0.15) : Math.max(0, doorU - dt / 0.15)
    // the cat opens its eyes when a door opens or it is tapped
    const eyes = doorU > 0.5 || now - catTapAt < 1600
    catEyes = eyes ? Math.min(1, catEyes + dt / 0.15) : Math.max(0, catEyes - dt / 0.3)
    // dawn: the window brightens over 2 s
    if (dawnAt !== null) dawnU = REDUCED ? 1 : clamp((now - dawnAt) / 2000, 0, 1)
  }

  function setOn(v: boolean) {
    if (on === v) return
    on = v
    if (v) {
      if (first) {
        first = false
        hooks.onFirst?.()
      }
      // the night's clock starts at the first hold
      if (mode === 'intro') {
        mode = 'play'
        t0 = now
        nightStart = now
      }
    } else offAt = now
    hooks.onDevice?.(v)
  }

  function chapterDone() {
    prog = 0
    ch++
    hooks.onChapter?.(ch, nightN)
    if (eve) {
      if (ch === EVE_SLEEPY) {
        dim = 0.5
        hooks.onEve?.('sleepy', ch)
      }
      if (ch >= EVE_END) {
        ch = EVE_END
        mode = 'over'
        setOn(false)
        hooks.onEve?.('end', ch)
        return
      }
    }
    if (ch >= CHAPTERS) {
      ch = CHAPTERS
      prog = 0
      mode = 'dawn'
      setOn(false)
      dawnAt = now
      if (!roomDawn) roomDawn = bakeRoom(false, 1)
      hooks.onDawn?.(nightN, catches, Math.round(now - nightStart))
    }
  }

  /** the schedule at play time: light on, the door's openings, the catches */
  function corridor() {
    if (eve) return
    const a = at(evs, playT())
    if (a.i !== evI) {
      // a visit ended (its light went off) without a catch
      if (evI >= 0 && a.i < 0) {
        hooks.onSurvived?.(evs[evI].kind)
        hooks.onCue?.('dark')
      }
      if (a.i >= 0) {
        hooks.onCorridor?.(evs[a.i].kind, on, a.i, nightN)
        hooks.onCue?.('light')
      }
      evI = a.i
      openKey = ''
    }
    const key = a.open ? `${a.i}:${a.open.j}` : ''
    if (key !== openKey) {
      if (key) {
        // a door starts to open
        taps = 0
        hooks.onCue?.('open')
        if (hasHeat(device) && heat >= 1) return catch_(1)
        if (device === 2 && unbroken >= 10 && !torchSaid) {
          torchSaid = true
          hooks.onTorchCold?.()
        }
        if (!on && !down) {
          snoreAt = now
          hooks.onDoorDark?.(now - offAt < 1000)
        }
      } else if (openKey) hooks.onCue?.('shut')
      openKey = key
    }
    if (seen(on, a.open)) catch_(0)
  }

  function catch_(how: How) {
    if (mode !== 'play') return
    catches++
    caught = { how, ch: ch + 1, device, catches, night: nightN }
    mode = 'caught'
    setOn(false)
    lift = 0
    caughtAt = performance.now()
    // the hot line comes 0.6 s after the door opens
    caughtEnd = caughtAt + (CAUGHT_S + (how === 1 ? 0.6 : 0)) * 1000
    pause(true)
    const c = caught
    if (how === 1) window.setTimeout(() => hooks.onCaught?.(c), SHOT ? 0 : 600)
    else hooks.onCaught?.(c)
  }
  function caughtDone() {
    const c = caught!
    caught = null
    prog = 0
    heat = 0
    unbroken = 0
    // Mum leaves: skip the rest of this visit
    const T = playT()
    const a = at(evs, T)
    pause(false)
    if (a.i >= 0) t0 -= (evs[a.i].t + evs[a.i].light - T) * 1000 + 1
    evI = -1
    openKey = ''
    if (catches >= 3) {
      mode = 'over'
      hooks.onLost?.(nightN, ch + 1)
    } else {
      device = Math.min(2, device + 1) as Device
      mode = 'play'
    }
    hooks.onCaughtDone?.(c)
    if (bubble) pause(true)
  }

  /** after dawn or a lost night, a tap starts the next night at 23:00 with all three devices back */
  function nextNight() {
    nightN++
    evs = eve ? [] : night(SEED, nightN)
    mode = 'intro'
    ch = 0
    prog = 0
    heat = 0
    device = 0
    catches = 0
    hotSaid = false
    dawnAt = null
    dawnU = 0
    dim = 1
    evI = -1
    openKey = ''
    pausedAt = null
    hooks.onNight?.(nightN)
  }

  // ---------------------------------------------------------------- input
  const toScene = (e: PointerEvent) => [e.clientX / L.k - L.ox, e.clientY / L.k - L.oy] as const
  const toScreen = (x: number, y: number) => [(x + L.ox) * L.k, (y + L.oy) * L.k] as const
  function propAt(x: number, y: number): 'cat' | 'clock' | null {
    if (Math.abs(x - CAT.x) < CAT.w / 2 + 8 && y > CAT.y - 34 && y < CAT.y + 20) return 'cat'
    if (Math.abs(x - CLOCK.x) < 44 && Math.abs(y - CLOCK.y) < 22) return 'clock'
    return null
  }
  let downProp: 'cat' | 'clock' | null = null
  const press = () => {
    now = performance.now()
    hooks.onTouch?.()
    if (mode === 'dawn' || mode === 'over') {
      if (mode === 'dawn' && dawnU < 1) return
      nextNight()
      wake()
      return
    }
    if (mode === 'caught') return
    down = true
    downAt = now
    wake()
  }
  const release = () => {
    if (!down) return
    now = performance.now()
    down = false
    const tap = !on
    setOn(false)
    // a tap during an opening: a fake snore, louder each time; the third gives you away
    if (tap && mode === 'play' && openKey) {
      taps++
      snoreAt = now
      hooks.onSnore?.(taps)
      if (taps >= TAPS_OUT) catch_(2)
    }
    wake()
  }
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return
    const [x, y] = toScene(e)
    downProp = propAt(x, y)
    if (downProp) {
      // the cat and the clock are taps, never a hold
      now = performance.now()
      hooks.onTouch?.()
      if (downProp === 'cat') catTapAt = now
      hooks.onTap?.(downProp)
      wake()
      return
    }
    cv.setPointerCapture?.(e.pointerId)
    press()
  }
  const onUp = () => {
    if (downProp) {
      downProp = null
      return
    }
    release()
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.code !== 'Space' || e.repeat) return
    e.preventDefault()
    if (e.type === 'keydown') press()
    else release()
  }
  cv.addEventListener('pointerdown', onDown)
  cv.addEventListener('pointerup', onUp)
  cv.addEventListener('pointercancel', onUp)
  addEventListener('keydown', onKey)
  addEventListener('keyup', onKey)
  const onBlur = () => release()
  addEventListener('blur', onBlur)
  // hidden: the night's clock stops
  const onVis = () => {
    if (document.hidden) {
      release()
      pause(true)
    } else if (!bubble && mode !== 'caught') {
      pause(false)
      wake()
    }
  }
  document.addEventListener('visibilitychange', onVis)
  const onResize = () => resize()
  addEventListener('resize', onResize)

  // ---------------------------------------------------------------- stills
  function runShot() {
    prog = 0.45
    switch (SHOT) {
      case 'read':
        heat = qnum('heat', 0, 1.3) ?? 0.2
        on = true
        lift = 1
        break
      case 'hot':
        heat = qnum('heat', 0, 1.3) ?? 1.1
        on = true
        lift = 1
        wispT = 0.6
        break
      case 'torch':
        device = (qnum('device', 0, 2) ?? 2) as Device
        on = true
        lift = 1
        break
      case 'warn':
        stripA = 1
        break
      case 'open':
      case 'keepout':
        stripA = 1
        doorU = 1
        catEyes = 1
        snoreAt = 1
        break
      case 'caught':
        stripA = 1
        doorU = 1
        catEyes = 1
        catches = 1
        break
      case 'dawn':
        ch = CHAPTERS
        prog = 0
        dawnU = 1
        dawnAt = 0
        break
      case 'eve':
        stripA = 1
        break
      case 'card':
        ch = CHAPTERS
        heat = 0.3
        on = true
        lift = 1
        break
      case 'og':
        on = true
        lift = 1
        heat = 0.7
        stripA = 1
        break
      default:
        if (eve) stripA = 1
    }
    if (SHOT === 'dawn' && !roomDawn) roomDawn = bakeRoom(false, 1)
    draw()
  }

  resize()
  if (SHOT) runShot()
  else {
    arm()
    // New Year's Eve: the corridor light is on from the start (it fades in, then the frames stop)
    if (eve) wake()
  }

  /** the card's picture: the bed, the glow on and the clock (a square from the pillow to the nightstand) */
  function crop(): HTMLCanvasElement {
    const was = { on, lift, heat }
    if (!lift) {
      on = true
      lift = 1
    }
    draw()
    const size = 344
    const cx = 216
    const cy = 620
    const s = L.dpr * L.k
    const c = document.createElement('canvas')
    c.width = c.height = Math.round(size * s)
    const cg = c.getContext('2d')!
    cg.drawImage(cv, (cx - size / 2 + L.ox) * s, (cy - size / 2 + L.oy) * s, size * s, size * s, 0, 0, c.width, c.height)
    on = was.on
    lift = was.lift
    draw()
    return c
  }
  ;(window as unknown as { __sneak: unknown }).__sneak = {
    frameMs,
    state: () => ({ mode, night: nightN, ch, prog, heat, device, catches, on, T: playT(), ev: evI, glow: GLOW_BOX }),
  }
  hooks.onReady()

  return {
    snapshot: () => crop(),
    hud: () => ({ ch: ch + 1, prog, min: minutes(), heat, device, catches, night: nightN, on }),
    catAt: () => toScreen(CAT.x, CAT.y - 34),
    phoneAt: () => toScreen(120, 470),
    hold(p: boolean) {
      bubble = p
      if (mode === 'caught') return
      pause(p)
      if (!p) wake()
    },
    dispose() {
      cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      removeEventListener('resize', onResize)
      removeEventListener('keydown', onKey)
      removeEventListener('keyup', onKey)
      removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVis)
      cv.removeEventListener('pointerdown', onDown)
      cv.removeEventListener('pointerup', onUp)
      cv.removeEventListener('pointercancel', onUp)
      host.replaceChildren()
    },
  }
}
