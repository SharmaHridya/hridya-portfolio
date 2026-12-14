import { CORE_INDEX, FLOW_INDEX, HOME, NAME_INDEX, WORLD_COUNT, WORLD_START, isWorld, timeline, type Sequence } from './timeline'

/**
 * Canvas particle engine for the cosmos hero.
 *
 * Every particle has a home in each shape (galaxy, earth, pyramid, …, the name, the neural pathways).
 * Scroll picks which two shapes blend; each particle springs towards its blended target, with a stagger
 * and a burst of turbulence mid-morph so shapes visibly break apart and re-form.
 *
 * Shape coordinates are normalised: (0, 0) is the centre and 1 unit = `scale` CSS pixels.
 */

type RGB = [number, number, number]

const TAU = Math.PI * 2
// Warm graphite palette: every shape is drawn in ivory, with small shifts in warmth between eras, and the
// single brass accent marks what matters (hotspots, queries, orders in flight). No hues, no neon.
const IVORY: RGB = [236, 229, 216]
const COLORS: RGB[] = [
  IVORY, // genesis: the name as a star chart
  [214, 206, 192], // galaxy
  [206, 198, 184], // earth
  [214, 196, 166], // pyramid
  [226, 216, 196], // printing press
  [208, 201, 188], // transistor
  [220, 211, 194], // neural network
  IVORY, // name
  [240, 233, 218], // the work: core star
  [226, 216, 196], // world: CartVerse
  [216, 208, 194], // world: Inkwell
  [222, 208, 186], // world: Urban Heat
  [226, 216, 196], // world: HSN Matcher
  [214, 206, 192], // world: P2P Storage
  [224, 215, 198], // pathways
]
/** Highlight colour per shape, for particles with brightness ≥ 1.5 (hotspots, pulses, queries, chunks). */
const BRASS: RGB = [196, 170, 131]
const ACCENTS: RGB[] = COLORS.map(() => BRASS)
ACCENTS[CORE_INDEX] = [240, 233, 218]
ACCENTS[WORLD_START + 2] = [206, 160, 118] // heat: the one warmer note
const ACCENT_MIN = 1.5
const HOT: RGB = [240, 233, 218]
const SYNAPSE: RGB = BRASS
/** Vertical offset of the genesis name (shape units): a little above centre, leaving room for the title below. */
const GENESIS_Y = -0.1

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t))

/** Draws `text` on a scratch canvas and returns `count` points sampled from its filled pixels, normalised to width 2. */
function sampleText(text: string, font: string, count: number, rand: () => number, width = 2): Float32Array {
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.font = font
  const m = ctx.measureText(text)
  const pad = 20
  c.width = Math.ceil(m.width) + pad * 2
  c.height = Math.ceil((m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) * 1.1) + pad * 2
  ctx.font = font
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, pad, pad + m.actualBoundingBoxAscent)
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  const pts: number[] = []
  const step = 2
  for (let y = 0; y < c.height; y += step) {
    for (let x = 0; x < c.width; x += step) if (data[(y * c.width + x) * 4 + 3] > 150) pts.push(x, y)
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < pts.length; i += 2) {
    minX = Math.min(minX, pts[i]); maxX = Math.max(maxX, pts[i])
    minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1])
  }
  const k = width / (maxX - minX || 1)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const total = pts.length / 2
  const out = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const j = Math.floor(rand() * total)
    out[i * 2] = (pts[j * 2] - cx) * k + (rand() - 0.5) * k * step
    out[i * 2 + 1] = (pts[j * 2 + 1] - cy) * k + (rand() - 0.5) * k * step
  }
  return out
}

/** Pairs each of the first n points with its nearest neighbour within maxD: the synapses of the name. */
function nearestEdges(pts: Float32Array, n: number, maxD: number): Uint16Array {
  const cell = maxD
  const grid = new Map<string, number[]>()
  const key = (x: number, y: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`
  for (let i = 0; i < n; i++) {
    const k = key(pts[i * 2], pts[i * 2 + 1])
    const list = grid.get(k)
    if (list) list.push(i)
    else grid.set(k, [i])
  }
  const edges: number[] = []
  for (let i = 0; i < n; i++) {
    const x = pts[i * 2], y = pts[i * 2 + 1]
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell)
    let best = -1, bestD = maxD * maxD
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const list = grid.get(`${gx + dx},${gy + dy}`)
        if (!list) continue
        for (const j of list) {
          if (j === i) continue
          const d = (pts[j * 2] - x) ** 2 + (pts[j * 2 + 1] - y) ** 2
          // Skip near-duplicates so links have visible length.
          if (d < bestD && d > maxD * maxD * 0.08) {
            bestD = d
            best = j
          }
        }
      }
    }
    if (best >= 0) edges.push(i, best)
  }
  return new Uint16Array(edges)
}

/** Seeded PRNG so every visit draws the same cosmos. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Neural-network layout for the 2012 shape.
const NET_LAYERS = [4, 7, 7, 3]
const NET_X = [-0.95, -0.32, 0.32, 0.95]
const NET_NODES: [number, number][] = []
const NET_EDGES: [number, number][] = []
{
  const starts: number[] = []
  NET_LAYERS.forEach((n, l) => {
    starts.push(NET_NODES.length)
    for (let j = 0; j < n; j++) NET_NODES.push([NET_X[l], (j - (n - 1) / 2) * 0.2])
  })
  for (let l = 0; l < NET_LAYERS.length - 1; l++)
    for (let a = 0; a < NET_LAYERS[l]; a++)
      for (let b = 0; b < NET_LAYERS[l + 1]; b++) NET_EDGES.push([starts[l] + a, starts[l + 1] + b])
}

// World geometry. HSN Matcher: six clusters of codes, laid out on a radar disc (x, z).
const HSN_CENTERS: [number, number][] = [
  [-0.7, 0.26],
  [0.64, -0.32],
  [0.2, 0.76],
  [-0.5, -0.46],
  [0.76, 0.28],
  [-0.06, -0.82],
]
/** Where the query pings from, in turn; each sits between clusters so its nearest three change. */
const HSN_QUERIES: [number, number][] = [
  [-0.2, 0.1],
  [0.35, 0.3],
  [0.15, -0.4],
  [-0.45, -0.05],
]
// CartVerse: the basket is a trapezoid prism (open top), drawn as wire mesh.
const CART_TOP = { x0: -0.8, x1: 0.8, z: 0.46, y: -0.22 }
const CART_BOT = { x0: -0.6, x1: 0.62, z: 0.36, y: 0.38 }
const CART_WHEELS: [number, number][] = [
  [-0.5, -0.34],
  [-0.5, 0.34],
  [0.52, -0.34],
  [0.52, 0.34],
]
/** Product boxes that drop into the basket: landing spot (x, z) and resting height. */
const CART_BOXES: [number, number, number][] = [
  [-0.32, -0.12, 0.26],
  [0.22, 0.1, 0.26],
  [-0.02, -0.05, 0.06],
  [0.38, -0.14, 0.1],
]
// P2P Storage: eight peers on a sphere, each linked to its three nearest.
const P2P_NODES: [number, number, number][] = [
  [0, -0.85, 0],
  [0, 0.85, 0],
  [0.8, -0.2, 0.25],
  [-0.8, -0.2, -0.25],
  [0.3, 0.25, 0.78],
  [-0.3, 0.25, -0.78],
  [0.55, 0.35, -0.6],
  [-0.55, -0.3, 0.6],
]
const P2P_EDGES: [number, number][] = []
{
  const seen = new Set<string>()
  P2P_NODES.forEach((a, i) => {
    P2P_NODES.map((b, j) => ({ j, d: (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 }))
      .filter((e) => e.j !== i)
      .sort((x, y) => x.d - y.d)
      .slice(0, 3)
      .forEach(({ j }) => {
        const key = i < j ? `${i}-${j}` : `${j}-${i}`
        if (!seen.has(key)) {
          seen.add(key)
          P2P_EDGES.push([i, j])
        }
      })
  })
}
// Urban Heat: hotspots on the globe (unit vectors).
const HEAT_SPOTS: [number, number, number][] = [
  [0.45, -0.3, 0.84],
  [-0.6, 0.2, 0.77],
  [0.1, 0.55, 0.83],
  [0.8, 0.25, -0.55],
]
/** Share of particles that draw a world; the rest form its halo. */
const WORLD_SHARE = 0.8

export type NodePoint = { x: number; y: number }
export type WorldLayout = { x: number; y: number; r: number }

export class Cosmos {
  /** Scroll progress through the hero, 0–1. Set from outside every scroll. */
  progress = 0
  /** Index of the section pathway being hovered, or -1. */
  highlight = -1
  /** Called with section-node positions (CSS px, relative to the canvas) whenever the layout changes. */
  onLayout?: (nodes: NodePoint[]) => void
  /** Called with the pathway route (the section nodes plus one waypoint, in route order) whenever the layout changes. */
  onPath?: (route: NodePoint[]) => void
  /** The moon's disc (CSS px, relative to the canvas) while it is up, so background stars don't shine through it. */
  moon: { x: number; y: number; r: number } | null = null
  /** Called with the genesis name's vertical bounds (CSS px, relative to the canvas) whenever the layout changes. */
  onName?: (box: { top: number; bottom: number }) => void
  /** Called once the shapes are sampled and drawing has started. */
  onReady?: () => void
  /** Called with where a world sits (CSS px, relative to the canvas) whenever the layout changes. */
  onWorld?: (w: WorldLayout) => void
  /** Rotation the visitor has dragged into the current world (radians). */
  dragYaw = 0
  dragPitch = 0
  /** 0–1 while the visitor presses and holds a world: it contracts and brightens before the warp. */
  worldHold = 0

  private ctx: CanvasRenderingContext2D
  private n: number
  private subN: number
  private rnd: Float32Array
  private name: Float32Array = new Float32Array(0)
  private press: Float32Array = new Float32Array(0)
  private burst: Float32Array
  private edgesAll: Uint16Array = new Uint16Array(0)
  /** Genesis star chart: evenly spaced stars along the letters, their magnitudes and the lines between them. */
  private chart: Float32Array = new Float32Array(0)
  private chartN = 1
  private chartMag: Float32Array = new Float32Array(0)
  private chartSize: Float32Array = new Float32Array(0)
  private edgesChart: Uint16Array = new Uint16Array(0)
  private px: Float32Array
  private py: Float32Array
  private vx: Float32Array
  private vy: Float32Array
  private w = 0
  private h = 0
  private dpr = 1
  private scale = 1
  private cx = 0
  private cy = 0
  private nameScale = 1
  private nodes: NodePoint[] = []
  /** Pathways: the route through the section nodes (shape units), with a waypoint before the last stop. */
  private route: NodePoint[] = []
  private routeLen: number[] = []
  private pointer = { x: -1e4, y: -1e4 }
  private ignitedAt = -1
  private seeded = false
  private destroyed = false
  private raf = 0
  private visible = true
  private ready = false
  private glow: HTMLCanvasElement
  private ro: ResizeObserver
  private io: IntersectionObserver
  private out = { x: 0, y: 0, b: 0 }
  private bright = new Float32Array(0)
  private outB = { x: 0, y: 0, b: 0 }
  private nameTop = 0
  private nameBottom = 0
  private genesisScale = 1
  /** Background stars: x, y (0–1), depth, twinkle phase. */
  private stars: Float32Array
  private yaw = 0
  private pitch = 0
  private wcx = 0
  private wcy = 0
  private wr = 0.6
  private coreRx = 0.95
  /** Where the solar system of the work sits: right of centre on wide screens, high on tall ones, leaving room for the index. */
  private ccx = 0
  private ccy = 0
  private sigilN: number

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: {
      reduced: boolean
      count: number
      sections: number
      /** Which shapes the scroll runs through. */
      seq?: Sequence
      /** Seconds the bang expands, and the moment (from ignition) it has fully settled into the first shape. */
      boom?: number
      settled?: number
      /** Skip the bang: particles gather straight into the first shape from a loose cloud (used by the pathways map). */
      instant?: boolean
      /** Draw one world on its own, centred, with no sky (the small models beside each project). */
      solo?: number
    },
  ) {
    this.ctx = canvas.getContext('2d')!
    this.n = opts.count
    this.subN = Math.floor(this.n * 0.5)
    this.sigilN = Math.floor(this.n * WORLD_SHARE)
    const rand = mulberry32(2026)
    this.rnd = new Float32Array(this.n * 6).map(() => rand())
    this.burst = new Float32Array(this.n * 2)
    for (let i = 0; i < this.n; i++) {
      const a = rand() * TAU
      const r = 0.15 + Math.pow(rand(), 0.55) * 1.25
      this.burst[i * 2] = Math.cos(a) * r * 1.5
      this.burst[i * 2 + 1] = Math.sin(a) * r
    }
    this.px = new Float32Array(this.n)
    this.py = new Float32Array(this.n)
    this.vx = new Float32Array(this.n)
    this.vy = new Float32Array(this.n)
    // Sparse: deep space should read as depth, not noise.
    const starCount = opts.solo !== undefined ? 0 : opts.count > 1200 ? 60 : 34
    this.stars = new Float32Array(starCount * 4)
    for (let i = 0; i < starCount; i++) {
      this.stars[i * 4] = rand()
      this.stars[i * 4 + 1] = rand()
      this.stars[i * 4 + 2] = Math.pow(rand(), 2.2)
      this.stars[i * 4 + 3] = rand() * TAU
    }

    this.glow = document.createElement('canvas')
    this.glow.width = this.glow.height = 64
    const g = this.glow.getContext('2d')!
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(240,233,218,1)')
    grad.addColorStop(0.25, 'rgba(240,233,218,0.3)')
    grad.addColorStop(1, 'rgba(240,233,218,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)

    this.ro = new ResizeObserver(() => this.resize())
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      if (this.visible && !this.raf) this.raf = requestAnimationFrame(this.frame)
    })
    if (opts.reduced || opts.instant || opts.solo !== undefined) this.ignitedAt = -1e9
  }

  /** Waits for the display font, samples the text shapes, then starts drawing. */
  async start() {
    try {
      await Promise.all([
        document.fonts.load('500 200px "Geist Variable"'),
        document.fonts.load('300 200px "Geist Variable"'),
        document.fonts.load('italic 600 200px "EB Garamond Variable"'),
      ])
    } catch {
      /* fall back to whatever font is available */
    }
    // destroy() may have run while the fonts loaded (React StrictMode mounts twice in dev).
    if (this.destroyed) return
    const rand = mulberry32(7)
    this.name = sampleText('HRIDYA', '500 220px "Geist Variable", sans-serif', this.n, rand)
    this.press = sampleText('Aa', 'italic 600 300px "EB Garamond Variable", serif', this.n, rand, 1.25)
    this.buildChart(sampleText('HRIDYA', '300 220px "Geist Variable", sans-serif', 6000, rand), rand)
    for (let i = 0; i < this.chartN; i++) {
      const y = this.chart[i * 2 + 1]
      if (y < this.nameTop) this.nameTop = y
      if (y > this.nameBottom) this.nameBottom = y
    }
    this.edgesAll = nearestEdges(this.name, this.n, 0.05)
    this.ready = true
    this.resize()
    this.ro.observe(this.canvas)
    this.io.observe(this.canvas)
    this.raf = requestAnimationFrame(this.frame)
    this.onReady?.()
  }

  /**
   * Picks evenly spaced stars from points sampled along thin letterforms (so they trace the strokes like a
   * constellation), gives each a magnitude, and links each star to its two nearest neighbours.
   */
  private buildChart(pts: Float32Array, rand: () => number) {
    // Dense enough that every stroke of every letter reads at a glance.
    const want = this.n > 1200 ? 340 : 210
    const total = pts.length / 2
    let chosen: number[] = []
    let dmin = 0.06
    for (let tries = 0; tries < 14; tries++) {
      chosen = []
      const cell = dmin
      const grid = new Map<string, number[]>()
      for (let i = 0; i < total && chosen.length < want * 1.15; i++) {
        const x = pts[i * 2], y = pts[i * 2 + 1]
        const gx = Math.floor(x / cell), gy = Math.floor(y / cell)
        let ok = true
        for (let dx = -1; dx <= 1 && ok; dx++)
          for (let dy = -1; dy <= 1 && ok; dy++)
            for (const j of grid.get(`${gx + dx},${gy + dy}`) ?? []) {
              if ((pts[j * 2] - x) ** 2 + (pts[j * 2 + 1] - y) ** 2 < dmin * dmin) {
                ok = false
                break
              }
            }
        if (!ok) continue
        chosen.push(i)
        const k = `${gx},${gy}`
        const list = grid.get(k)
        if (list) list.push(i)
        else grid.set(k, [i])
      }
      if (chosen.length >= want * 0.9) break
      dmin *= 0.9
    }
    const m = chosen.length
    this.chartN = Math.max(1, m)
    this.chart = new Float32Array(m * 2)
    this.chartMag = new Float32Array(m)
    this.chartSize = new Float32Array(m)
    chosen.forEach((src, i) => {
      this.chart[i * 2] = pts[src * 2]
      this.chart[i * 2 + 1] = pts[src * 2 + 1]
      // Most stars are faint and small; a few are the chart's named stars.
      const r = rand()
      if (r < 0.1) {
        this.chartMag[i] = 1
        this.chartSize[i] = 3.3
      } else if (r < 0.42) {
        this.chartMag[i] = 0.8 + rand() * 0.1
        this.chartSize[i] = 2.3 + rand() * 0.4
      } else {
        this.chartMag[i] = 0.55 + rand() * 0.2
        this.chartSize[i] = 1.6 + rand() * 0.5
      }
    })
    // Two nearest neighbours each, within reach, without duplicates.
    const reach = dmin * 2.3
    const seen = new Set<number>()
    const edges: number[] = []
    for (let i = 0; i < m; i++) {
      const x = this.chart[i * 2], y = this.chart[i * 2 + 1]
      const near: { j: number; d: number }[] = []
      for (let j = 0; j < m; j++) {
        if (j === i) continue
        const d = (this.chart[j * 2] - x) ** 2 + (this.chart[j * 2 + 1] - y) ** 2
        if (d < reach * reach) near.push({ j, d })
      }
      near.sort((p, q) => p.d - q.d)
      for (const { j } of near.slice(0, 2)) {
        const key = i < j ? i * 4096 + j : j * 4096 + i
        if (seen.has(key)) continue
        seen.add(key)
        edges.push(i, j)
      }
    }
    this.edgesChart = new Uint16Array(edges)
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.io.disconnect()
  }

  /** Ends the intro now: the particles glide (not jump) into the first shape. */
  finishIntro() {
    const done = (this.opts.settled ?? 3.4) * 1000
    if (this.ignitedAt === -1e9) return
    const now = performance.now()
    if (this.ignitedAt < 0 || now - this.ignitedAt < done) this.ignitedAt = now - done
  }

  /** The big bang. Safe to call repeatedly. */
  ignite() {
    if (this.ignitedAt < 0 && this.ignitedAt !== -1e9) this.ignitedAt = performance.now()
  }

  setPointer(x: number, y: number) {
    this.pointer.x = x
    this.pointer.y = y
  }

  private resize() {
    if (!this.ready) return
    const rect = this.canvas.getBoundingClientRect()
    this.w = rect.width
    this.h = rect.height
    // 1.5× is sharp enough for soft glowing particles and draws ~45% fewer pixels per frame than 2× on Retina screens.
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    this.canvas.width = Math.round(this.w * this.dpr)
    this.canvas.height = Math.round(this.h * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.ctx.clearRect(0, 0, this.w, this.h)

    this.scale = Math.min(this.w * 0.43, this.h * 0.62)
    this.cx = this.w / 2
    this.cy = this.h / 2
    const hw = this.w / 2 / this.scale
    const hh = this.h / 2 / this.scale
    const wide = this.w / this.h > 1.1
    this.nameScale = Math.min(1, hw * 0.92)
    this.genesisScale = wide ? Math.min(0.9, hw * 0.86) : hw * 0.84
    this.onName?.({
      top: this.cy + (this.nameTop * this.genesisScale + GENESIS_Y) * this.scale,
      bottom: this.cy + (this.nameBottom * this.genesisScale + GENESIS_Y) * this.scale,
    })

    // Worlds: left of centre on wide screens (the project panel sits on the right), upper half on tall ones.
    if (this.opts.solo !== undefined) {
      // A model on its own: centred, with room for its dust ring.
      this.scale = Math.min(this.w, this.h) / 2
      this.wcx = 0
      this.wcy = 0
      this.wr = 0.56
    } else if (wide) {
      this.wcx = -hw * 0.4
      this.wcy = 0.02
      this.wr = Math.min(0.6, hh * 0.6, hw * 0.4)
    } else {
      // Smaller and higher than before, so the project's screenshot and text fit beneath it.
      this.wcx = 0
      this.wcy = -hh * 0.55
      this.wr = Math.min(hw * 0.5, hh * 0.2)
    }
    if (wide) {
      this.ccx = hw * 0.4
      this.ccy = 0.04
      this.coreRx = Math.min(0.72, hw * 0.42)
    } else {
      this.ccx = 0
      this.ccy = -hh * 0.5
      this.coreRx = Math.min(hw * 0.78, hh * 0.36)
    }
    // Instant and solo engines start as a loose cloud around the centre, so their first frames gather the shape.
    if (!this.seeded && (this.opts.instant || this.opts.solo !== undefined)) {
      this.seeded = true
      for (let i = 0; i < this.n; i++) {
        this.px[i] = this.cx + this.burst[i * 2] * this.scale * 0.6
        this.py[i] = this.cy + this.burst[i * 2 + 1] * this.scale * 0.6
      }
    }
    this.onWorld?.({ x: this.cx + this.wcx * this.scale, y: this.cy + this.wcy * this.scale, r: this.wr * this.scale })

    // Pathways: a constellation map. The section nodes zigzag across the screen like stars on a chart, joined by one
    // route (with a waypoint before the last stop); positions are fractions of the screen, as in the design.
    const count = this.opts.sections
    const WIDE: [number, number][] = [[0.13, 0.61], [0.24, 0.43], [0.4, 0.68], [0.57, 0.35], [0.8, 0.54], [0.87, 0.8]]
    const TALL: [number, number][] = [[0.2, 0.36], [0.7, 0.45], [0.24, 0.57], [0.72, 0.66], [0.52, 0.75], [0.26, 0.84]]
    const frac = (wide ? WIDE : TALL).slice(0, Math.max(2, count + 1))
    const toShape = ([fx, fy]: [number, number]) => ({ x: (fx - 0.5) * (this.w / this.scale), y: (fy - 0.5) * (this.h / this.scale) })
    this.route = frac.map(toShape)
    // Every point but the waypoint (second to last) is a section node.
    this.nodes = this.route.filter((_, k) => k !== this.route.length - 2)
    this.routeLen = [0]
    for (let k = 1; k < this.route.length; k++) {
      const A = this.route[k - 1], B = this.route[k]
      this.routeLen.push(this.routeLen[k - 1] + Math.hypot(B.x - A.x, B.y - A.y))
    }
    this.onPath?.(this.route.map((p) => ({ x: this.cx + p.x * this.scale, y: this.cy + p.y * this.scale })))
    this.onLayout?.(this.nodes.map((nd) => ({ x: this.cx + nd.x * this.scale, y: this.cy + nd.y * this.scale })))
  }

  /** Writes particle i's home in shape `shape` at time t (seconds) into `o`. */
  private target(shape: number, i: number, t: number, o: { x: number; y: number; b: number }) {
    const r = this.rnd
    const r0 = r[i * 6], r1 = r[i * 6 + 1], r2 = r[i * 6 + 2], r3 = r[i * 6 + 3]
    if (shape === 0) {
      // Genesis: the bang settles into the name as a star chart. Every particle lands on one of the chart's
      // stars; only the first particle of each star stays lit, so a star is one crisp point, not a pile-up.
      const j = i % this.chartN
      const x = this.chart[j * 2] * this.genesisScale
      o.x = x
      o.y = this.chart[j * 2 + 1] * this.genesisScale + GENESIS_Y
      if (i >= this.chartN) {
        o.b = 0
        return
      }
      // A slow, faint glint travels across the letters.
      const sweep = ((t * 0.12) % 1.6) * 2.6 - 1.5
      o.b = this.chartMag[j] + 0.1 * Math.exp(-((x - sweep) ** 2) / 0.04)
      return
    }
    if (shape === CORE_INDEX) {
      this.core(i, t, o)
      o.x += this.ccx
      o.y += this.ccy
      return
    }
    if (isWorld(shape)) {
      this.world(shape - WORLD_START, i, t, o)
      return
    }
    switch (shape - 1) {
      case 0: {
        // Galaxy: a bulge plus two logarithmic arms, tilted towards the viewer and turning slowly.
        let gx: number, gy: number, gz: number, b: number
        if (r3 < 0.16) {
          const rad = Math.pow(r0, 1.6) * 0.22
          const th = r1 * TAU
          const ph = Math.acos(2 * r2 - 1)
          gx = rad * Math.sin(ph) * Math.cos(th)
          gz = rad * Math.sin(ph) * Math.sin(th)
          gy = rad * Math.cos(ph) * 0.6
          b = 1
        } else {
          const rad = 0.12 + Math.pow(r0, 0.8) * 1.05
          const a = (i & 1 ? Math.PI : 0) + rad * 3.6 + (r1 - 0.5) * (0.6 - rad * 0.2) + t * 0.07
          const spread = (r2 - 0.5) * 0.09 * (1.3 - rad)
          gx = Math.cos(a) * rad + spread
          gz = Math.sin(a) * rad + spread
          gy = (r2 - 0.5) * 0.05
          b = 0.4 + 0.6 * (1 - rad / 1.2)
        }
        const c = Math.cos(1.12), s = Math.sin(1.12)
        const y2 = gy * c - gz * s
        const z2 = gy * s + gz * c
        const f = 3 / (3 + z2)
        o.x = gx * f * 1.08
        o.y = y2 * f * 1.08
        o.b = b
        return
      }
      case 1: {
        // Earth: a wireframe globe (latitude and longitude lines) with an orbiting moon ring.
        let x: number, y: number, z: number
        if (r3 < 0.82) {
          let lat = 2 * r0 - 1
          let th = r1 * TAU
          if (r2 < 0.5) lat = Math.round(lat * 7) / 7
          else th = Math.round(th / (TAU / 16)) * (TAU / 16)
          th += t * 0.35
          const rr = Math.sqrt(1 - lat * lat)
          x = rr * Math.cos(th) * 0.56
          y = lat * 0.56
          z = rr * Math.sin(th) * 0.56
        } else {
          const a = r0 * TAU + t * 0.6
          x = Math.cos(a) * 0.98
          z = Math.sin(a) * 0.98
          y = (r1 - 0.5) * 0.015
          const c = Math.cos(0.35), s = Math.sin(0.35)
          const y2 = y * c - z * s
          z = y * s + z * c
          y = y2
        }
        const c = Math.cos(0.41), s = Math.sin(0.41)
        const x2 = x * c - y * s
        const y2 = x * s + y * c
        const f = 2.6 / (2.6 + z)
        o.x = x2 * f
        o.y = y2 * f
        o.b = 0.25 + 0.75 * ((1 - z / 0.98) / 2)
        return
      }
      case 2: {
        // Pyramid: bright edges plus faces cut into stone courses, turning on its axis.
        const h = 0.62, base = 0.4, apexY = -0.58
        const corners = [[-h, -h], [h, -h], [h, h], [-h, h]]
        let x: number, y: number, z: number, b: number
        if (r3 < 0.42) {
          const e = Math.floor(r0 * 8)
          const [ax, az] = corners[e % 4]
          if (e < 4) {
            const [bx, bz] = corners[(e + 1) % 4]
            x = ax + (bx - ax) * r1
            z = az + (bz - az) * r1
            y = base
          } else {
            x = ax * (1 - r1)
            z = az * (1 - r1)
            y = base + (apexY - base) * r1
          }
          b = 1
        } else {
          const f = Math.floor(r0 * 4)
          const [ax, az] = corners[f]
          const [bx, bz] = corners[(f + 1) % 4]
          let u = r1, v = r2
          if (u + v > 1) {
            u = 1 - u
            v = 1 - v
          }
          // Quantise height into courses of stone.
          const courses = 13
          v = Math.round(v * courses) / courses
          x = ax * (1 - u - v) + bx * u
          z = az * (1 - u - v) + bz * u
          y = base + (apexY - base) * v
          b = 0.5
        }
        const ry = t * 0.25 + 0.6
        const cy = Math.cos(ry), sy = Math.sin(ry)
        const x2 = x * cy - z * sy
        const z2 = x * sy + z * cy
        const cx = Math.cos(-0.22), sx = Math.sin(-0.22)
        const y3 = y * cx - z2 * sx
        const z3 = y * sx + z2 * cx
        const f = 3 / (3 + z3)
        o.x = x2 * f
        o.y = y3 * f + 0.05
        o.b = b * (0.55 + 0.45 * ((1 - z3) / 2))
        return
      }
      case 3: {
        // Printing press: a set "Aa" over lines of type.
        if (r3 < 0.78) {
          o.x = this.press[i * 2]
          o.y = this.press[i * 2 + 1] - 0.12 + Math.sin(t * 0.8 + this.press[i * 2] * 2) * 0.01
          o.b = 0.95
        } else {
          const row = Math.floor(r0 * 4)
          o.x = -0.7 + r1 * 1.4
          o.y = 0.4 + row * 0.075 + (r2 - 0.5) * 0.008
          o.b = Math.sin(o.x * 38 + row * 2) > 0.2 ? 0.55 : 0.08
        }
        return
      }
      case 4: {
        // Transistor: a die lying in perspective, with traces and pulses running out to the pins.
        let u: number, v: number, b: number
        if (r3 < 0.3) {
          u = -0.4 + Math.floor(r0 * 12) * (0.8 / 11) + (r2 - 0.5) * 0.008
          v = -0.4 + Math.floor(r1 * 12) * (0.8 / 11)
          b = 0.7
        } else if (r3 < 0.45) {
          const p = r0 * 4, side = Math.floor(p), q = (p - side) * 0.96 - 0.48
          ;[u, v] = side === 0 ? [q, -0.48] : side === 1 ? [0.48, q] : side === 2 ? [q, 0.48] : [-0.48, q]
          b = 1
        } else {
          const k = Math.floor(r0 * 24)
          const side = k % 4
          const o2 = -0.38 + Math.floor(k / 4) * (0.76 / 5)
          const pin = r3 > 0.88
          const along = pin ? 0.8 + r1 * 0.06 : 0.5 + ((r1 + t * 0.35) % 1) * 0.3
          ;[u, v] = side === 0 ? [o2, -along] : side === 1 ? [along, o2] : side === 2 ? [o2, along] : [-along, o2]
          if (pin) u += (r2 - 0.5) * 0.03
          b = pin ? 0.9 : 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(((r1 + t * 0.35) % 1) * Math.PI * 3)), 6)
        }
        const yaw = Math.sin(t * 0.2) * 0.25 + 0.5
        const cyw = Math.cos(yaw), syw = Math.sin(yaw)
        const x = u * cyw - v * syw
        const zz = u * syw + v * cyw
        const tilt = 1.0
        const y = zz * Math.cos(tilt)
        const z = zz * Math.sin(tilt)
        const f = 2.6 / (2.6 + z)
        o.x = x * f * 1.15
        o.y = y * f * 1.15 + 0.05
        o.b = b
        return
      }
      case 5: {
        // Neural network: four layers, with signals flowing along every connection.
        if (r3 < 0.25) {
          const [nx, ny] = NET_NODES[Math.floor(r0 * NET_NODES.length)]
          const a = r1 * TAU, rad = Math.sqrt(r2) * 0.03
          o.x = nx + Math.cos(a) * rad
          o.y = ny + Math.sin(a) * rad
          o.b = 1
        } else {
          const e = Math.floor(r0 * NET_EDGES.length)
          const [A, B] = NET_EDGES[e]
          const u = (r1 + t * 0.16) % 1
          const [ax, ay] = NET_NODES[A], [bx, by] = NET_NODES[B]
          o.x = ax + (bx - ax) * u
          o.y = ay + (by - ay) * u + (r2 - 0.5) * 0.004
          const head = (t * 0.45 + e * 0.37) % 1
          o.b = 0.22 + 0.78 * Math.exp(-((u - head) ** 2) / 0.004)
        }
        return
      }
      case 6: {
        // The name, breathing.
        const x = this.name[i * 2] * this.nameScale
        o.x = x
        o.y = this.name[i * 2 + 1] * this.nameScale - 0.04 + Math.sin(t * 1.1 + x * 3) * 0.006
        o.b = 0.8 + 0.2 * Math.sin(t * 2 + r0 * 6)
        return
      }
      default: {
        // Pathways: light gathers along the route between the section nodes, and a slow pulse walks it from the
        // first destination to the last. Most particles go dark here: the map is drawn with restraint.
        const route = this.route
        const total = this.routeLen[this.routeLen.length - 1] || 1
        if (route.length < 2) {
          o.x = o.y = 0
          o.b = 0
          return
        }
        const at = (d: number) => {
          let k = 1
          while (k < route.length - 1 && this.routeLen[k] < d) k++
          const A = route[k - 1], B = route[k]
          const f = (d - this.routeLen[k - 1]) / (this.routeLen[k] - this.routeLen[k - 1] || 1)
          return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, seg: k - 1 }
        }
        if (r3 < 0.42) {
          const d = r1 * total
          const p = at(d)
          o.x = p.x + (r2 - 0.5) * 0.004
          o.y = p.y + (r0 - 0.5) * 0.004
          const head = ((t * 0.06) % 1.25) * total
          const pulse = Math.exp(-(((d - head) / (total * 0.035)) ** 2))
          // The segments touching a hovered destination light up.
          const nodeK = this.highlight < 0 ? -9 : this.highlight >= route.length - 2 ? route.length - 1 : this.highlight
          const near = p.seg === nodeK || p.seg === nodeK - 1
          o.b = Math.max(0.2 + 0.7 * pulse, near ? 0.75 : 0)
        } else if (r3 < 0.5) {
          // A faint halo of dust at each destination.
          const P = this.nodes[Math.floor(r0 * this.nodes.length)]
          const a = r1 * TAU + t * 0.15
          const rad = 0.035 + r2 * 0.05
          o.x = P.x + Math.cos(a) * rad
          o.y = P.y + Math.sin(a) * rad * 0.9
          o.b = 0.18 + r2 * 0.15
        } else {
          // The rest settle where they are and go dark.
          const d = r1 * total
          const p = at(d)
          o.x = p.x + (r2 - 0.5) * 0.6
          o.y = p.y + (r0 - 0.5) * 0.4
          o.b = 0
        }
      }
    }
  }

  /** The work: the name's neurons collapse into a star, with five small worlds orbiting it. */
  private core(i: number, t: number, o: { x: number; y: number; b: number }) {
    const r = this.rnd
    const r0 = r[i * 6], r1 = r[i * 6 + 1], r2 = r[i * 6 + 2], r3 = r[i * 6 + 3]
    const tiltC = Math.cos(0.32), tiltS = Math.sin(0.32)
    if (r3 < 0.3) {
      // The star: a dense, bright sphere.
      const rad = Math.pow(r0, 1.8) * 0.13
      const th = r1 * TAU, ph = Math.acos(2 * r2 - 1)
      o.x = rad * Math.sin(ph) * Math.cos(th)
      o.y = rad * Math.cos(ph)
      o.b = r0 < 0.35 ? 2 : 1
      return
    }
    let x: number, z: number, y = 0
    if (r3 < 0.68) {
      // Five worlds on one orbit.
      const k = Math.floor(r0 * WORLD_COUNT)
      const a = t * 0.16 + (k * TAU) / WORLD_COUNT
      const lr = 0.045 + r1 * 0.04
      const la = r2 * TAU + t
      x = Math.cos(a) * this.coreRx + Math.cos(la) * lr
      z = Math.sin(a) * this.coreRx + Math.sin(la) * lr
      y = (r2 - 0.5) * 0.06
      o.b = r1 < 0.4 ? 1.7 : 0.9
    } else {
      // The orbit itself, as dust.
      const a = r0 * TAU + t * 0.05
      const rr = this.coreRx * (0.92 + r1 * 0.16)
      x = Math.cos(a) * rr
      z = Math.sin(a) * rr
      o.b = 0.12 + r2 * 0.25
    }
    const y2 = y * tiltC - z * tiltS
    const z2 = y * tiltS + z * tiltC
    const f = 3 / (3 + z2)
    o.x = x * f
    o.y = y2 * f
    if (o.b < ACCENT_MIN) o.b *= 0.6 + 0.4 * (1 - z2)
  }

  /** World k (a project), drawn in 3D, turned by time and by the visitor's drag. */
  private world(k: number, i: number, t: number, o: { x: number; y: number; b: number }) {
    const r = this.rnd
    const r0 = r[i * 6], r1 = r[i * 6 + 1], r2 = r[i * 6 + 2], r3 = r[i * 6 + 3], r4 = r[i * 6 + 4], r5 = r[i * 6 + 5]
    let x = 0, y = 0, z = 0, b = 0.5
    if (i >= this.sigilN) {
      // Halo: a thin ring of dust around every world.
      const a = r0 * TAU + t * 0.08
      const rr = 1.3 + r1 * 0.35
      x = Math.cos(a) * rr
      z = Math.sin(a) * rr
      y = (r2 - 0.5) * 0.04
      b = 0.1 + r2 * 0.2
    } else if (k === 0) {
      // CartVerse: a wire shopping cart on turning wheels. Orders drop in one by one, the rim flashes as each
      // lands, and once the basket is full it checks out (empties) and starts again.
      const cycle = t * 0.16
      const fill = cycle % 1
      let landed = 0
      for (let j = 0; j < CART_BOXES.length; j++) {
        const d = fill - (0.08 + j * 0.17)
        if (d > 0 && d < 0.04) landed = Math.max(landed, 1 - d / 0.04)
      }
      if (r3 < 0.46) {
        // Wire mesh on the four sides and the floor; every particle snaps to a wire.
        const face = Math.floor(r0 * 5)
        let u = r1, v = r2
        if (r4 < 0.5) u = Math.round(u * 9) / 9
        else v = Math.round(v * 4) / 4
        const lerp = (p: number, q: number, m: number) => p + (q - p) * m
        if (face === 4) {
          x = lerp(CART_BOT.x0, CART_BOT.x1, u)
          z = lerp(-CART_BOT.z, CART_BOT.z, v)
          y = CART_BOT.y
        } else {
          // v runs from the rim (0) down to the floor (1).
          const side = face < 2 ? (face === 0 ? -1 : 1) : 0
          const end = face >= 2 ? (face === 2 ? -1 : 1) : 0
          y = lerp(CART_TOP.y, CART_BOT.y, v)
          const hx0 = lerp(CART_TOP.x0, CART_BOT.x0, v), hx1 = lerp(CART_TOP.x1, CART_BOT.x1, v)
          const hz = lerp(CART_TOP.z, CART_BOT.z, v)
          if (side) {
            x = lerp(hx0, hx1, u)
            z = side * hz
          } else {
            x = end < 0 ? hx0 : hx1
            z = lerp(-hz, hz, u)
          }
        }
        b = 0.42
      } else if (r3 < 0.56) {
        // The rim: bright, and it flashes as an order lands.
        const u = r1 * 4, e = Math.floor(u), f = u - e
        const c = [[CART_TOP.x0, -1], [CART_TOP.x1, -1], [CART_TOP.x1, 1], [CART_TOP.x0, 1]]
        const [ax, az] = c[e], [bx, bz] = c[(e + 1) % 4]
        x = ax + (bx - ax) * f
        z = (az + (bz - az) * f) * CART_TOP.z
        y = CART_TOP.y
        b = landed > 0.05 ? 1.6 : 1
      } else if (r3 < 0.64) {
        // Handle: two struts back from the rear of the rim, and the bar across.
        if (r0 < 0.6) {
          x = -1.06
          y = -0.46
          z = (r1 * 2 - 1) * 0.52
        } else {
          const sz = r0 < 0.8 ? -1 : 1
          x = CART_TOP.x0 + (-1.06 - CART_TOP.x0) * r1
          y = CART_TOP.y + (-0.46 - CART_TOP.y) * r1
          z = sz * (CART_TOP.z + (0.52 - CART_TOP.z) * r1)
        }
        b = 0.9
      } else if (r3 < 0.71) {
        // Chassis: legs from the floor's corners, and two rails between the wheels.
        if (r0 < 0.5) {
          const [wx, wz] = CART_WHEELS[Math.floor(r1 * 4)]
          x = wx
          z = wz
          y = CART_BOT.y + r2 * 0.26
        } else {
          x = -0.5 + r1 * 1.02
          z = r2 < 0.5 ? -0.34 : 0.34
          y = 0.64
        }
        b = 0.55
      } else if (r3 < 0.8) {
        // Wheels, turning, with one bright spoke so the spin reads.
        const [wx, wz] = CART_WHEELS[Math.floor(r0 * 4)]
        const spoke = r1 < 0.3
        const a = (spoke ? 0 : r2 * TAU) + t * 3.2
        const rad = spoke ? r2 * 0.1 : 0.1
        x = wx + Math.cos(a) * rad
        y = 0.74 + Math.sin(a) * rad
        z = wz
        b = spoke ? 1.2 : 0.75
      } else {
        // Orders: wire boxes that wait as glints above the cart (the queue), fall in, bounce once, and sit
        // until checkout lifts them all back out.
        const j = Math.floor(r0 * CART_BOXES.length)
        const [bx, bz, rest] = CART_BOXES[j]
        const sx = bx * 0.4, sy = -0.98, sz = bz * 0.4
        const d = fill - (0.08 + j * 0.17)
        const out = smooth(0.84, 0.98, fill)
        // 0 = waiting in the queue, 1 = in the basket.
        let inCart: number, by: number
        if (d < -0.12) {
          inCart = 0
          by = sy
        } else if (d < 0) {
          const g = (d + 0.12) / 0.12
          inCart = g
          by = sy + (rest - sy) * g * g
        } else {
          inCart = 1
          by = rest - Math.sin(Math.min(1, d / 0.05) * Math.PI) * 0.06
        }
        inCart *= 1 - out
        by += (sy - by) * out
        const s3 = 0.025 + 0.105 * inCart
        const edge = Math.floor(r1 * 12), f = r2 * 2 - 1
        const sgn = (m: number) => (m & 1 ? 1 : -1)
        const e3 = edge % 4
        const ex = sgn(e3), ey = sgn(e3 >> 1)
        if (edge < 4) [x, y, z] = [f, ex, ey]
        else if (edge < 8) [x, y, z] = [ex, f, ey]
        else [x, y, z] = [ex, ey, f]
        x = sx + (bx - sx) * inCart + x * s3
        y = by + y * s3
        z = sz + (bz - sz) * inCart + z * s3
        b = inCart > 0.02 ? 1.7 : 1.1
      }
    } else if (k === 1) {
      // Inkwell: an ink drop bleeding into lines of type.
      if (r3 < 0.6) {
        const th = r0 * Math.PI
        const rad = Math.sin(th) * Math.pow(Math.sin(th / 2), 1.6) * 0.9
        const ph = r1 * TAU
        x = rad * Math.cos(ph)
        z = rad * Math.sin(ph)
        y = -Math.cos(th) * 0.72 - 0.25
        b = r2 < 0.5 ? 1.6 : 0.75
      } else {
        const row = Math.floor(r0 * 4)
        const width = (0.3 + row * 0.2) * (0.88 + 0.12 * Math.sin(t * 0.8 + row))
        x = (r1 * 2 - 1) * width
        y = 0.6 + row * 0.12
        z = (r2 - 0.5) * 0.06
        b = Math.sin(x * 34 + row * 2.3) > 0.1 ? 0.85 : 0.08
      }
    } else if (k === 2) {
      // Urban Heat: a wireframe globe with heat hotspots.
      let px: number, py: number, pz: number
      if (r3 < 0.72) {
        let lat = 2 * r0 - 1
        let th = r1 * TAU
        if (r2 < 0.4) lat = Math.round(lat * 6) / 6
        else if (r2 < 0.8) th = Math.round(th / (TAU / 14)) * (TAU / 14)
        const rr = Math.sqrt(1 - lat * lat)
        px = rr * Math.cos(th)
        py = lat
        pz = rr * Math.sin(th)
      } else {
        const [sx, sy, sz] = HEAT_SPOTS[Math.floor(r0 * HEAT_SPOTS.length)]
        const spread = 0.22 * (0.85 + 0.15 * Math.sin(t * 1.4 + r0 * 9))
        const qx = sx + (r1 - 0.5 + r4 - 0.5) * spread
        const qy = sy + (r2 - 0.5 + r5 - 0.5) * spread
        const qz = sz + (r1 - r2) * spread * 0.6
        const len = Math.hypot(qx, qy, qz) || 1
        px = qx / len
        py = qy / len
        pz = qz / len
      }
      let heat = 0
      for (const [sx, sy, sz] of HEAT_SPOTS) heat = Math.max(heat, Math.exp(-((px - sx) ** 2 + (py - sy) ** 2 + (pz - sz) ** 2) / 0.05))
      x = px * 0.86
      y = py * 0.86
      z = pz * 0.86
      b = heat > 0.4 ? 1.5 + heat * 0.5 : 0.45
    } else if (k === 3) {
      // HSN Matcher: a radar over the code catalogue. The sweep lights codes as it passes; a query pings out
      // ripples, and its three nearest clusters rise in gold with beams back to it.
      const phase = t * 0.14
      const qi = Math.floor(phase) % HSN_QUERIES.length
      const qn = (qi + 1) % HSN_QUERIES.length
      const u = smooth(0.7, 1, phase % 1)
      const qx = HSN_QUERIES[qi][0] + (HSN_QUERIES[qn][0] - HSN_QUERIES[qi][0]) * u
      const qz = HSN_QUERIES[qi][1] + (HSN_QUERIES[qn][1] - HSN_QUERIES[qi][1]) * u
      const order = this.hsnOrder(qx, qz)
      const sweep = t * 1.1
      /** How recently the sweep passed angle `a`: 1 right behind it, fading over about a radian. */
      const lit = (a: number) => {
        const behind = ((((sweep - a) % TAU) + TAU) % TAU)
        return Math.max(0, 1 - behind / 1.1)
      }
      if (r3 < 0.16) {
        // Range rings and a crosshair.
        if (r0 < 0.78) {
          const ring = 1 + Math.floor(r1 * 3)
          const a = r2 * TAU
          x = Math.cos(a) * ring * 0.36
          z = Math.sin(a) * ring * 0.36
        } else {
          const l = (r1 * 2 - 1) * 1.08
          if (r2 < 0.5) x = l
          else z = l
        }
        b = 0.22
      } else if (r3 < 0.62) {
        // The catalogue: codes gathered in clusters, plus a few strays.
        let px: number, pz: number, j = -1
        if (r0 < 0.86) {
          j = Math.floor(r1 * HSN_CENTERS.length)
          const c = HSN_CENTERS[j]
          const a = r2 * TAU, rad = 0.18 * Math.sqrt(r4)
          px = c[0] + Math.cos(a) * rad
          pz = c[1] + Math.sin(a) * rad
        } else {
          const a = r2 * TAU, rad = Math.sqrt(r4) * 1.05
          px = Math.cos(a) * rad
          pz = Math.sin(a) * rad
        }
        const rank = j < 0 ? -1 : order.indexOf(j)
        const match = rank >= 0 && rank < 3
        x = px
        z = pz
        // Matches rise off the disc, the nearest highest.
        y = match ? -(0.22 - rank * 0.06) * (0.5 + r5 * 0.5) : 0
        const glow = lit(Math.atan2(pz, px))
        b = match ? 1.6 : 0.25 + glow * 0.85
      } else if (r3 < 0.76) {
        // The sweep: a bright arm with a fading wedge behind it.
        const lag = r0 * r0 * 1.0
        const a = sweep - lag
        const rad = Math.sqrt(r1) * 1.08
        x = Math.cos(a) * rad
        z = Math.sin(a) * rad
        b = lag < 0.03 ? 1.15 : 0.9 * (1 - lag)
      } else if (r3 < 0.85) {
        // Ripples out of the query.
        const ring = ((t * 0.55 + Math.floor(r0 * 3) / 3) % 1)
        const a = r1 * TAU
        x = qx + Math.cos(a) * ring * 0.5
        z = qz + Math.sin(a) * ring * 0.5
        b = 0.9 * (1 - ring)
      } else if (r3 < 0.96) {
        // Beams from the query to its three nearest clusters.
        const rank = Math.floor(r0 * 3)
        const c = HSN_CENTERS[order[rank]]
        const ty = -(0.22 - rank * 0.06) * 0.75
        const v = r1
        x = qx + (c[0] - qx) * v
        z = qz + (c[1] - qz) * v
        y = ty * v
        const head = (t * 0.9 + rank * 0.33) % 1
        b = Math.abs(v - head) < 0.06 ? 2 : 1.55
      } else {
        // The query itself.
        const a = r1 * TAU, ph = Math.acos(2 * r2 - 1), rad = 0.05 * Math.sqrt(r0)
        x = qx + rad * Math.sin(ph) * Math.cos(a)
        y = rad * Math.cos(ph)
        z = qz + rad * Math.sin(ph) * Math.sin(a)
        b = 2
      }
    } else {
      // P2P Storage: peers linked in a mesh, with encrypted chunks travelling between them.
      if (r3 < 0.3) {
        const [nx, ny, nz] = P2P_NODES[Math.floor(r0 * P2P_NODES.length)]
        const a = r1 * TAU, ph = Math.acos(2 * r2 - 1), rad = 0.05 + r4 * 0.035
        x = nx + rad * Math.sin(ph) * Math.cos(a)
        y = ny + rad * Math.cos(ph)
        z = nz + rad * Math.sin(ph) * Math.sin(a)
        b = 1
      } else {
        const e = Math.floor(r0 * P2P_EDGES.length)
        const [A, B] = P2P_EDGES[e]
        const na = P2P_NODES[A], nb = P2P_NODES[B]
        const u = r1
        x = na[0] + (nb[0] - na[0]) * u
        y = na[1] + (nb[1] - na[1]) * u
        z = na[2] + (nb[2] - na[2]) * u
        const head = (t * 0.32 + e * 0.29) % 1
        b = Math.abs(u - head) < 0.03 ? 1.8 : 0.22
      }
    }

    // Turn: idle spin plus the visitor's drag; then perspective. The cart only reads as a cart side-on, so
    // instead of spinning it sways around a three-quarter view.
    const spin = k === 0 && i < this.sigilN ? 0.62 + Math.sin(t * 0.32) * 0.42 : t * 0.22
    const cyw = Math.cos(this.yaw + spin), syw = Math.sin(this.yaw + spin)
    const x1 = x * cyw - z * syw
    const z1 = x * syw + z * cyw
    // The radar is a flat disc, so it tips further towards the viewer than the other worlds.
    const tilt = k === 3 ? 0.9 : 0.32
    const cp = Math.cos(tilt + this.pitch), sp = Math.sin(tilt + this.pitch)
    const y2 = y * cp - z1 * sp
    const z2 = y * sp + z1 * cp
    const f = 3.2 / (3.2 + z2)
    const squeeze = 1 - this.worldHold * 0.35
    o.x = this.wcx + x1 * f * this.wr * squeeze
    o.y = this.wcy + y2 * f * this.wr * squeeze
    o.b = b < ACCENT_MIN ? b * (0.6 + 0.4 * (1 - z2)) + this.worldHold * 0.5 : b
  }

  /** HSN clusters sorted by distance to the query, cached per frame (every particle asks). */
  private hsnKey = NaN
  private hsnCache: number[] = []
  private hsnOrder(qx: number, qz: number) {
    const key = qx * 1e4 + qz
    if (key !== this.hsnKey) {
      this.hsnKey = key
      this.hsnCache = HSN_CENTERS.map((c, j) => ({ j, d: (c[0] - qx) ** 2 + (c[1] - qz) ** 2 }))
        .sort((m, n2) => m.d - n2.d)
        .map((e) => e.j)
    }
    return this.hsnCache
  }

  /** Stagger for a morph into `shape`: the name assembles left to right, the pathways grow downwards. */
  private delay(shape: number, i: number) {
    if (shape === NAME_INDEX) return (this.name[i * 2] + 1) / 2
    if (shape === FLOW_INDEX) return i < this.subN ? 0 : 0.2 + this.rnd[i * 6 + 1] * 0.8
    return this.rnd[i * 6 + 4]
  }

  /** Parallax starfield and the odd shooting star, behind the particles. */
  private drawSky(t: number, _now: number, settle: number, reduced: boolean) {
    const { ctx, w, h, stars } = this
    const drift = this.progress * h * 0.35
    const px = this.pointer.x > -1e3 ? (this.pointer.x / w - 0.5) * 8 : 0
    const py = this.pointer.y > -1e3 ? (this.pointer.y / h - 0.5) * 6 : 0
    ctx.fillStyle = 'rgb(236, 229, 216)'
    for (let i = 0; i < stars.length; i += 4) {
      const d = stars[i + 2]
      const x = stars[i] * w - px * d
      const y = (((stars[i + 1] * h - drift * (0.2 + d)) % h) + h) % h - py * d
      const m = this.moon
      if (m && (x - m.x) ** 2 + (y - m.y) ** 2 < m.r * m.r) continue
      // Depth from size and opacity; a slow, shallow twinkle rather than a flicker.
      const tw = reduced ? 0.9 : 0.85 + 0.15 * Math.sin(t * (0.25 + d * 0.6) + stars[i + 3])
      ctx.globalAlpha = settle * (0.32 + d * 0.6) * tw
      // Round points, like printed stars: most small, the nearest ones a little larger.
      const s = 0.55 + d * 1.05
      ctx.beginPath()
      ctx.arc(x, y, s, 0, TAU)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }


  private frame = (now: number) => {
    this.raf = 0
    if (!this.visible || this.destroyed) return
    this.step(now)
    this.raf = requestAnimationFrame(this.frame)
  }

  private step(now: number) {
    const { ctx, n, w, h, cx, cy, scale } = this
    const t = now / 1000
    const reduced = this.opts.reduced
    const solo = this.opts.solo
    const stage = solo !== undefined ? { a: solo, b: solo, t: 0 } : timeline(this.progress, this.opts.seq ?? HOME)
    const { a, b, t: mt } = stage

    // Intro: waiting singularity → explosion → settling into the first shape.
    const waiting = this.ignitedAt === -1
    const k = waiting ? 0 : (now - this.ignitedAt) / 1000
    const boom = this.opts.boom ?? 1.4
    const exploding = !waiting && k < boom
    const settle = waiting ? 0 : smooth(boom, this.opts.settled ?? 3.4, k)

    const ca = COLORS[a], cb = COLORS[b]
    let col: RGB = [ca[0] + (cb[0] - ca[0]) * mt, ca[1] + (cb[1] - ca[1]) * mt, ca[2] + (cb[2] - ca[2]) * mt]
    if (settle < 1) col = col.map((c, j) => HOT[j] + (c - HOT[j]) * settle) as RGB

    // Ease towards the dragged rotation so turning a world feels weighty.
    this.yaw += (this.dragYaw - this.yaw) * 0.12
    this.pitch += (this.dragPitch - this.pitch) * 0.12
    // Between the core and the worlds, particles travel along an arc: the worldline.
    const worldline = b !== a && a >= CORE_INDEX && b < FLOW_INDEX

    const o = this.out, ob = this.outB
    if (this.bright.length !== n) this.bright = new Float32Array(n)
    const bright = this.bright
    for (let i = 0; i < n; i++) {
      this.target(a, i, t, o)
      let x = o.x, y = o.y, br = o.b
      if (mt > 0 && b !== a) {
        this.target(b, i, t, ob)
        const ti = easeInOut(clamp01((mt - this.delay(b, i) * 0.4) / 0.6))
        x += (ob.x - x) * ti
        y += (ob.y - y) * ti
        br += (ob.b - br) * ti
        if (worldline && !reduced) {
          const arc = Math.sin(Math.PI * ti)
          x += arc * 0.42
          y -= arc * 0.26
        }
        if (!reduced) {
          // Mid-morph turbulence: the shape breaks apart before it re-forms.
          const amp = Math.sin(Math.PI * ti) * 0.16
          const r4 = this.rnd[i * 6 + 4], r5 = this.rnd[i * 6 + 5]
          x += Math.sin(t * 1.7 + r5 * TAU) * amp * (r4 - 0.5) * 2
          y += Math.cos(t * 1.3 + r4 * TAU) * amp * (r5 - 0.5) * 2
        }
      }

      let tx = cx + x * scale
      let ty = cy + y * scale
      if (waiting) {
        const ang = t * 2.4 + this.rnd[i * 6] * TAU
        const rad = Math.pow(this.rnd[i * 6 + 1], 2) * 9
        tx = cx + Math.cos(ang) * rad
        ty = cy + Math.sin(ang) * rad
        br = 1
      } else if (exploding || settle < 1) {
        const e = easeOutExpo(Math.min(k / boom, 1))
        const bx = cx + this.burst[i * 2] * scale * e
        const by = cy + this.burst[i * 2 + 1] * scale * e
        tx = bx + (tx - bx) * settle
        ty = by + (ty - by) * settle
        br = exploding ? 1 : 1 + (br - 1) * settle
      }

      if (reduced || waiting || exploding) {
        this.px[i] = tx
        this.py[i] = ty
        this.vx[i] = this.vy[i] = 0
      } else {
        // The pointer pushes neurons aside like a hand through smoke.
        const dx = this.px[i] - this.pointer.x, dy = this.py[i] - this.pointer.y
        const d2 = dx * dx + dy * dy
        if (d2 < 8100) {
          const d = Math.sqrt(d2) || 1
          const push = ((90 - d) / 90) * 0.8
          this.vx[i] += (dx / d) * push
          this.vy[i] += (dy / d) * push
        }
        this.vx[i] = this.vx[i] * 0.8 + (tx - this.px[i]) * 0.055
        this.vy[i] = this.vy[i] * 0.8 + (ty - this.py[i]) * 0.055
        this.px[i] += this.vx[i]
        this.py[i] += this.vy[i]
      }
      bright[i] = br
    }

    // A clean frame each time: no motion trails, and normal blending so overlaps don't bloom into glare.
    ctx.clearRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'source-over'
    if (!waiting && solo === undefined) this.drawSky(t, now, settle, reduced)

    // Synapses for the name and the pathways.
    const wName = a === NAME_INDEX ? 1 - mt : b === NAME_INDEX ? mt : 0
    const drawEdges = (edges: Uint16Array, alpha: number, src?: Float32Array) => {
      if (alpha < 0.01) return
      ctx.lineWidth = 0.5
      ctx.strokeStyle = `rgba(${SYNAPSE[0]}, ${SYNAPSE[1]}, ${SYNAPSE[2]}, ${alpha})`
      ctx.beginPath()
      for (let e = 0; e < edges.length; e += 2) {
        const p = edges[e], q = edges[e + 1]
        ctx.moveTo(src ? src[p * 2] : this.px[p], src ? src[p * 2 + 1] : this.py[p])
        ctx.lineTo(src ? src[q * 2] : this.px[q], src ? src[q * 2 + 1] : this.py[q])
      }
      ctx.stroke()
    }
    // Genesis: chart lines draw in once the stars have settled.
    const wGen = (a === 0 ? 1 - mt : 0) * settle
    if (!waiting) {
      drawEdges(this.edgesChart, 0.62 * wGen * smooth(0.6, 1, settle))
      drawEdges(this.edgesAll, 0.06 * wName * settle)
    }

    // Particles in three brightness buckets (one fill per bucket keeps this fast).
    const fill = `rgb(${col[0] | 0}, ${col[1] | 0}, ${col[2] | 0})`
    ctx.fillStyle = fill
    for (const [lo, hi, alpha] of [
      [0, 0.4, 0.4],
      [0.4, 0.75, 0.72],
      [0.75, ACCENT_MIN, 1],
    ] as const) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const br = bright[i]
        if (br < 0.03 || br < lo || br >= hi) continue
        let size = 0.9 + this.rnd[i * 6 + 5] * 1.2 + (br > 0.9 ? 0.3 : 0)
        if (wGen > 0 && i < this.chartN) size += (this.chartSize[i] - size) * wGen
        ctx.rect(this.px[i] - size / 2, this.py[i] - size / 2, size, size)
      }
      ctx.fill()
    }
    ctx.globalAlpha = 1
    // Accent particles: hotspots, pulses, the query, chunks in flight.
    const aa = ACCENTS[a], ab = ACCENTS[b]
    ctx.fillStyle = `rgb(${(aa[0] + (ab[0] - aa[0]) * mt) | 0}, ${(aa[1] + (ab[1] - aa[1]) * mt) | 0}, ${(aa[2] + (ab[2] - aa[2]) * mt) | 0})`
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      if (bright[i] < ACCENT_MIN) continue
      const size = 1.5 + this.rnd[i * 6 + 5] * 1.1
      ctx.rect(this.px[i] - size / 2, this.py[i] - size / 2, size, size)
    }
    ctx.fill()
    // A whisper of bloom on the brightest points (about a fifth of what it was).
    if (!exploding) {
      ctx.globalAlpha = 0.018
      for (let i = 0; i < n; i += 5) {
        if (bright[i] < 0.8) continue
        ctx.drawImage(this.glow, this.px[i] - 8, this.py[i] - 8, 16, 16)
      }
      ctx.globalAlpha = 1
    }
    // The chart's named stars: a round core and a faint halo, like a plate in an atlas.
    if (wGen > 0.05 && settle > 0.5) {
      const k2 = wGen * smooth(0.5, 1, settle)
      ctx.fillStyle = `rgb(${IVORY[0]}, ${IVORY[1]}, ${IVORY[2]})`
      for (let i = 0; i < this.chartN; i++) {
        if (this.chartMag[i] < 1) continue
        ctx.globalAlpha = 0.09 * k2
        ctx.drawImage(this.glow, this.px[i] - 9, this.py[i] - 9, 18, 18)
        ctx.globalAlpha = k2
        ctx.beginPath()
        ctx.arc(this.px[i], this.py[i], 1.9, 0, TAU)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    // The singularity, and the flash of the bang (capped near the screen size: past that it only costs fill).
    const flash = boom * 0.86
    if (waiting || k < flash) {
      const pulse = (waiting ? 0.55 + Math.sin(t * 2) * 0.15 : Math.pow(Math.max(0, 1 - k / flash), 1.6)) * 0.45
      const r = waiting ? 70 + Math.sin(t * 3) * 10 : Math.min(70 + (k / flash) * 1080, Math.max(w, h) * 0.75)
      ctx.globalAlpha = pulse
      ctx.drawImage(this.glow, cx - r, cy - r, r * 2, r * 2)
      ctx.globalAlpha = 1
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
