// Still Up?'s sound (spec section 6), synthesised with the shared AudioEngine. The room is silent: no ambience. The
// corridor switch's click is the cue (the picture works without it). While reading, a soft heartbeat quickens and
// rises with the phone's heat, so the risk is heard as well as seen (lead, 2026-12-03). Haptics on Android:
// corridor light 4 ms, caught 30, chapter 3.
import { audio } from './engine/AudioEngine'
import { haptic } from './engine/juice'

/** silent while hidden, and in the scripted stills */
const STILL = new URLSearchParams(location.search).has('shot')
const quiet = () => STILL || document.hidden

export const sound = {
  unlock() {
    audio.unlock()
  },
  prewarm() {
    if (STILL) return
    audio.prewarm()
  },
  /** the corridor switch: a 12 ms click, noise band-passed at 2.2 kHz */
  click() {
    if (quiet()) return
    audio.noise({ dur: 0.012, gain: 0.05, filter: 'bandpass', freq: 2200, q: 3, attack: 0.001 })
    haptic(4)
  },
  /** the door: a 150 ms creak, a saw 180 rising to 240 Hz through a 900 Hz band (shutting: falling) */
  door(shut = false) {
    if (quiet()) return
    audio.tone({ freq: shut ? 240 : 180, freqEnd: shut ? 180 : 240, type: 'sawtooth', dur: 0.15, gain: 0.03, attack: 0.01 })
    audio.noise({ dur: 0.15, gain: 0.012, filter: 'bandpass', freq: 900, q: 2, attack: 0.01 })
  },
  /** a page: a 20 ms tick at 1.6 kHz */
  page() {
    if (quiet()) return
    audio.tone({ freq: 1600, type: 'triangle', dur: 0.02, gain: 0.02, attack: 0.001 })
    haptic(3)
  },
  /** the screen: the faintest tick on, nothing off */
  screen(on: boolean) {
    if (quiet() || !on) return
    audio.tone({ freq: 2600, type: 'sine', dur: 0.012, gain: 0.008, attack: 0.001 })
  },
  /** the risk, heard: a soft low beat (two thumps), louder and higher with the heat */
  pulse(heat: number) {
    if (quiet()) return
    const h = Math.min(1.3, heat)
    const f = 62 + h * 30
    const gain = 0.05 + h * 0.08
    audio.tone({ freq: f, freqEnd: f * 0.8, type: 'sine', dur: 0.07, gain, attack: 0.004 })
    audio.tone({ freq: f * 0.9, freqEnd: f * 0.72, type: 'sine', dur: 0.06, gain: gain * 0.7, attack: 0.004, delay: 0.16 })
  },
  /** a fake snore: 500 ms of noise low-passed at 400 Hz with a slow swell, louder each tap */
  snore(n: number) {
    if (quiet()) return
    audio.noise({ dur: 0.5, gain: 0.04 * n, filter: 'lowpass', freq: 400, q: 0.8, attack: 0.25 })
  },
  /** caught: two falling sines, 520 then 390 Hz, 120 ms each */
  caught() {
    if (quiet()) return
    audio.tone({ freq: 520, type: 'sine', dur: 0.12, gain: 0.08, attack: 0.004 })
    audio.tone({ freq: 390, type: 'sine', dur: 0.12, gain: 0.08, attack: 0.004, delay: 0.13 })
    haptic(30)
  },
  /** the alarm: a 2 kHz square, four 80 ms beeps, three times */
  alarm() {
    if (quiet()) return
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 4; i++) audio.tone({ freq: 2000, type: 'square', dur: 0.08, gain: 0.025, attack: 0.002, delay: r * 0.9 + i * 0.14 })
  },
}
