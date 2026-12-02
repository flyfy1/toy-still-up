// Still Up? / 还不睡 (sneak.integ.life): reading under the quilt on a winter night. Hold to read, let go to play
// asleep; the corridor light under the door is the warning, a wedge of light across the bed is Mum. Mum is a door
// and a tag, never drawn.
import { useEffect, useRef, useState } from 'react'
import { MoreMenu } from './components/MoreMenu'
import { applyMeta, t, type Key } from './i18n'
import { type GameApi, sceneToScreen, startGame, today } from './game'
import { CHAPTERS, CH_MIN, clock, isEve, parseZz } from './model'
import { landing, live, offer, peakEvery, sharePeak, trackLanding } from './share'
import { act, startAnalytics, track } from './analytics'
import { sound } from './sound'

let booted = false

const Q = new URLSearchParams(location.search)
const SHOT = Q.get('shot')
const OG = SHOT === 'og'
/** shots that show the interface (pills, tags) */
const UI = !SHOT || ['dark', 'read', 'warn', 'open', 'hot', 'caught', 'torch', 'dawn', 'eve', 'tags', 'keepout', 'rival'].includes(SHOT)
const EVE = isEve(today()) && SHOT !== 'dark'
/** the sender's time (?zz=, minutes after 23:00), for a recipient only: never sent to GA */
// same rule as cards.ts sneakRival (recipient only, ^\d{1,3}$, ≤ 420), kept here so the card module stays lazy
const RIVAL: number | null = landing.recipient || SHOT === 'rival' ? parseZz(Q.get('zz')) : null

const num = (k: string) => {
  try {
    return Number(localStorage.getItem(k)) || 0
  } catch {
    return 0
  }
}

/** a tag: a line on paper; Mum's carry her name in her red, and some a lead-in before it */
interface TagLine {
  text: string
  mum: boolean
  pre?: string
  id: number
  ms: number
}

function STag({ tag }: { tag: TagLine }) {
  const [on, setOn] = useState(true)
  useEffect(() => {
    const tm = window.setTimeout(() => setOn(false), tag.ms - 600)
    return () => window.clearTimeout(tm)
  }, [tag])
  return (
    <div className={`w-fit max-w-[min(366px,calc(100vw-24px))] text-balance rounded-md bg-[#FFF8EA] px-2.5 py-[6px] text-[15px] leading-snug text-[#3A2A1C] shadow-[0_6px_16px_rgba(0,0,0,.45)] transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'}`}>
      {tag.pre}
      {tag.mum && <span className="font-semibold text-[#A3221B]">{t('sneak_mum')}</span>}
      {tag.text}
    </div>
  )
}

/** the first-visit hint, on the dark wall between the window and the door */
function SceneHint({ text, hidden }: { text: string; hidden: boolean }) {
  const [left, top] = sceneToScreen(28, 318)
  const [right] = sceneToScreen(250, 318)
  return (
    <div style={{ left: Math.max(12, left), top, width: right - Math.max(12, left) }} className={`pointer-events-none fixed z-10 transition-opacity duration-700 select-none ${hidden ? 'opacity-0' : 'animate-pulse opacity-100'}`}>
      <p className="text-[16px] leading-snug tracking-[0.06em] text-white/75 [word-break:auto-phrase]" style={{ textShadow: '0 1px 6px rgba(0,0,0,.7)' }}>
        {text.split(' · ').map((part, i) => (
          <span key={i} className="block">
            {part}
          </span>
        ))}
      </p>
    </div>
  )
}

export default function App() {
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<GameApi | null>(null)
  const [touched, setTouched] = useState(false)
  const [tags, setTags] = useState<TagLine[]>([])
  const [card, setCard] = useState('')

  useEffect(() => {
    applyMeta('sneak')
    /** tags, at most two at once, the newest last */
    const say = (text: string, mum = false, ms = 3400, pre?: string) => {
      const tag = { text, mum, pre, id: performance.now() + Math.random(), ms: SHOT ? 600000 : ms }
      setTags((x) => [...x.filter((y) => y.text !== text).slice(-1), tag])
      if (!SHOT) window.setTimeout(() => setTags((x) => x.filter((y) => y.id !== tag.id)), tag.ms)
    }
    const once = new Set<string>()
    const oneLine = (key: Key, mum = false, ms?: number) => {
      if (once.has(key)) return false
      once.add(key)
      say(t(key), mum, ms)
      return true
    }
    const save = (k: string, v: number) => {
      if (SHOT) return
      try {
        localStorage.setItem(k, String(v))
      } catch {
        /* private mode */
      }
    }
    const visit = { chapters: 0, caught: 0, nights: 0, catTaps: 0, corridor: 0, best: num('sneak.best') }
    /** the card's numbers: minutes reached after 23:00, chapters read, catches (this night) */
    let lastData: Record<string, number> = { t: 0, n: 0, c: 0 }
    const data = () => lastData
    const peak = (first: boolean, k = 0) => {
      if (SHOT || !api.current) return
      const p = { snap: api.current.snapshot(), data: data() }
      if (first) sharePeak('sneak', p)
      else peakEvery('sneak', k, p)
    }
    if (!SHOT && !booted) {
      booted = true
      startAnalytics('sneak')
      // the ?zz= number is the sender's and stays out of GA
      trackLanding({})
    }
    let idle = 0
    const armIdle = () => {
      window.clearTimeout(idle)
      // 20 s without touching, the device in hand
      if (!SHOT) idle = window.setTimeout(() => oneLine('sneak_l19'), 20000)
    }
    // the phone portal: the schedule stops while its bubble may be up (the anchor is asked while it waits and once
    // when it shows; a bubble lives 3.6 s)
    let holdTm = 0
    const phoneAnchor = () => {
      const g = api.current
      if (!g) return null
      g.hold(true)
      window.clearTimeout(holdTm)
      holdTm = window.setTimeout(() => api.current?.hold(false), 4000)
      return g.phoneAt()
    }

    const g = startGame(
      host.current!,
      {
        onReady: () => {
          if (SHOT === 'card') {
            void import('./card').then(async (m) => {
              const cd = await m.makeCard('sneak', { snap: g.snapshot(), data: { t: 420, n: 14, c: 1 } })
              setCard(cd.url)
              document.body.dataset.ready = '1'
            })
            return
          }
          if (SHOT === 'caught') say(t('sneak_l3'), true)
          else if (SHOT === 'tags') {
            say(t('sneak_l3'), true)
            say(t('sneak_l14'))
          } else if (SHOT === 'dawn') say(t('sneak_l15'))
          else if (SHOT === 'eve') say(t('sneak_eve1'), true, 0, t('sneak_eve0'))
          else if (SHOT === 'hot') say(t('sneak_l11'))
          else if (SHOT === 'torch') say(t(Q.get('device') === '1' ? 'sneak_l9' : 'sneak_l10'))
          document.body.dataset.ready = '1'
        },
        onFirst() {
          setTouched(true)
        },
        onTouch() {
          sound.unlock()
          armIdle()
        },
        onDevice(on) {
          sound.screen(on)
        },
        onPulse(h) {
          sound.pulse(h)
        },
        onChapter(n, nightN) {
          visit.chapters++
          sound.page()
          if (!SHOT) {
            act('read')
            track('chapter', { n, night: nightN })
          }
          if (n === 1) oneLine('sneak_l2')
          const m = n * CH_MIN
          if (m === 120) oneLine('sneak_l12')
          if (m === 240) oneLine('sneak_l13')
          if (m === 360) oneLine('sneak_l14')
          lastData = { t: Math.min(420, m), n, c: g.hud().catches }
          if (n < CHAPTERS && n % 4 === 0) window.setTimeout(() => peak(false, visit.chapters), 300)
        },
        onCorridor(v, on, k, nightN) {
          sound.click()
          if (!SHOT && k < 6) track('corridor', { visit: ['pass', 'check', 'late', 'twice'].indexOf(v), on: on ? 1 : 0, night: nightN })
        },
        onCue(what) {
          if (what === 'open') sound.door()
          if (what === 'shut') sound.door(true)
        },
        onSurvived(v) {
          if (v === 'pass') oneLine('sneak_l6')
          if (v === 'late') oneLine('sneak_l7')
          if (v === 'twice') oneLine('sneak_l8')
        },
        onDoorDark(duck) {
          oneLine('sneak_l18')
          if (duck && !SHOT) act('duck')
        },
        onSnore(n) {
          sound.snore(n)
        },
        onCaught(c) {
          visit.caught++
          sound.caught()
          say(t(c.how === 0 ? 'sneak_l3' : c.how === 1 ? 'sneak_l4' : 'sneak_l5'), true, 2600)
          if (!SHOT) {
            act('caught')
            track('caught', { how: c.how, ch: c.ch, night: c.night, device: c.device })
          }
        },
        onCaughtDone(c) {
          if (c.catches >= 3) return
          if (c.catches === 1) oneLine('sneak_l9')
          if (c.catches === 2) oneLine('sneak_l10')
          // the phone was taken: Mum confiscated it, and next door there is a new one
          if (c.device === 0 && !SHOT) offer('sneak', 'phone', phoneAnchor, 2500)
        },
        onHot() {
          oneLine('sneak_l11')
        },
        onTorchCold() {
          oneLine('sneak_torch', false, 3600)
        },
        onDawn(nightN, caught, ms) {
          sound.alarm()
          say(t('sneak_l15'), false, 5200)
          window.setTimeout(() => say(t('sneak_again'), false, 6000), 2600)
          lastData = { t: 420, n: CHAPTERS, c: caught }
          if (420 > visit.best) {
            visit.best = 420
            save('sneak.best', 420)
          }
          visit.nights++
          if (!SHOT) track('dawn', { night: nightN, caught, ms: Math.min(3600000, ms) })
          window.setTimeout(() => peak(true), 2100)
        },
        onLost(nightN, ch) {
          say(t('sneak_l16'), true, 4200)
          window.setTimeout(() => say(t('sneak_again'), false, 6000), 1800)
          const m = Math.min(420, (ch - 1) * CH_MIN)
          lastData = { t: m, n: ch - 1, c: 3 }
          if (m > visit.best) {
            visit.best = m
            save('sneak.best', m)
          }
          visit.nights++
          if (!SHOT) track('night_lost', { night: nightN, ch })
          window.setTimeout(() => peak(true), 600)
        },
        onEve(stage, ch) {
          if (stage === 'sleepy') say(t('sneak_eve2'))
          else {
            say(t('sneak_eve3'), false, 5200)
            lastData = { t: ch * CH_MIN, n: ch, c: 0, e: 1 }
            if (!SHOT) track('eve', { ch })
            window.setTimeout(() => peak(true), 800)
          }
        },
        onNight(n) {
          if (n >= 2) oneLine('sneak_night2', false, 3800)
        },
        onTap(what) {
          if (what === 'clock') {
            say(t('sneak_l20'))
            return
          }
          visit.catTaps++
          if (oneLine('sneak_l17') && !SHOT) track('cat')
          // the second tap on the cat offers purr (portals.ts counts the taps)
          if (!SHOT) offer('sneak', 'cat', () => api.current?.catAt() ?? null, 300)
        },
      },
      {
        chapter: (n) => t('sneak_ch', { n }),
        page: (n) => t((['sneak_p1', 'sneak_p2', 'sneak_p3'] as const)[(n - 1) % 3]),
        snore: t('sneak_snore'),
      },
    )
    api.current = g
    if (RIVAL !== null) window.setTimeout(() => say(t('sneak_rival', { time: clock(RIVAL) }), false, 6500), SHOT ? 0 : 400)
    if (!SHOT) {
      window.setTimeout(() => (EVE ? say(t('sneak_eve1'), true, 4600, t('sneak_eve0')) : oneLine('sneak_l1', false, 4200)), 500)
      armIdle()
      live.data = data
      live.snap = () => api.current?.snapshot() ?? null
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: object) => number }).requestIdleCallback
      if (ric) ric(() => sound.prewarm(), { timeout: 1500 })
      else window.setTimeout(() => sound.prewarm(), 600)
    }
    let sent = ''
    const onVis = () => {
      if (SHOT || document.visibilityState !== 'hidden' || !(visit.chapters || visit.caught)) return
      const key = `${visit.chapters}|${visit.caught}|${visit.nights}`
      if (key === sent) return
      sent = key
      track('session_sneak', { chapters: visit.chapters, caught: visit.caught, nights: visit.nights })
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearTimeout(idle)
      window.clearTimeout(holdTm)
      document.removeEventListener('visibilitychange', onVis)
      g.dispose()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div ref={host} />
      {!OG && tags.length > 0 && (
        <div className="pointer-events-none fixed left-3 top-[72px] z-10 flex flex-col items-start gap-1.5 select-none">
          {tags.map((tg) => (
            <STag key={tg.id} tag={tg} />
          ))}
        </div>
      )}
      {(!SHOT || Q.has('hint')) && <SceneHint text={t('hint_sneak')} hidden={touched} />}
      {OG && (
        <div className="pointer-events-none fixed left-[7%] top-1/2 flex w-[38%] -translate-y-1/2 flex-col justify-center gap-3 rounded-3xl bg-[#FFF8EA]/95 px-[3%] py-9 text-[#3A2A1C] shadow-[0_10px_30px_rgba(0,0,0,.5)]">
          <div className="text-[66px] font-extrabold leading-none tracking-tight">{t('name_sneak')}</div>
          <div className="max-w-[18ch] text-[26px] leading-snug text-[#3A2A1C]/85">
            <span className="font-semibold text-[#A3221B]">{t('sneak_mum')}</span>
            {t('sneak_l4')}
          </div>
          <div className="mt-2 font-mono text-[18px] text-[#A3221B]">sneak.integ.life</div>
        </div>
      )}
      {card && <img src={card} alt="" className="fixed inset-0 z-30 m-auto max-h-full max-w-full bg-[#0D111B] object-contain" />}
      {UI && <MoreMenu current="sneak" />}
    </>
  )
}
