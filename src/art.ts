// Still Up? / 还不睡: the bedroom, drawn in scene px at 390 x 844 (spec section 4). Everything is told by light in a
// dark room: the moon in the window (always, faint), the glow under the quilt (yours), the corridor (Mum's).
// Baked once per resize: the room dark, the room lit by the open door (shown only inside the wedge), and one glow
// sprite per glow colour (made on first use). Drawn live: the tent mouth with the phone (or the torch and the book),
// the strip under the door, the door leaf, the clock's digits, the cat's eyes, the wisps.
//
// Organic shapes are curves: the quilt's folds, the peonies and their leaves, the frost ferns, the curtain, the cat.

export type G = CanvasRenderingContext2D
export interface Spr {
  c: HTMLCanvasElement
  /** scene px per canvas px is 1 / s */
  s: number
  x: number
  y: number
}
export const SW = 390
export const SH = 844

/** the door: opening and gap */
export const DOOR = { x0: 262, x1: 366, y0: 120, y1: 470, gap: 4 } as const
/** the window */
export const WIN = { x0: 24, x1: 150, y0: 96, y1: 250 } as const
/** the nightstand and the clock's centre */
export const STAND = { x0: 304, x1: 384, y0: 610, y1: 764 } as const
export const CLOCK = { x: 344, y: 592 } as const
/** the cat, curled at the foot end */
export const CAT = { x: 292, y: 548, w: 54 } as const
/** the tent mouth: where the quilt's near edge lifts off the mattress; feet at the mattress's edge (y 702) */
export const MOUTH = { x0: 66, x1: 262, y: 702, apex: 556, cx: 152 } as const
/** the phone (scene px), propped in the mouth */
export const PHONE = { w: 100, h: 126 } as const
/** the wedge of light from the open door (spec 4) */
export const WEDGE: readonly [number, number][] = [
  [262, 470],
  [366, 470],
  [330, 844],
  [-40, 690],
]

export function mk(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w))
  c.height = Math.max(1, Math.ceil(h))
  return { c, g: c.getContext('2d')! }
}
export const put = (g: G, s: Spr, x = 0, y = 0) => g.drawImage(s.c, x + s.x, y + s.y, s.c.width / s.s, s.c.height / s.s)

/** a tiny seeded PRNG for the art (the same picture every bake) */
function prng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------- the quilt's outline
/** the mound's top edge, from the head end (x 86) over the peak (140, 512) to the foot (324) */
function quiltTop(g: G, move = true) {
  if (move) g.moveTo(86, 566)
  g.bezierCurveTo(94, 530, 116, 512, 140, 512)
  g.bezierCurveTo(182, 512, 228, 528, 262, 538)
  g.bezierCurveTo(292, 546, 314, 548, 326, 562)
}
/** the whole quilt: top edge, down the foot end, the hem (soft scallops), up the head end */
export function quiltPath(g: G) {
  g.beginPath()
  quiltTop(g)
  // the foot end rounds over the corner of the mattress and falls to the hem
  g.bezierCurveTo(338, 576, 344, 640, 340, 700)
  g.bezierCurveTo(338, 730, 336, 754, 332, 768)
  // the hem, right to left, sagging between the points where it touches the floor of the mattress
  const xs = [332, 286, 238, 190, 142, 96, 66]
  for (let i = 1; i < xs.length; i++) {
    const a = xs[i - 1]
    const b = xs[i]
    g.quadraticCurveTo((a + b) / 2, 776 + (i % 2) * 3, b, 768 - (i % 2) * 2)
  }
  g.bezierCurveTo(62, 720, 64, 620, 86, 566)
  g.closePath()
}
/** the crease where the top of the mound turns down over the mattress's edge into the front drape */
function creasePts(): [number, number][] {
  return [
    [66, 690],
    [140, 700],
    [210, 698],
    [280, 692],
    [340, 684],
  ]
}

// ---------------------------------------------------------------- peonies
interface Pal {
  ground: string
  ground2: string
  petal: string
  petal2: string
  heart: string
  leaf: string
  leaf2: string
  vein: string
}
const DARK_Q: Pal = {
  ground: '#1A1016',
  ground2: '#130C11',
  petal: '#25161D',
  petal2: '#21131A',
  heart: '#2E2020',
  leaf: '#121719',
  leaf2: '#0F1315',
  vein: 'rgba(0,0,0,0.25)',
}
const LIT_Q: Pal = {
  ground: '#C42A2C',
  ground2: '#A61F24',
  petal: '#F48AA0',
  petal2: '#E35E7C',
  heart: '#FFD25A',
  leaf: '#3F8A4E',
  leaf2: '#2E6A3C',
  vein: 'rgba(20,50,25,0.45)',
}
/** a leaf: two curves from base to tip, a midrib */
function leaf(g: G, x: number, y: number, len: number, ang: number, p: Pal) {
  g.save()
  g.translate(x, y)
  g.rotate(ang)
  g.beginPath()
  g.moveTo(0, 0)
  g.bezierCurveTo(len * 0.3, -len * 0.32, len * 0.75, -len * 0.26, len, 0)
  g.bezierCurveTo(len * 0.75, len * 0.24, len * 0.3, len * 0.3, 0, 0)
  g.fillStyle = p.leaf
  g.fill()
  g.beginPath()
  g.moveTo(len * 0.05, len * 0.02)
  g.quadraticCurveTo(len * 0.5, -len * 0.06, len * 0.95, 0)
  g.strokeStyle = p.leaf2
  g.lineWidth = Math.max(0.8, len * 0.05)
  g.stroke()
  g.restore()
}
/** a peony seen from above: three rings of ruffled petals (curves), a gold heart */
function peony(g: G, x: number, y: number, r: number, rot: number, p: Pal, rnd: () => number) {
  g.save()
  g.translate(x, y)
  g.rotate(rot)
  for (let k = 0; k < 5; k++) leaf(g, Math.cos(rot + k * 1.3) * r * 0.6, Math.sin(rot + k * 1.3) * r * 0.6, r * (1.1 + rnd() * 0.4), k * 1.3 + rnd() * 0.4, p)
  const rings: [number, number, string][] = [
    [r, 7, p.petal2],
    [r * 0.74, 6, p.petal],
    [r * 0.48, 5, p.petal2],
  ]
  rings.forEach(([rr, n, col], ri) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ri * 0.4 + rnd() * 0.2
      const w = ((Math.PI * 2) / n) * 0.72
      // a petal: from the centre out to a ruffled rim (two bumps)
      g.beginPath()
      g.moveTo(0, 0)
      const a0 = a - w
      const a1 = a + w
      const rim = (t: number) => rr * (0.92 + 0.08 * Math.sin(t * Math.PI * 4))
      g.quadraticCurveTo(Math.cos(a0) * rr * 0.7, Math.sin(a0) * rr * 0.7, Math.cos(a0) * rim(0) * 0.96, Math.sin(a0) * rim(0) * 0.96)
      g.quadraticCurveTo(Math.cos(a - w / 2) * rr * 1.12, Math.sin(a - w / 2) * rr * 1.12, Math.cos(a) * rim(0.5), Math.sin(a) * rim(0.5))
      g.quadraticCurveTo(Math.cos(a + w / 2) * rr * 1.12, Math.sin(a + w / 2) * rr * 1.12, Math.cos(a1) * rim(1) * 0.96, Math.sin(a1) * rim(1) * 0.96)
      g.quadraticCurveTo(Math.cos(a1) * rr * 0.7, Math.sin(a1) * rr * 0.7, 0, 0)
      g.fillStyle = col
      g.fill()
      g.strokeStyle = p.vein
      g.lineWidth = 0.8
      g.stroke()
    }
  })
  g.beginPath()
  g.arc(0, 0, r * 0.16, 0, Math.PI * 2)
  g.fillStyle = p.heart
  g.fill()
  g.restore()
}
/** the cover: ground, big peonies and scattered leaves, clipped to the quilt */
function quiltCover(g: G, p: Pal) {
  g.save()
  quiltPath(g)
  g.clip()
  const gr = g.createLinearGradient(0, 510, 0, 780)
  gr.addColorStop(0, p.ground)
  gr.addColorStop(1, p.ground2)
  g.fillStyle = gr
  g.fillRect(40, 500, 320, 290)
  const rnd = prng(11)
  // the print: big peonies on a loose half-drop grid (the top surface's are foreshortened)
  const spots: [number, number, number][] = [
    [126, 556, 28],
    [216, 566, 26],
    [304, 596, 20],
    [92, 640, 26],
    [176, 644, 30],
    [262, 640, 27],
    [120, 742, 26],
    [214, 746, 26],
    [304, 738, 22],
  ]
  for (const [x, y, r] of spots) {
    g.save()
    g.translate(x, y)
    // on the top surface the flowers are seen at a slant
    if (y < 690) g.scale(1, 0.7)
    peony(g, 0, 0, r, rnd() * 6, p, rnd)
    g.restore()
  }
  for (let i = 0; i < 10; i++) leaf(g, 60 + rnd() * 280, 560 + rnd() * 210, 14 + rnd() * 8, rnd() * 6, p)
  g.restore()
}
/** soft folds: curved shadow bands and highlights across the drape and the top (matt cotton) */
function quiltFolds(g: G, lit: boolean) {
  g.save()
  quiltPath(g)
  g.clip()
  const shade: [number, number, number] = lit ? [70, 0, 10] : [0, 0, 0]
  const hiC: [number, number, number] = lit ? [255, 225, 205] : [150, 172, 225]
  const sA = lit ? 0.42 : 0.6
  const hA = lit ? 0.14 : 0.05
  /** a soft stroke: the same curve three times, wide and faint to narrow and darker (no ctx.filter) */
  const soft = (path: () => void, c: [number, number, number], a: number, w: number) => {
    g.lineCap = 'round'
    for (const [k, f] of [
      [2.6, 0.16],
      [1.6, 0.24],
      [0.8, 0.34],
    ]) {
      g.beginPath()
      path()
      g.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${a * f})`
      g.lineWidth = w * k
      g.stroke()
    }
  }
  // the form: the lump catches the moon from the window (upper left); the far end and the drape fall away
  const fg = g.createRadialGradient(130, 560, 10, 150, 590, 230)
  fg.addColorStop(0, lit ? 'rgba(255,230,210,0.16)' : 'rgba(150,172,225,0.1)')
  fg.addColorStop(0.5, 'rgba(0,0,0,0)')
  fg.addColorStop(1, lit ? 'rgba(50,0,8,0.3)' : 'rgba(0,0,0,0.45)')
  g.fillStyle = fg
  g.fillRect(40, 500, 320, 290)
  // the drape below the mattress's edge is in shade
  const cr = creasePts()
  const creasePath = (dy: number) => () => {
    g.moveTo(cr[0][0], cr[0][1] + dy)
    for (let i = 0; i < cr.length - 1; i++) {
      const [x0, y0] = cr[i]
      const [x1, y1] = cr[i + 1]
      g.quadraticCurveTo(x0, y0 + dy, (x0 + x1) / 2, (y0 + y1) / 2 + dy)
    }
    g.lineTo(cr[cr.length - 1][0], cr[cr.length - 1][1] + dy)
  }
  g.beginPath()
  creasePath(0)()
  g.lineTo(360, 800)
  g.lineTo(40, 800)
  g.closePath()
  const dg = g.createLinearGradient(0, 690, 0, 780)
  dg.addColorStop(0, lit ? 'rgba(50,0,8,0.12)' : 'rgba(0,0,0,0.2)')
  dg.addColorStop(1, lit ? 'rgba(50,0,8,0.34)' : 'rgba(0,0,0,0.45)')
  g.fillStyle = dg
  g.fill()
  // the edge of the mattress under the quilt: a soft rounded turn, lit above, shaded below
  soft(creasePath(-5), hiC, hA, 6)
  soft(creasePath(6), shade, sA, 6)
  // the lump: soft wrinkles curving round it, from the peak down toward the foot and the near side
  const wr: [number, number, number, number, number, number, number][] = [
    [150, 530, 204, 544, 226, 588, 7],
    [114, 552, 102, 600, 116, 652, 8],
    [196, 584, 236, 612, 230, 668, 9],
    [266, 560, 292, 594, 298, 640, 6],
  ]
  for (const [x0, y0, cx, cy, x1, y1, w] of wr) {
    soft(() => {
      g.moveTo(x0, y0)
      g.quadraticCurveTo(cx, cy, x1, y1)
    }, shade, sA * 0.8, w)
    soft(() => {
      g.moveTo(x0 - 6, y0 + 2)
      g.quadraticCurveTo(cx - 7, cy, x1 - 7, y1)
    }, hiC, hA, w * 0.5)
  }
  // folds hanging down the drape, gathering into the hem's scallops
  for (const [x, bend] of [
    [96, -6],
    [142, 5],
    [190, -5],
    [238, 6],
    [286, -4],
  ]) {
    soft(() => {
      g.moveTo(x, 706)
      g.bezierCurveTo(x + bend, 726, x - bend, 748, x + bend * 0.6, 776)
    }, shade, sA * 0.9, 7)
  }
  // the hem: a bound edge
  g.restore()
  g.save()
  g.beginPath()
  const xs = [332, 286, 238, 190, 142, 96, 66]
  g.moveTo(xs[0], 768)
  for (let i = 1; i < xs.length; i++) g.quadraticCurveTo((xs[i - 1] + xs[i]) / 2, 776 + (i % 2) * 3, xs[i], 768 - (i % 2) * 2)
  g.strokeStyle = lit ? '#7A1418' : '#120A0C'
  g.lineWidth = 3
  g.stroke()
  g.restore()
}

// ---------------------------------------------------------------- the room
interface RoomPal {
  wall: string
  wallEdge: string
  floor: string
  floor2: string
  skirt: string
  frame: string
  casing: string
  leaf: string
  panel: string
  head: string
  head2: string
  sheet: string
  pillow: string
  pillow2: string
  stand: string
  stand2: string
  cat: string
  cat2: string
  curtain: string
  curtain2: string
}
const DARK: RoomPal = {
  wall: '#141A28',
  wallEdge: '#0D111B',
  floor: '#10141F',
  floor2: '#0A0D15',
  skirt: '#181E2C',
  frame: '#1A2131',
  casing: '#1B2030',
  leaf: '#262B38',
  panel: '#20252F',
  head: '#17151D',
  head2: '#110F15',
  sheet: '#1A1F2B',
  pillow: '#232938',
  pillow2: '#1A1F2B',
  stand: '#1A171C',
  stand2: '#141216',
  cat: '#0A0B10',
  cat2: '#15161D',
  curtain: '#1C2233',
  curtain2: '#141927',
}
/** the same room in the corridor's warm light (seen only inside the wedge) */
const LIT: RoomPal = {
  wall: '#8A7458',
  wallEdge: '#6A5640',
  floor: '#9A7650',
  floor2: '#7A5C3E',
  skirt: '#B0946C',
  frame: '#A08A6A',
  casing: '#B49C78',
  leaf: '#A68E6C',
  panel: '#8E7858',
  head: '#6A4630',
  head2: '#523422',
  sheet: '#E6D8BE',
  pillow: '#F2E6CC',
  pillow2: '#D8C6A4',
  stand: '#7A5434',
  stand2: '#5E3E26',
  cat: '#5A4C40',
  cat2: '#7A6A58',
  curtain: '#8A8070',
  curtain2: '#6A6050',
}

function wallAndFloor(g: G, p: RoomPal, lit: boolean, x0: number, x1: number) {
  const wg = g.createRadialGradient(200, 300, 40, 200, 320, 420)
  wg.addColorStop(0, p.wall)
  wg.addColorStop(1, p.wallEdge)
  g.fillStyle = wg
  g.fillRect(x0, 0, x1 - x0, 476)
  // the floor: boards running away from us, darker toward the bottom
  const fg = g.createLinearGradient(0, 474, 0, SH)
  fg.addColorStop(0, p.floor)
  fg.addColorStop(1, p.floor2)
  g.fillStyle = fg
  g.fillRect(x0, 474, x1 - x0, SH - 474)
  g.strokeStyle = lit ? 'rgba(60,35,15,0.35)' : 'rgba(0,0,0,0.35)'
  g.lineWidth = 1.2
  for (let i = -8; i <= 14; i++) {
    g.beginPath()
    g.moveTo(195 + i * 30, 474)
    g.lineTo(195 + i * 78, SH)
    g.stroke()
  }
  // the skirting board
  g.fillStyle = p.skirt
  g.fillRect(x0, 462, x1 - x0, 12)
  g.fillStyle = lit ? 'rgba(60,35,15,0.3)' : 'rgba(0,0,0,0.3)'
  g.fillRect(x0, 472, x1 - x0, 2)
}

/** a frost fern: a curved stem with alternating curved fronds, branching once */
function fern(g: G, x: number, y: number, len: number, ang: number, curl: number, depth: number) {
  const pts: [number, number, number][] = []
  let a = ang
  let px = x
  let py = y
  const n = 9
  g.beginPath()
  g.moveTo(px, py)
  for (let i = 0; i < n; i++) {
    const step = len / n
    const nx = px + Math.cos(a) * step
    const ny = py + Math.sin(a) * step
    g.quadraticCurveTo(px + Math.cos(a - curl * 0.5) * step * 0.6, py + Math.sin(a - curl * 0.5) * step * 0.6, nx, ny)
    pts.push([nx, ny, a])
    px = nx
    py = ny
    a += curl
  }
  g.stroke()
  pts.forEach(([fx, fy, fa], i) => {
    if (i > n - 2) return
    const fl = (len / n) * (1.5 - i / n) * (depth ? 1 : 0.7)
    for (const s of [-1, 1]) {
      const b = fa + s * 0.9
      g.beginPath()
      g.moveTo(fx, fy)
      g.quadraticCurveTo(fx + Math.cos(b) * fl * 0.6, fy + Math.sin(b) * fl * 0.6, fx + Math.cos(b + s * 0.4) * fl, fy + Math.sin(b + s * 0.4) * fl)
      g.stroke()
    }
    if (depth && i === 3) fern(g, fx, fy, len * 0.45, fa - 0.9, curl * 1.2, 0)
  })
}

function windowArt(g: G, p: RoomPal, lit: boolean, dawn: number) {
  const { x0, x1, y0, y1 } = WIN
  // the frame
  g.fillStyle = p.frame
  g.beginPath()
  g.roundRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16, 3)
  g.fill()
  // the pane: moonlit, or at dawn pale
  const pg = g.createLinearGradient(x0, y0, x1, y1)
  if (dawn > 0) {
    pg.addColorStop(0, mix('#3A4C6A', '#DCE6F0', dawn))
    pg.addColorStop(1, mix('#2A3A55', '#C9D8E8', dawn))
  } else {
    pg.addColorStop(0, '#34486A')
    pg.addColorStop(0.6, '#2A3A55')
    pg.addColorStop(1, '#223048')
  }
  g.fillStyle = pg
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
  // the moon, low in the upper left, its halo in the glass
  if (dawn < 1) {
    const mg = g.createRadialGradient(56, 132, 2, 56, 132, 60)
    mg.addColorStop(0, `rgba(220,232,255,${0.5 * (1 - dawn)})`)
    mg.addColorStop(1, 'rgba(220,232,255,0)')
    g.fillStyle = mg
    g.fillRect(x0, y0, x1 - x0, y1 - y0)
    g.beginPath()
    g.arc(56, 132, 11, 0, Math.PI * 2)
    g.fillStyle = `rgba(236,242,255,${0.9 * (1 - dawn)})`
    g.fill()
    // a crescent's shadow side
    g.beginPath()
    g.arc(61, 129, 10, 0, Math.PI * 2)
    g.fillStyle = `rgba(52,72,106,${0.85 * (1 - dawn)})`
    g.fill()
  }
  // frost ferns creeping in from the corners: curved, branching
  g.save()
  g.beginPath()
  g.rect(x0, y0, x1 - x0, y1 - y0)
  g.clip()
  g.strokeStyle = dawn > 0 ? 'rgba(255,255,255,0.5)' : 'rgba(210,226,255,0.34)'
  g.lineWidth = 1
  g.lineCap = 'round'
  fern(g, x0, y1, 52, -0.9, 0.06, 1)
  fern(g, x0 + 2, y1 - 2, 40, -0.25, -0.05, 1)
  fern(g, x1, y1, 44, -2.3, -0.07, 1)
  fern(g, x0, y0, 38, 0.7, -0.06, 1)
  fern(g, x1 - 2, y0, 30, 2.3, 0.08, 0)
  // a frosted rim
  const fr = g.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 40, (x0 + x1) / 2, (y0 + y1) / 2, 110)
  fr.addColorStop(0, 'rgba(220,235,255,0)')
  fr.addColorStop(1, 'rgba(220,235,255,0.12)')
  g.fillStyle = fr
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
  g.restore()
  // the glazing bars
  g.fillStyle = p.frame
  g.fillRect((x0 + x1) / 2 - 2, y0, 4, y1 - y0)
  g.fillRect(x0, (y0 + y1) / 2 - 2, x1 - x0, 4)
  // the curtain, half drawn over the right of the window: folds as curves
  const cx0 = 98
  const cx1 = 166
  const cg = g.createLinearGradient(cx0, 0, cx1, 0)
  cg.addColorStop(0, p.curtain2)
  cg.addColorStop(1, p.curtain)
  g.fillStyle = cg
  g.beginPath()
  g.moveTo(cx0, 84)
  g.lineTo(cx1, 84)
  g.bezierCurveTo(cx1 + 2, 160, cx1 + 4, 230, cx1 + 6, 292)
  g.quadraticCurveTo((cx0 + cx1) / 2 + 10, 300, cx0 + 14, 290)
  g.bezierCurveTo(cx0 + 4, 220, cx0 - 2, 150, cx0, 84)
  g.fill()
  g.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const fx = cx0 + 14 + i * 15
    g.beginPath()
    g.moveTo(fx, 88)
    g.bezierCurveTo(fx - 3, 160, fx + 4, 220, fx + 2 + i, 288)
    g.strokeStyle = lit ? 'rgba(40,30,20,0.16)' : 'rgba(0,0,0,0.18)'
    g.lineWidth = 7
    g.stroke()
    g.strokeStyle = lit ? 'rgba(40,30,20,0.16)' : 'rgba(0,0,0,0.16)'
    g.lineWidth = 3
    g.stroke()
    g.beginPath()
    g.moveTo(fx + 6, 88)
    g.bezierCurveTo(fx + 3, 160, fx + 10, 220, fx + 8 + i, 288)
    g.strokeStyle = lit ? 'rgba(255,240,220,0.14)' : 'rgba(140,160,210,0.07)'
    g.lineWidth = 3
    g.stroke()
  }
  // the rod
  g.fillStyle = p.frame
  g.fillRect(x0 - 14, 80, x1 - x0 + 46, 4)
}

function doorFrame(g: G, p: RoomPal) {
  const { x0, x1, y0, y1 } = DOOR
  g.fillStyle = p.casing
  g.fillRect(x0 - 9, y0 - 9, x1 - x0 + 18, y1 - y0 + 9)
  g.fillStyle = 'rgba(0,0,0,0.25)'
  g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, 2)
}
/** the door leaf, shut or swung toward the hinge (right) to `u` (0 shut .. 1 at 30 % of its width) */
export function doorLeaf(g: G, u: number, lit: boolean) {
  const { x0, x1, y0, y1 } = DOOR
  const w = (x1 - x0) * (1 - 0.7 * u)
  const lx = x1 - w
  const p = lit ? LIT : DARK
  g.fillStyle = p.leaf
  g.fillRect(lx, y0, w, y1 - y0)
  // two sunk panels (foreshortened with the leaf)
  g.save()
  g.translate(lx, 0)
  g.scale(w / (x1 - x0), 1)
  g.fillStyle = p.panel
  g.fillRect(14, y0 + 22, x1 - x0 - 28, 130)
  g.fillRect(14, y0 + 176, x1 - x0 - 28, 150)
  g.strokeStyle = lit ? 'rgba(255,240,210,0.18)' : 'rgba(255,255,255,0.05)'
  g.lineWidth = 1.5
  g.strokeRect(14, y0 + 22, x1 - x0 - 28, 130)
  g.strokeRect(14, y0 + 176, x1 - x0 - 28, 150)
  g.restore()
  // the handle, on the latch side (left)
  const hx = lx + 9 * (w / (x1 - x0))
  g.fillStyle = lit ? '#D8C8A0' : '#3A3F4C'
  g.beginPath()
  g.roundRect(hx - 1, 300, 6 * (w / (x1 - x0)) + 2, 4, 2)
  g.fill()
  g.beginPath()
  g.arc(hx + 1, 302, 3.4, 0, Math.PI * 2)
  g.fill()
  if (u > 0) {
    // the leaf's edge, seen as it swings
    g.fillStyle = lit ? 'rgba(80,60,40,0.6)' : '#1A1E28'
    g.fillRect(lx - 3, y0, 3, y1 - y0)
  }
}

function bed(g: G, p: RoomPal, lit: boolean) {
  // the frame's front, under the mattress
  g.fillStyle = p.head2
  g.fillRect(14, 764, 330, 22)
  // the headboard, on the left: rounded top, a little grain
  const hg = g.createLinearGradient(20, 0, 60, 0)
  hg.addColorStop(0, p.head2)
  hg.addColorStop(1, p.head)
  g.fillStyle = hg
  g.beginPath()
  g.moveTo(20, 786)
  g.lineTo(20, 440)
  g.quadraticCurveTo(20, 418, 40, 418)
  g.quadraticCurveTo(60, 418, 60, 440)
  g.lineTo(60, 786)
  g.closePath()
  g.fill()
  g.strokeStyle = lit ? 'rgba(40,20,10,0.3)' : 'rgba(0,0,0,0.3)'
  g.lineWidth = 1
  for (const x of [30, 41, 51]) {
    g.beginPath()
    g.moveTo(x, 430)
    g.bezierCurveTo(x + 2, 560, x - 2, 660, x + 1, 780)
    g.stroke()
  }
  // the sheet on the mattress
  g.fillStyle = p.sheet
  g.beginPath()
  // (tucked under the quilt at the foot: its far corner rounded, its right edge inside the quilt's)
  g.moveTo(58, 520)
  g.lineTo(300, 520)
  g.quadraticCurveTo(326, 520, 328, 548)
  g.lineTo(330, 770)
  g.lineTo(58, 770)
  g.closePath()
  g.fill()
  // the pillow, at the head end: a soft cushion with a dent
  const pg = g.createRadialGradient(92, 520, 6, 92, 530, 52)
  pg.addColorStop(0, p.pillow)
  pg.addColorStop(1, p.pillow2)
  g.fillStyle = pg
  g.beginPath()
  g.moveTo(54, 528)
  g.bezierCurveTo(52, 498, 80, 490, 100, 494)
  g.bezierCurveTo(124, 496, 138, 508, 136, 530)
  g.bezierCurveTo(138, 556, 118, 572, 96, 570)
  g.bezierCurveTo(70, 570, 54, 556, 54, 528)
  g.fill()
  g.beginPath()
  g.moveTo(74, 524)
  g.quadraticCurveTo(96, 540, 120, 524)
  g.strokeStyle = lit ? 'rgba(120,90,50,0.25)' : 'rgba(0,0,0,0.3)'
  g.lineWidth = 4
  g.stroke()
}

function nightstand(g: G, p: RoomPal, lit: boolean) {
  const { x0, x1, y0, y1 } = STAND
  g.fillStyle = p.stand2
  g.fillRect(x0, y0 + 6, x1 - x0, y1 - y0 - 6)
  // the top, a lip seen from a little above
  g.fillStyle = p.stand
  g.beginPath()
  g.roundRect(x0 - 4, y0, x1 - x0 + 8, 10, 2)
  g.fill()
  // a drawer and its knob
  g.strokeStyle = lit ? 'rgba(40,20,10,0.4)' : 'rgba(0,0,0,0.45)'
  g.lineWidth = 1.5
  g.strokeRect(x0 + 8, y0 + 22, x1 - x0 - 16, 44)
  g.fillStyle = lit ? '#C8A878' : '#2A262C'
  g.beginPath()
  g.arc((x0 + x1) / 2, y0 + 44, 3.5, 0, Math.PI * 2)
  g.fill()
  // the clock's body (the digits are live)
  g.fillStyle = lit ? '#2A2624' : '#0E0F14'
  g.beginPath()
  g.roundRect(CLOCK.x - 38, CLOCK.y - 16, 76, 32, 6)
  g.fill()
  g.fillStyle = lit ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)'
  g.fillRect(CLOCK.x - 34, CLOCK.y - 14, 68, 2)
}

/** the cat, curled at the foot end: a loaf with two ears and a tail round it (eyes are live) */
function cat(g: G, p: RoomPal) {
  const { x, y, w } = CAT
  g.save()
  g.translate(x, y)
  g.fillStyle = p.cat
  g.beginPath()
  g.moveTo(-w / 2, 6)
  g.bezierCurveTo(-w / 2, -14, -w / 4, -18, 2, -18)
  g.bezierCurveTo(w / 4, -18, w / 2, -12, w / 2, 4)
  g.bezierCurveTo(w / 2, 14, w / 4, 16, 0, 16)
  g.bezierCurveTo(-w / 4, 16, -w / 2, 14, -w / 2, 6)
  g.fill()
  // the head, a little to the left, and its ears (curved sides)
  g.beginPath()
  g.ellipse(-12, -14, 13, 11, 0, 0, Math.PI * 2)
  g.fill()
  for (const s of [-1, 1]) {
    g.beginPath()
    g.moveTo(-12 + s * 4, -22)
    g.quadraticCurveTo(-12 + s * 9, -32, -12 + s * 11, -30)
    g.quadraticCurveTo(-12 + s * 13, -22, -12 + s * 12, -16)
    g.closePath()
    g.fill()
  }
  // the tail round the front
  g.beginPath()
  g.moveTo(w / 2 - 2, 6)
  g.bezierCurveTo(w / 2 + 4, 18, 0, 22, -w / 2 + 8, 14)
  g.strokeStyle = p.cat
  g.lineWidth = 7
  g.lineCap = 'round'
  g.stroke()
  // a rim of light along the back
  g.beginPath()
  g.moveTo(-4, -18)
  g.bezierCurveTo(w / 4, -18, w / 2, -12, w / 2, 2)
  g.strokeStyle = p.cat2
  g.lineWidth = 1.5
  g.stroke()
  g.restore()
}

/** the moonlight patch on the floor, below the bed on the left */
function moonPatch(g: G, dawn: number) {
  g.save()
  g.beginPath()
  g.moveTo(-10, 796)
  g.lineTo(118, 790)
  g.lineTo(150, 844)
  g.lineTo(-10, 844)
  g.closePath()
  g.fillStyle = `rgba(150,175,220,${0.08 + dawn * 0.1})`
  g.fill()
  g.restore()
}

/** the whole room into `g` (scene transform already set), the door shut */
export function drawRoom(g: G, lit: boolean, dawn: number, x0: number, x1: number) {
  const p = lit ? LIT : DARK
  wallAndFloor(g, p, lit, x0, x1)
  windowArt(g, p, lit, dawn)
  doorFrame(g, p)
  // the door's opening is filled by the leaf (live); the room behind is the corridor
  if (!lit) moonPatch(g, dawn)
  bed(g, p, lit)
  quiltCover(g, lit ? LIT_Q : DARK_Q)
  quiltFolds(g, lit)
  cat(g, p)
  nightstand(g, p, lit)
  if (lit) {
    // the corridor light pools near the door and fades with distance
    const lg = g.createRadialGradient(300, 470, 20, 260, 560, 420)
    lg.addColorStop(0, 'rgba(255,220,160,0.35)')
    lg.addColorStop(1, 'rgba(255,220,160,0)')
    g.fillStyle = lg
    g.fillRect(x0, 300, x1 - x0, SH - 300)
  } else {
    // the moon's faint wash over the top of the quilt
    const mg = g.createRadialGradient(80, 300, 30, 120, 520, 300)
    mg.addColorStop(0, 'rgba(120,150,210,0.06)')
    mg.addColorStop(1, 'rgba(120,150,210,0)')
    g.fillStyle = mg
    g.fillRect(x0, 0, x1 - x0, SH)
    // the door, shut (the lit room has none: the doorway covers it)
    doorLeaf(g, 0, false)
    if (dawn > 0) {
      // dawn: the whole room lifts by about a fifth, palest near the window
      g.save()
      g.globalCompositeOperation = 'lighter'
      const dg = g.createRadialGradient(90, 170, 20, 140, 400, 640)
      dg.addColorStop(0, `rgba(150,165,190,${0.22 * dawn})`)
      dg.addColorStop(1, `rgba(120,135,160,${0.14 * dawn})`)
      g.fillStyle = dg
      g.fillRect(x0, 0, x1 - x0, SH)
      g.restore()
    }
  }
}

/** a soft-edged mask of the wedge (white inside), to cut the lit room down to it */
export function wedgeMask(g: G, soft: number, S: number) {
  g.save()
  // a soft edge without ctx.filter: the polygon drawn with a shadow, offset so only the shadow lands (shadow
  // offsets and blur are in canvas px, the path in scene px)
  const off = 4000
  g.shadowColor = '#fff'
  g.shadowBlur = soft * S
  g.shadowOffsetX = off * S
  g.beginPath()
  WEDGE.forEach(([x, y], i) => (i ? g.lineTo(x - off, y) : g.moveTo(x - off, y)))
  g.closePath()
  g.fillStyle = '#fff'
  g.fill()
  g.restore()
}

// ---------------------------------------------------------------- the glow
export type GlowKind = 'cool' | 'warm' | 'hot' | 'old' | 'torch'
export const GLOW_COL: Record<GlowKind, [number, number, number]> = {
  cool: [159, 208, 255],
  warm: [255, 226, 168],
  hot: [255, 176, 112],
  old: [184, 240, 192],
  torch: [255, 217, 138],
}
const rgba = ([r, g, b]: [number, number, number], a: number) => `rgba(${r},${g},${b},${a})`
/** the glow's region (scene px): the bed, the pillow, the wall above it */
export const GLOW_BOX = { x: 0, y: 220, w: 360, h: 600 } as const
/** one glow colour's light, baked: spill on the wall, headboard and pillow; a pool on the sheet in front of the
 *  mouth; the mound itself cut out (it stays dark, a silhouette) except for a bright slit along its top near the
 *  pillow. Drawn with 'lighter'. */
export function bakeGlow(S: number, kind: GlowKind): Spr {
  const { x, y, w, h } = GLOW_BOX
  const { c, g } = mk(w * S, h * S)
  g.scale(S, S)
  g.translate(-x, -y)
  const col = GLOW_COL[kind]
  const torch = kind === 'torch'
  const R = kind === 'old' ? 0.72 : 1
  // the spill above the mound: pillow, headboard, wall
  const sp = g.createRadialGradient(118, 540, 10, 118, 520, 190 * R)
  sp.addColorStop(0, rgba(col, torch ? 0.55 : 0.42))
  sp.addColorStop(0.5, rgba(col, torch ? 0.2 : 0.14))
  sp.addColorStop(1, rgba(col, 0))
  g.fillStyle = sp
  g.fillRect(x, y, w, h)
  if (torch) {
    // the torch's cone, out of the slit by the pillow and up the headboard and the wall: nested cones, each a
    // little wider and fainter, so its edges are soft (no ctx.filter)
    g.save()
    g.translate(126, 556)
    const dir = Math.atan2(330 - 556, -6 - 126)
    const L = 300
    for (let i = 0; i < 12; i++) {
      const half = 0.12 + i * 0.03
      const a = 0.045
      const cg = g.createRadialGradient(0, 0, 6, 0, 0, L)
      cg.addColorStop(0, rgba(col, a * 2.2))
      cg.addColorStop(0.55, rgba(col, a))
      cg.addColorStop(1, rgba(col, 0))
      g.fillStyle = cg
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, L, dir - half, dir + half)
      g.closePath()
      g.fill()
    }
    g.restore()
  }
  // the pool in front of the mouth: the sheet, the quilt's hem, the floor
  const pool = g.createRadialGradient(164, 708, 6, 164, 712, 140 * R)
  pool.addColorStop(0, rgba(col, 0.75))
  pool.addColorStop(0.4, rgba(col, 0.25))
  pool.addColorStop(1, rgba(col, 0))
  g.fillStyle = pool
  g.fillRect(x, y, w, h)
  // the mound stays dark above the mattress's edge (a silhouette); the drape below the mouth takes the pool.
  // Cut softly (shadow trick, no ctx.filter): a separate mask, then destination-out
  const m = mk(w * S, h * S)
  m.g.scale(S, S)
  m.g.translate(-x, -y)
  const off = 4000
  m.g.shadowColor = '#000'
  m.g.shadowBlur = 8 * S
  m.g.shadowOffsetX = off * S
  m.g.translate(-off, 0)
  m.g.beginPath()
  m.g.moveTo(86, 566)
  quiltTop(m.g, false)
  m.g.bezierCurveTo(338, 576, 344, 640, 340, 690)
  m.g.lineTo(60, 690)
  m.g.bezierCurveTo(62, 640, 66, 600, 86, 566)
  m.g.fillStyle = '#000'
  m.g.fill()
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'destination-out'
  g.drawImage(m.c, 0, 0)
  g.restore()
  // the slit: where the quilt is lifted near the pillow, a soft rim along the top edge, x 96 to 200
  // (faded along x by a gradient, so it has no ends: it rises from the pillow and dies away past x 200)
  g.save()
  g.lineCap = 'round'
  for (const [lw, a] of [
    [12, 0.08],
    [6, 0.16],
    [2.5, 0.5],
  ] as [number, number][]) {
    const rg = g.createLinearGradient(84, 0, 240, 0)
    rg.addColorStop(0, rgba(col, 0))
    rg.addColorStop(0.12, rgba(col, a))
    rg.addColorStop(0.65, rgba(col, a))
    rg.addColorStop(1, rgba(col, 0))
    g.beginPath()
    quiltTop(g)
    g.strokeStyle = rg
    g.lineWidth = lw
    g.stroke()
  }
  g.restore()
  return { c, s: S, x, y }
}

// ---------------------------------------------------------------- the tent mouth, the phone, the book
/** the mouth's outline at openness u (0 shut, 1 open): the quilt's edge lifted from foot to foot, highest a little
 *  left of centre (toward the pillow), with a soft wave in it */
type P = [number, number]
/** the lifted edge as three cubics: steep up from the pillow side to a pinch (where the hand holds the quilt up, the
 *  highest point), then a long sag down to the foot side. Not symmetric: it is fabric, not a doorway. */
function mouthSegs(u: number, dy = 0): [P, P, P, P][] {
  const { x0, x1, y, apex } = MOUTH
  const h = (y - apex) * u
  const Y = (k: number) => y - h * k + dy
  return [
    [[x0, Y(0)], [x0 + 4, Y(0.72)], [98, Y(1.02)], [PINCH.x, Y(1)]],
    [[PINCH.x, Y(1)], [150, Y(1.0)], [206, Y(0.84)], [236, Y(0.6)]],
    [[236, Y(0.6)], [254, Y(0.42)], [x1 + 2, Y(0.14)], [x1, Y(0)]],
  ]
}
function mouthArch(g: G, u: number, dy = 0) {
  const s = mouthSegs(u, dy)
  g.moveTo(s[0][0][0], s[0][0][1])
  for (const [, a, b, c] of s) g.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1])
}
/** points along the lifted edge (with the direction there), for the print on it */
function mouthPts(u: number, dy: number, step: number): [number, number, number][] {
  const out: [number, number, number][] = []
  for (const [p0, p1, p2, p3] of mouthSegs(u, dy)) {
    for (let t = 0; t < 1; t += step) {
      const m = 1 - t
      const x = m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0]
      const yy = m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1]
      const dx = 3 * m * m * (p1[0] - p0[0]) + 6 * m * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0])
      const dyy = 3 * m * m * (p1[1] - p0[1]) + 6 * m * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])
      out.push([x, yy, Math.atan2(dyy, dx)])
    }
  }
  return out
}
/** where the quilt is held up: the pinch, a little toward the pillow */
const PINCH = { x: 122 } as const
/** the tent's inside, as a clip for what stands in it */
export function mouthClip(g: G, u: number) {
  g.beginPath()
  mouthArch(g, u)
  g.lineTo(MOUTH.x1, MOUTH.y + 40)
  g.lineTo(MOUTH.x0, MOUTH.y + 40)
  g.closePath()
  g.clip()
}
/** inside the tent: the quilt's cotton lining lit warm by the device, deepest at the back; then the lifted hem */
export function drawMouth(g: G, u: number, col: [number, number, number], dim: number) {
  if (u <= 0.01) return
  const { x0, x1, y } = MOUTH
  g.save()
  g.beginPath()
  mouthArch(g, u)
  g.closePath()
  const ig = g.createRadialGradient(164, y - 30, 8, 160, y - 40, 120)
  ig.addColorStop(0, `rgba(255,214,168,${dim})`)
  ig.addColorStop(0.4, `rgba(236,140,104,${0.9 * dim + 0.1})`)
  ig.addColorStop(1, 'rgb(84,26,26)')
  g.fillStyle = ig
  g.fill()
  g.clip()
  // the device's own colour washes the middle of the tent
  const tg = g.createRadialGradient(164, y - 40, 4, 164, y - 50, 90)
  tg.addColorStop(0, rgba(col, 0.35 * dim))
  tg.addColorStop(1, rgba(col, 0))
  g.fillStyle = tg
  g.fillRect(x0, y - 160, x1 - x0, 160)
  // the lining's folds: soft curves converging to the back of the tent
  g.lineCap = 'round'
  for (const [ax, bx, by] of [
    [92, 138, 600],
    [240, 196, 610],
    [120, 150, 590],
    [210, 180, 604],
  ]) {
    for (const [w, a] of [
      [12, 0.1],
      [6, 0.16],
    ]) {
      g.beginPath()
      g.moveTo(ax, y)
      g.quadraticCurveTo((ax + bx) / 2 + 4, y - 50, bx, by)
      g.strokeStyle = `rgba(90,20,18,${a})`
      g.lineWidth = w
      g.stroke()
    }
  }
  // the back of the tent is dark: the quilt is thick
  const bg = g.createLinearGradient(0, y - 150, 0, y - 60)
  bg.addColorStop(0, 'rgba(50,12,14,0.7)')
  bg.addColorStop(1, 'rgba(50,12,14,0)')
  g.fillStyle = bg
  g.fillRect(x0, y - 160, x1 - x0, 100)
  g.restore()
}
/** the lifted hem over the mouth: the quilt's printed outside (dark), its thickness, its lining lit underneath */
export function drawHem(g: G, u: number, col: [number, number, number], dim: number) {
  if (u <= 0.01) return
  g.save()
  g.lineCap = 'round'
  g.lineJoin = 'round'
  // the lifted flap: a band of the cover, its print side toward us, catching the glow from under it; it melts into
  // the quilt toward the mattress (no stubs at the feet)
  const fade = (rgb: string, a: number) => {
    const bg = g.createLinearGradient(0, MOUTH.apex - 24, 0, MOUTH.y)
    bg.addColorStop(0, `rgba(${rgb},${a})`)
    bg.addColorStop(0.65, `rgba(${rgb},${a * 0.85})`)
    bg.addColorStop(1, `rgba(${rgb},0)`)
    return bg
  }
  for (const [w, a, dy, rgb] of [
    [26, 0.35, -11, '36,12,18'],
    [18, 1, -9, '128,34,40'],
  ] as [number, number, number, string][]) {
    g.beginPath()
    mouthArch(g, u, dy)
    g.strokeStyle = fade(rgb, a)
    g.lineWidth = w
    g.stroke()
  }
  // the print on it: small peonies and leaves along the flap, lit from below, fading toward the feet
  const pts = mouthPts(u, -9, 1 / 7)
  pts.forEach(([x, y, a], i) => {
    const k = Math.max(0, Math.min(1, (MOUTH.y - 8 - y) / 50)) * u
    if (k <= 0.02) return
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.globalAlpha = k
    if (i % 2 === 0) {
      // a peony: five round petals, a gold heart
      g.fillStyle = '#E8788C'
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2
        g.beginPath()
        g.ellipse(Math.cos(pa) * 3.6, Math.sin(pa) * 2.6, 3.4, 2.6, pa, 0, Math.PI * 2)
        g.fill()
      }
      g.fillStyle = '#FFD25A'
      g.beginPath()
      g.arc(0, 0, 1.6, 0, Math.PI * 2)
      g.fill()
    } else {
      // a pair of leaves
      g.fillStyle = '#3F8A4E'
      for (const s of [-1, 1]) {
        g.beginPath()
        g.moveTo(0, 0)
        g.quadraticCurveTo(4, s * 4, 9, s * 1)
        g.quadraticCurveTo(4, s * 0.5, 0, 0)
        g.fill()
      }
    }
    g.restore()
  })
  // the pinch, where a hand holds the quilt up from inside: soft folds radiating from it into the flap and the quilt
  const top = mouthPts(u, -9, 1 / 7)[7] ?? [PINCH.x, MOUTH.apex, 0]
  const [px, py] = [PINCH.x, top[1]]
  for (const [dx, dyy, w] of [
    [-26, 30, 7],
    [34, -6, 8],
    [22, 26, 6],
    [-8, -26, 6],
  ]) {
    for (const [ww, a] of [
      [w * 2, 0.22],
      [w, 0.4],
    ]) {
      g.beginPath()
      g.moveTo(px, py + 2)
      g.quadraticCurveTo(px + dx * 0.5 + dyy * 0.2, py + dyy * 0.5 - dx * 0.15, px + dx, py + dyy)
      g.strokeStyle = `rgba(30,6,10,${a * u})`
      g.lineWidth = ww
      g.stroke()
    }
  }
  // the gathered fabric at the pinch catches the glow
  const pg = g.createRadialGradient(px, py + 4, 1, px, py + 4, 14)
  pg.addColorStop(0, `rgba(255,170,140,${0.35 * dim * u})`)
  pg.addColorStop(1, 'rgba(255,170,140,0)')
  g.fillStyle = pg
  g.fillRect(px - 14, py - 10, 28, 28)
  // the lining's edge, lit by the device: brightest at the top of the opening, gone where it meets the mattress
  const lg = g.createLinearGradient(0, MOUTH.apex - 10, 0, MOUTH.y)
  const c = `255,${Math.round(170 + col[1] * 0.15)},130`
  lg.addColorStop(0, `rgba(${c},${0.75 * dim + 0.15})`)
  lg.addColorStop(0.6, `rgba(${c},${0.3 * dim})`)
  lg.addColorStop(1, `rgba(${c},0)`)
  g.beginPath()
  mouthArch(g, u)
  g.strokeStyle = lg
  g.lineWidth = 2.5
  g.stroke()
  g.restore()
}

/** a line-wrapped paragraph: CJK breaks anywhere, other scripts at spaces */
export function wrap(g: G, text: string, w: number): string[] {
  const out: string[] = []
  const cjk = /[　-鿿＀-￯]/.test(text)
  const units = cjk ? [...text] : text.split(/(?<= )/)
  let line = ''
  for (const u of units) {
    // closing punctuation never starts a line: it hangs at the end of the last one
    const hang = cjk && /^[，。、？！；：」』）…]/.test(u)
    if (line && !hang && g.measureText(line + u).width > w) {
      out.push(line.trimEnd())
      line = u.trimStart()
    } else line += u
  }
  if (line) out.push(line.trimEnd())
  return out
}

export const FONT = 'ui-sans-serif, system-ui, -apple-system, "PingFang SC", "Noto Sans SC", sans-serif'
const SERIF = '"Songti SC", "Noto Serif SC", "Source Han Serif SC", Georgia, serif'

/** the phone (device 0) or the old one (device 1) standing in the mouth, a generic reading app: the chapter, its text,
 *  a progress bar filling along the bottom. No brand. */
export function drawPhone(g: G, device: 0 | 1, title: string, text: string, scroll: number, prog: number, u: number) {
  const old = device === 1
  const w = old ? 84 : PHONE.w
  const h = old ? 110 : PHONE.h
  const x = MOUTH.cx - w / 2
  const y = MOUTH.y - h + 4 + (1 - u) * 30
  g.save()
  g.globalAlpha = Math.min(1, u * 1.4)
  // the body
  g.fillStyle = old ? '#2A2E2A' : '#16171C'
  g.beginPath()
  g.roundRect(x, y, w, h, old ? 7 : 12)
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,0.18)'
  g.lineWidth = 1
  g.stroke()
  // the screen
  const bx = old ? 6 : 4
  const by = old ? 10 : 5
  const sw = w - bx * 2
  const sh = h - by * 2 - (old ? 10 : 0)
  g.beginPath()
  g.roundRect(x + bx, y + by, sw, sh, old ? 2 : 9)
  g.fillStyle = old ? '#CFEFCC' : '#F6EEDC'
  g.fill()
  g.clip()
  const ink = old ? '#1E3A24' : '#3A2A1C'
  // the header: the chapter (a reading app's title bar)
  g.fillStyle = old ? 'rgba(30,58,36,0.12)' : 'rgba(58,42,28,0.08)'
  g.fillRect(x + bx, y + by, sw, 18)
  g.fillStyle = old ? '#1E3A24' : '#A3221B'
  g.font = `600 ${old ? 10 : 11}px ${FONT}`
  g.textBaseline = 'middle'
  g.textAlign = 'center'
  g.fillText(title, x + w / 2, y + by + 9.5, sw - 8)
  // the text: serif, 12 px (11 on the old phone), scrolling up as the chapter is read
  const fs = old ? 11 : 12
  const lh = old ? 15 : 16.5
  g.font = `${fs}px ${SERIF}`
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = ink
  const lines = wrap(g, text, sw - 12)
  const top = y + by + 20
  const bottom = y + by + sh - 9
  g.save()
  g.beginPath()
  g.rect(x + bx, top, sw, bottom - top)
  g.clip()
  const maxScroll = Math.max(0, lines.length * lh - (bottom - top) + 4)
  const off = scroll * maxScroll
  lines.forEach((l, i) => {
    const ly = top + 13 + i * lh - off
    if (ly > top - lh && ly < bottom + lh) g.fillText(l, x + bx + 6, ly)
  })
  // the lines scroll under soft edges (a reading app's fade), never sliced
  const paper = old ? '207,239,204' : '246,238,220'
  for (const [y0, y1] of [
    [top, top + 9],
    [bottom, bottom - 14],
  ]) {
    const fg = g.createLinearGradient(0, y0, 0, y1)
    fg.addColorStop(0, `rgba(${paper},1)`)
    fg.addColorStop(1, `rgba(${paper},0)`)
    g.fillStyle = fg
    g.fillRect(x + bx, Math.min(y0, y1), sw, Math.abs(y1 - y0))
  }
  g.restore()
  // the progress bar
  g.fillStyle = old ? 'rgba(30,58,36,0.18)' : 'rgba(58,42,28,0.14)'
  g.fillRect(x + bx + 6, bottom + 3, sw - 12, 3)
  g.fillStyle = old ? '#2E6A3C' : '#A3221B'
  g.fillRect(x + bx + 6, bottom + 3, (sw - 12) * Math.max(0, Math.min(1, prog)), 3)
  g.restore()
  if (old) {
    // the old phone's keypad hint: a row of three soft keys
    g.save()
    g.globalAlpha = Math.min(1, u * 1.4)
    g.fillStyle = '#4A504A'
    for (let i = 0; i < 3; i++) {
      g.beginPath()
      g.roundRect(x + 10 + i * 23, y + h - 9, 18, 4, 2)
      g.fill()
    }
    g.restore()
  }
}

/** the paperback (device 2), open in the mouth under the torch: two pages, the text legible */
export function drawBook(g: G, title: string, text: string, scroll: number, prog: number, u: number) {
  const w = 140
  const h = 96
  const x = MOUTH.cx - w / 2
  const y = MOUTH.y - h + 6 + (1 - u) * 24
  g.save()
  g.globalAlpha = Math.min(1, u * 1.4)
  // the pages, curving up from the spine
  for (const s of [-1, 1]) {
    g.beginPath()
    const sx = x + w / 2
    g.moveTo(sx, y + 6)
    g.quadraticCurveTo(sx + s * w * 0.25, y - 4, sx + s * w * 0.5, y + 2)
    g.lineTo(sx + s * w * 0.5, y + h - 4)
    g.quadraticCurveTo(sx + s * w * 0.25, y + h - 10, sx, y + h)
    g.closePath()
    const pg = g.createLinearGradient(sx, 0, sx + s * w * 0.5, 0)
    pg.addColorStop(0, '#D8C8A0')
    pg.addColorStop(0.2, '#F4E8C8')
    pg.addColorStop(1, '#FBF2DA')
    g.fillStyle = pg
    g.fill()
  }
  g.fillStyle = '#A3221B'
  g.font = `600 10px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(title, x + w * 0.25, y + 12, w * 0.45)
  g.font = `11px ${SERIF}`
  g.textAlign = 'left'
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#3A2A1C'
  const colW = w / 2 - 14
  const lines = wrap(g, text, colW)
  const per = 5
  const start = Math.floor(scroll * Math.max(0, lines.length - per * 2))
  for (let c = 0; c < 2; c++)
    for (let i = 0; i < per; i++) {
      const l = lines[start + c * per + i]
      if (l) g.fillText(l, x + 6 + c * (w / 2 + 2), y + (c ? 18 : 28) + i * 14.5 - (c ? 0 : 0), colW)
    }
  // a pencil tick of progress in the margin
  g.fillStyle = 'rgba(163,34,27,0.7)'
  g.fillRect(x + w - 6, y + 8, 2, (h - 18) * Math.max(0, Math.min(1, prog)))
  g.restore()
}

/** the wisps: three thin curves rising from the quilt's edge when hot (t in s) */
export function drawWisps(g: G, t: number, a: number) {
  g.save()
  g.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    const x = 120 + i * 32
    const ph = t * 1.6 + i * 2.1
    const rise = (t * 22 + i * 17) % 46
    g.beginPath()
    const y0 = 590 - rise
    g.moveTo(x, y0)
    g.bezierCurveTo(x + Math.sin(ph) * 8, y0 - 14, x - Math.sin(ph + 1) * 8, y0 - 28, x + Math.sin(ph + 2) * 6, y0 - 42)
    g.strokeStyle = `rgba(255,176,112,${a * (1 - rise / 46) * 0.85})`
    g.lineWidth = 1.6
    g.stroke()
  }
  g.restore()
}

// ---------------------------------------------------------------- the clock
const SEG: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
}
/** one seven-segment digit, 22 px tall, top-left at (x, y) */
function digit(g: G, x: number, y: number, d: string, on: string, off: string) {
  const W = 12
  const H = 22
  const t = 2.6
  const segs: Record<string, [number, number, number, number]> = {
    a: [x + 1.5, y, x + W - 1.5, y],
    b: [x + W, y + 1.5, x + W, y + H / 2 - 1.5],
    c: [x + W, y + H / 2 + 1.5, x + W, y + H - 1.5],
    d: [x + 1.5, y + H, x + W - 1.5, y + H],
    e: [x, y + H / 2 + 1.5, x, y + H - 1.5],
    f: [x, y + 1.5, x, y + H / 2 - 1.5],
    g: [x + 1.5, y + H / 2, x + W - 1.5, y + H / 2],
  }
  g.lineCap = 'round'
  g.lineWidth = t
  for (const k of 'abcdefg') {
    const [ax, ay, bx, by] = segs[k]
    g.beginPath()
    g.moveTo(ax, ay)
    g.lineTo(bx, by)
    g.strokeStyle = SEG[d]?.includes(k) ? on : off
    g.stroke()
  }
}
/** the clock's face: HH:MM in red segments with a soft halo (baked per time, at scale S) */
export function bakeClock(S: number, hhmm: string, bright = 1): Spr {
  const w = 96
  const h = 50
  const { c, g } = mk(w * S, h * S)
  g.scale(S, S)
  const draw = (on: string, off: string) => {
    const x0 = 13
    const y0 = 14
    const xs = [x0, x0 + 17, x0 + 40, x0 + 57]
    const ds = hhmm.replace(':', '')
    for (let i = 0; i < 4; i++) digit(g, xs[i], y0, ds[i], on, off)
    g.fillStyle = on
    g.beginPath()
    g.arc(x0 + 35, y0 + 7, 1.6, 0, Math.PI * 2)
    g.arc(x0 + 35, y0 + 15, 1.6, 0, Math.PI * 2)
    g.fill()
  }
  g.save()
  g.shadowColor = `rgba(255,90,74,${0.9 * bright})`
  g.shadowBlur = 9 * S
  draw('#FF5A4A', 'rgba(255,90,74,0.07)')
  g.restore()
  draw('#FF6A58', 'rgba(255,90,74,0.06)')
  return { c, s: S, x: CLOCK.x - w / 2 + 3, y: CLOCK.y - h / 2 }
}

/** the strip under the door, its spill on the floor and the hairline down the latch side (a = 0..1) */
export function drawStrip(g: G, a: number) {
  if (a <= 0.01) return
  const { x0, x1, y1, y0 } = DOOR
  g.save()
  g.globalCompositeOperation = 'lighter'
  // the spill on the floor in front of the door: a wide soft pool, flattened (the floor recedes)
  g.translate((x0 + x1) / 2, y1 + 3)
  g.scale(1, 0.42)
  const sg = g.createRadialGradient(0, 0, 4, 0, 0, 110)
  sg.addColorStop(0, `rgba(255,201,120,${0.8 * a})`)
  sg.addColorStop(0.4, `rgba(255,201,120,${0.3 * a})`)
  sg.addColorStop(1, 'rgba(255,201,120,0)')
  g.fillStyle = sg
  g.fillRect(-120, 0, 240, 120)
  g.restore()
  g.save()
  // the strip itself, 4 px tall, and a hairline down the latch side
  g.fillStyle = `rgba(255,201,120,${a})`
  g.fillRect(x0, y1, x1 - x0, 4)
  g.fillRect(x0, y0 + 4, 1.6, y1 - y0 - 4)
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = `rgba(255,201,120,${0.35 * a})`
  g.fillRect(x0 - 2, y1 - 2, x1 - x0 + 4, 8)
  g.fillRect(x0 - 1, y0 + 4, 4, y1 - y0 - 4)
  g.restore()
}

/** the open doorway: a flat warm rectangle (nobody in it), at openness u */
export function drawDoorway(g: G, u: number) {
  if (u <= 0) return
  const { x0, x1, y0, y1 } = DOOR
  g.fillStyle = '#FFD79A'
  g.fillRect(x0, y0, x1 - x0, y1 - y0 + DOOR.gap)
  // a little falloff toward the top of the corridor
  const cg = g.createLinearGradient(0, y0, 0, y1)
  cg.addColorStop(0, 'rgba(200,150,90,0.25)')
  cg.addColorStop(1, 'rgba(255,240,210,0)')
  g.fillStyle = cg
  g.fillRect(x0, y0, x1 - x0, y1 - y0)
}

/** the cat's eyes: two green dots */
export function drawCatEyes(g: G, a: number) {
  if (a <= 0) return
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (const dx of [-17, -7]) {
    const eg = g.createRadialGradient(CAT.x + dx, CAT.y - 14, 0, CAT.x + dx, CAT.y - 14, 5)
    eg.addColorStop(0, `rgba(170,255,140,${a})`)
    eg.addColorStop(1, 'rgba(120,255,100,0)')
    g.fillStyle = eg
    g.fillRect(CAT.x + dx - 5, CAT.y - 19, 10, 10)
  }
  g.restore()
}

/** a hex colour between a and b */
export function mix(a: string, b: string, u: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * u)).join(',')})`
}
