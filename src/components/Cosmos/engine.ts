import { CORE_INDEX, FLOW_INDEX, NAME_INDEX, WORLD_COUNT, WORLD_START, isWorld, timeline } from './timeline'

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
const COLORS: RGB[] = [
  [226, 220, 255], // genesis: the name in a galaxy
  [176, 194, 255], // galaxy
  [118, 212, 255], // earth
  [255, 194, 112], // pyramid
  [255, 226, 180], // printing press
  [126, 255, 190], // transistor
  [172, 142, 255], // neural network
  [236, 232, 255], // name
  [255, 230, 200], // the work: core star
  [255, 205, 150], // world: CartVerse
  [214, 208, 255], // world: Inkwell
  [130, 205, 255], // world: Urban Heat
  [180, 160, 255], // world: HSN Matcher
  [120, 255, 190], // world: P2P Storage
  [138, 230, 255], // pathways
]
/** Highlight colour per shape, for particles with brightness ≥ 1.5 (hotspots, pulses, queries, chunks). */
const ACCENTS: RGB[] = COLORS.map((c) => c)
ACCENTS[CORE_INDEX] = [255, 255, 255]
ACCENTS[WORLD_START] = [120, 225, 255] // checkout pulses
ACCENTS[WORLD_START + 1] = [150, 110, 255] // ink
ACCENTS[WORLD_START + 2] = [255, 130, 80] // heat
ACCENTS[WORLD_START + 3] = [255, 236, 150] // the query and its nearest matches
ACCENTS[WORLD_START + 4] = [255, 255, 255] // chunks in flight
const ACCENT_MIN = 1.5
const HOT: RGB = [255, 244, 228]
const SYNAPSE: RGB = [120, 220, 255]
/** The holographic chrome sweep across the name at genesis: violet → white → cyan. */
const HOLO: RGB[] = [
  [182, 150, 255],
  [255, 246, 255],
  [128, 228, 255],
]
/** Share of particles that write the name at genesis (the first ones, so the same neurons form the name later). */
const GENESIS_NAME_SHARE = 0.7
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

// World geometry. HSN Matcher: six clusters in embedding space.
const HSN_CENTERS: [number, number, number][] = [
  [-0.55, -0.35, 0.2],
  [0.5, -0.45, -0.25],
  [0.15, 0.1, 0.6],
  [-0.4, 0.45, -0.35],
  [0.6, 0.4, 0.2],
  [-0.05, -0.05, -0.65],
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
  private genN: number
  private rnd: Float32Array
  private name: Float32Array = new Float32Array(0)
  private press: Float32Array = new Float32Array(0)
  private burst: Float32Array
  private edgesAll: Uint16Array = new Uint16Array(0)
  private edgesSub: Uint16Array = new Uint16Array(0)
  private edgesGen: Uint16Array = new Uint16Array(0)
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
  private flowScale = 0.5
  private flowY = -0.5
  private nodes: NodePoint[] = []
  private starts: NodePoint[] = []
  private pointer = { x: -1e4, y: -1e4 }
  private ignitedAt = -1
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
  private meteors: { x: number; y: number; vx: number; vy: number; life: number }[] = []
  private nextMeteor = 0
  private yaw = 0
  private pitch = 0
  private wcx = 0
  private wcy = 0
  private wr = 0.6
  private coreRx = 0.95
  private sigilN: number

  constructor(
    private canvas: HTMLCanvasElement,
    private opts: { reduced: boolean; count: number; sections: number },
  ) {
    this.ctx = canvas.getContext('2d')!
    this.n = opts.count
    this.subN = Math.floor(this.n * 0.5)
    this.genN = Math.floor(this.n * GENESIS_NAME_SHARE)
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
    const starCount = opts.count > 1200 ? 260 : 150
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
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,0.35)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)

    this.ro = new ResizeObserver(() => this.resize())
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting
      if (this.visible && !this.raf) this.raf = requestAnimationFrame(this.frame)
    })
    if (opts.reduced) this.ignitedAt = -1e9
  }

  /** Waits for the display font, samples the text shapes, then starts drawing. */
  async start() {
    try {
      await Promise.all([
        document.fonts.load('800 200px "Unbounded Variable"'),
        document.fonts.load('italic 600 200px "EB Garamond Variable"'),
      ])
    } catch {
      /* fall back to whatever font is available */
    }
    // destroy() may have run while the fonts loaded (React StrictMode mounts twice in dev).
    if (this.destroyed) return
    const rand = mulberry32(7)
    this.name = sampleText('HRIDYA', '800 220px "Unbounded Variable", sans-serif', this.n, rand)
    this.press = sampleText('Aa', 'italic 600 300px "EB Garamond Variable", serif', this.n, rand, 1.25)
    for (let i = 0; i < this.n; i++) {
      const y = this.name[i * 2 + 1]
      if (y < this.nameTop) this.nameTop = y
      if (y > this.nameBottom) this.nameBottom = y
    }
    this.edgesAll = nearestEdges(this.name, this.n, 0.05)
    this.edgesSub = nearestEdges(this.name, this.subN, 0.07)
    this.edgesGen = nearestEdges(this.name, this.genN, 0.045)
    this.ready = true
    this.resize()
    this.ro.observe(this.canvas)
    this.io.observe(this.canvas)
    this.raf = requestAnimationFrame(this.frame)
    this.onReady?.()
  }

  destroy() {
    this.destroyed = true
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.io.disconnect()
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
    this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 768 ? 1.5 : 2)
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
    if (wide) {
      this.wcx = -hw * 0.4
      this.wcy = 0.02
      this.wr = Math.min(0.6, hh * 0.6, hw * 0.4)
    } else {
      this.wcx = 0
      this.wcy = -hh * 0.42
      this.wr = Math.min(hw * 0.62, hh * 0.3)
    }
    this.coreRx = Math.min(0.95, hw * 0.82)
    this.onWorld?.({ x: this.cx + this.wcx * this.scale, y: this.cy + this.wcy * this.scale, r: this.wr * this.scale })

    // Pathways: the name rises and shrinks; the section nodes sit below it in two rows (wide) or two columns (tall).
    this.nodes = []
    const count = this.opts.sections
    if (wide) {
      this.flowScale = 0.5
      this.flowY = -hh * 0.5
      const spread = Math.min(hw * 0.78, 1.35)
      const top = Math.ceil(count / 2)
      const rows = [top, count - top]
      rows.forEach((m, r) => {
        for (let j = 0; j < m; j++) {
          const x = m === 1 ? 0 : -1 + (2 * j) / (top - 1) + (top - m) / (top - 1)
          this.nodes.push({ x: x * spread, y: r === 0 ? hh * 0.08 : hh * 0.52 })
        }
      })
    } else {
      this.flowScale = 0.82
      this.flowY = -hh * 0.62
      const spread = Math.min(hw * 0.5, 0.62)
      const rows = Math.ceil(count / 2)
      for (let k = 0; k < count; k++) {
        const r = Math.floor(k / 2)
        const lone = k === count - 1 && count % 2 === 1
        this.nodes.push({ x: lone ? 0 : (k % 2 ? 1 : -1) * spread, y: -hh * 0.2 + (r * hh * 0.86) / Math.max(1, rows - 1) })
      }
    }
    this.starts = this.nodes.map((nd) => ({
      x: Math.max(-0.85, Math.min(0.85, nd.x * 0.45)) * this.flowScale,
      y: this.flowY + 0.22 * this.flowScale,
    }))
    this.onLayout?.(this.nodes.map((nd) => ({ x: this.cx + nd.x * this.scale, y: this.cy + nd.y * this.scale })))
  }

  /** Writes particle i's home in shape `shape` at time t (seconds) into `o`. */
  private target(shape: number, i: number, t: number, o: { x: number; y: number; b: number }) {
    const r = this.rnd
    const r0 = r[i * 6], r1 = r[i * 6 + 1], r2 = r[i * 6 + 2], r3 = r[i * 6 + 3]
    if (shape === 0) {
      // Genesis: the bang bursts open into the name, with a young galaxy turning behind it.
      if (i < this.genN) {
        const x = this.name[i * 2] * this.genesisScale
        o.x = x
        o.y = this.name[i * 2 + 1] * this.genesisScale + GENESIS_Y + Math.sin(t * 0.9 + x * 2.4) * 0.005
        // A slow glint travels across the letters.
        const sweep = ((t * 0.18) % 1.6) * 2.6 - 1.5
        o.b = 0.72 + 0.28 * Math.exp(-((x - sweep) ** 2) / 0.03)
        return
      }
      if (r3 < 0.86) {
        const rad = 0.32 + Math.pow(r0, 0.75) * 1.25
        const a = (i & 1 ? Math.PI : 0) + rad * 2.3 + (r1 - 0.5) * 0.7 + t * 0.09
        const spread = (r2 - 0.5) * 0.1 * (1.4 - rad * 0.5)
        o.x = (Math.cos(a) * rad + spread) * 1.15
        o.y = (Math.sin(a) * rad + spread) * 0.26 + GENESIS_Y + 0.02
        // Arms dim behind the letters and brighten in front of them.
        o.b = 0.18 + 0.5 * (1 - rad / 1.6) * (Math.sin(a) > 0 ? 1 : 0.55)
      } else {
        // Loose dust, far out.
        const a = r0 * TAU + t * 0.02
        const rad = 0.9 + r1 * 0.9
        o.x = Math.cos(a) * rad * 1.3
        o.y = Math.sin(a) * rad * 0.62 + GENESIS_Y
        o.b = 0.1 + r2 * 0.25
      }
      return
    }
    if (shape === CORE_INDEX) {
      this.core(i, t, o)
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
        // Pathways: part of the name stays (smaller, higher); the rest flows down axons to the section nodes.
        if (i < this.subN) {
          o.x = this.name[i * 2] * this.flowScale
          o.y = this.name[i * 2 + 1] * this.flowScale + this.flowY
          o.b = 0.9
          return
        }
        const k = i % Math.max(1, this.nodes.length)
        const S = this.starts[k], P = this.nodes[k]
        if (!S || !P) {
          o.x = o.y = 0
          o.b = 0
          return
        }
        if (r3 < 0.8) {
          const u = (r1 + t * 0.2) % 1
          const dy = P.y - S.y
          const c1x = S.x, c1y = S.y + dy * 0.55
          const c2x = P.x, c2y = S.y + dy * 0.45
          const m = 1 - u
          const x = m * m * m * S.x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * P.x
          const y = m * m * m * S.y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * P.y
          const jitter = (r2 - 0.5) * 0.02 * (1 - u * 0.6)
          o.x = x + jitter
          o.y = y + Math.sin(u * 10 + t * 2) * 0.004
          const head = (t * 0.35 + k / Math.max(1, this.nodes.length)) % 1
          const pulse = Math.exp(-((u - head) ** 2) / 0.0015)
          o.b = 0.25 + 0.75 * pulse
          if (this.highlight === k) o.b = Math.max(o.b, 0.8)
          else if (this.highlight >= 0) o.b *= 0.45
        } else {
          const a = r1 * TAU + t * (0.4 + r2 * 0.6)
          const rad = 0.016 + r2 * 0.03
          o.x = P.x + Math.cos(a) * rad
          o.y = P.y + Math.sin(a) * rad
          o.b = this.highlight === k ? 1 : 0.85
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
      // CartVerse: stacked data blocks (rows of a table), circled by a checkout ring with orders in flight.
      if (r3 < 0.64) {
        const tier = Math.floor(r0 * 4)
        const half = 0.74 - tier * 0.16
        const top = 0.5 - tier * 0.28
        if (r2 < 0.55) {
          const u = r1 * 4, e = Math.floor(u), f = u - e
          const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
          const [ax, az] = c[e], [bx, bz] = c[(e + 1) % 4]
          x = (ax + (bx - ax) * f) * half
          z = (az + (bz - az) * f) * half
          y = r2 < 0.2 ? top + 0.16 : top
          b = 1
        } else {
          const row = Math.floor(r1 * 5)
          x = (-1 + (r2 - 0.55) * 4.44) * half
          z = (-1 + (row * 2) / 4) * half
          y = top
          b = 0.38
        }
      } else {
        const a = r1 * TAU + t * 0.5
        x = Math.cos(a) * 1.12
        z = Math.sin(a) * 1.12
        y = 0.05 + Math.sin(a * 2) * 0.03
        const pa = (((a / TAU) % 1) + 1) % 1
        let near = 1
        for (let j = 0; j < 3; j++) {
          const d = Math.abs(pa - ((t * 0.09 + j / 3) % 1))
          near = Math.min(near, d, 1 - d)
        }
        b = near < 0.022 ? 2 : 0.3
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
      // HSN Matcher: clusters in embedding space; a query drifts between them, linked to its three nearest.
      const phase = t * 0.18
      const from = Math.floor(phase) % HSN_CENTERS.length
      const to = (from + 2) % HSN_CENTERS.length
      const u = smooth(0.55, 1, phase % 1)
      const A = HSN_CENTERS[from], B = HSN_CENTERS[to]
      const q: [number, number, number] = [A[0] + (B[0] - A[0]) * u + 0.12, A[1] + (B[1] - A[1]) * u - 0.1, A[2] + (B[2] - A[2]) * u]
      const order = this.hsnOrder(q)
      if (r3 < 0.72) {
        const j = Math.floor(r0 * HSN_CENTERS.length)
        const c = HSN_CENTERS[j]
        x = c[0] + (r1 - 0.5 + r4 - 0.5) * 0.24
        y = c[1] + (r2 - 0.5 + r5 - 0.5) * 0.24
        z = c[2] + (r1 - r2 + r4 - r5) * 0.12
        b = j === order[0] ? 1 : 0.42
      } else if (r3 < 0.92) {
        const c = HSN_CENTERS[order[Math.floor(r0 * 3)]]
        const v = r1
        x = q[0] + (c[0] - q[0]) * v
        y = q[1] + (c[1] - q[1]) * v
        z = q[2] + (c[2] - q[2]) * v
        b = 1.55
      } else {
        const a = r1 * TAU, ph = Math.acos(2 * r2 - 1), rad = 0.05 * Math.sqrt(r0)
        x = q[0] + rad * Math.sin(ph) * Math.cos(a)
        y = q[1] + rad * Math.cos(ph)
        z = q[2] + rad * Math.sin(ph) * Math.sin(a)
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

    // Turn: idle spin plus the visitor's drag; then perspective.
    const cyw = Math.cos(this.yaw + t * 0.22), syw = Math.sin(this.yaw + t * 0.22)
    const x1 = x * cyw - z * syw
    const z1 = x * syw + z * cyw
    const cp = Math.cos(0.32 + this.pitch), sp = Math.sin(0.32 + this.pitch)
    const y2 = y * cp - z1 * sp
    const z2 = y * sp + z1 * cp
    const f = 3.2 / (3.2 + z2)
    const squeeze = 1 - this.worldHold * 0.35
    o.x = this.wcx + x1 * f * this.wr * squeeze
    o.y = this.wcy + y2 * f * this.wr * squeeze
    o.b = b < ACCENT_MIN ? b * (0.6 + 0.4 * (1 - z2)) + this.worldHold * 0.5 : b
  }

  /** HSN clusters sorted by distance to the query, cached per frame (every particle asks). */
  private hsnKey = -1
  private hsnCache: number[] = []
  private hsnOrder(q: [number, number, number]) {
    const key = q[0] * 1e6 + q[1] * 1e3 + q[2]
    if (key !== this.hsnKey) {
      this.hsnKey = key
      this.hsnCache = HSN_CENTERS.map((c, j) => ({ j, d: (c[0] - q[0]) ** 2 + (c[1] - q[1]) ** 2 + (c[2] - q[2]) ** 2 }))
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
  private drawSky(t: number, now: number, settle: number, reduced: boolean) {
    const { ctx, w, h, stars } = this
    const drift = this.progress * h * 0.35
    const px = this.pointer.x > -1e3 ? (this.pointer.x / w - 0.5) * 14 : 0
    const py = this.pointer.y > -1e3 ? (this.pointer.y / h - 0.5) * 10 : 0
    ctx.fillStyle = 'rgb(220, 226, 255)'
    for (let i = 0; i < stars.length; i += 4) {
      const d = stars[i + 2]
      const x = stars[i] * w - px * d
      const y = (((stars[i + 1] * h - drift * (0.2 + d)) % h) + h) % h - py * d
      const tw = reduced ? 0.6 : 0.45 + 0.55 * Math.sin(t * (0.6 + d * 1.8) + stars[i + 3])
      ctx.globalAlpha = settle * (0.15 + d * 0.55) * tw
      const s = 0.6 + d * 1.3
      ctx.fillRect(x, y, s, s)
    }
    ctx.globalAlpha = 1
    if (reduced) return

    // Shooting stars: a bright head; the trail fade draws the tail.
    if (now > this.nextMeteor && this.meteors.length < 2) {
      const fromLeft = Math.random() < 0.5
      const speed = 9 + Math.random() * 7
      const ang = (fromLeft ? 0.42 : Math.PI - 0.42) + (Math.random() - 0.5) * 0.25
      this.meteors.push({
        x: fromLeft ? Math.random() * w * 0.6 : w * 0.4 + Math.random() * w * 0.6,
        y: Math.random() * h * 0.35,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        life: 1,
      })
      this.nextMeteor = now + 2200 + Math.random() * 3800
    }
    ctx.lineCap = 'round'
    for (const m of this.meteors) {
      ctx.strokeStyle = `rgba(235, 240, 255, ${0.9 * m.life * settle})`
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(m.x - m.vx * 2.2, m.y - m.vy * 2.2)
      ctx.lineTo(m.x, m.y)
      ctx.stroke()
      m.x += m.vx
      m.y += m.vy
      m.life -= 0.012
    }
    this.meteors = this.meteors.filter((m) => m.life > 0 && m.x > -50 && m.x < w + 50 && m.y < h + 50)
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
    const stage = timeline(this.progress)
    const { a, b, t: mt } = stage

    // Intro: waiting singularity → explosion → settling into the first shape.
    const waiting = this.ignitedAt === -1
    const k = waiting ? 0 : (now - this.ignitedAt) / 1000
    const exploding = !waiting && k < 1.4
    const settle = waiting ? 0 : smooth(1.4, 3.4, k)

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
        const e = easeOutExpo(Math.min(k / 1.4, 1))
        const bx = cx + this.burst[i * 2] * scale * e
        const by = cy + this.burst[i * 2 + 1] * scale * e
        tx = bx + (tx - bx) * settle
        ty = by + (ty - by) * settle
        if (exploding) br = 1
      }

      if (reduced || waiting || exploding) {
        this.px[i] = tx
        this.py[i] = ty
        this.vx[i] = this.vy[i] = 0
      } else {
        // The pointer pushes neurons aside like a hand through smoke.
        const dx = this.px[i] - this.pointer.x, dy = this.py[i] - this.pointer.y
        const d2 = dx * dx + dy * dy
        if (d2 < 14400) {
          const d = Math.sqrt(d2) || 1
          const push = ((120 - d) / 120) * 2.2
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

    // Trails: fade the last frame towards transparent (the nebula lives behind the canvas, in CSS).
    if (reduced) ctx.clearRect(0, 0, w, h)
    else {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.globalCompositeOperation = 'lighter'
    if (!waiting) this.drawSky(t, now, settle, reduced)

    // Synapses for the name and the pathways.
    const wName = a === NAME_INDEX ? 1 - mt : b === NAME_INDEX ? mt : 0
    const wFlow = a === FLOW_INDEX ? 1 : b === FLOW_INDEX ? mt : 0
    const drawEdges = (edges: Uint16Array, alpha: number) => {
      if (alpha < 0.01) return
      ctx.lineWidth = 0.6
      ctx.strokeStyle = `rgba(${SYNAPSE[0]}, ${SYNAPSE[1]}, ${SYNAPSE[2]}, ${alpha})`
      ctx.beginPath()
      for (let e = 0; e < edges.length; e += 2) {
        ctx.moveTo(this.px[edges[e]], this.py[edges[e]])
        ctx.lineTo(this.px[edges[e + 1]], this.py[edges[e + 1]])
      }
      ctx.stroke()
      // A few synapses fire each frame.
      ctx.lineWidth = 1.2
      ctx.strokeStyle = `rgba(200, 245, 255, ${Math.min(1, alpha * 6)})`
      ctx.beginPath()
      for (let f = 0; f < 10; f++) {
        const e = Math.floor(Math.random() * (edges.length / 2)) * 2
        ctx.moveTo(this.px[edges[e]], this.py[edges[e]])
        ctx.lineTo(this.px[edges[e + 1]], this.py[edges[e + 1]])
      }
      ctx.stroke()
    }
    if (!waiting) {
      drawEdges(this.edgesGen, 0.1 * (a === 0 ? 1 - mt : 0) * settle)
      drawEdges(this.edgesAll, 0.11 * wName * settle)
      drawEdges(this.edgesSub, 0.14 * wFlow)
    }

    // Particles in three brightness buckets (one fill per bucket keeps this fast).
    // At genesis the fill is a holographic gradient sweeping across the name, blended in as it settles.
    const wGen = (a === 0 ? 1 - mt : 0) * settle
    let fill: string | CanvasGradient = `rgb(${col[0] | 0}, ${col[1] | 0}, ${col[2] | 0})`
    if (wGen > 0.01) {
      const span = scale * this.genesisScale
      const g = ctx.createLinearGradient(cx - span, cy - span * 0.3, cx + span, cy + span * 0.3)
      const shift = Math.sin(t * 0.35) * 0.12
      HOLO.forEach((hc, j) => {
        const m = hc.map((c, q) => (col[q] + (c - col[q]) * wGen) | 0)
        g.addColorStop(Math.min(1, Math.max(0, j / 2 + (j === 1 ? shift : 0))), `rgb(${m[0]}, ${m[1]}, ${m[2]})`)
      })
      fill = g
    }
    ctx.fillStyle = fill
    for (const [lo, hi, alpha] of [
      [0, 0.4, 0.35],
      [0.4, 0.75, 0.7],
      [0.75, ACCENT_MIN, 1],
    ] as const) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const br = bright[i]
        if (br < lo || br >= hi) continue
        const size = 1 + this.rnd[i * 6 + 5] * 1.4 + (br > 0.9 ? 0.4 : 0)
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
      const size = 1.6 + this.rnd[i * 6 + 5] * 1.4
      ctx.rect(this.px[i] - size / 2, this.py[i] - size / 2, size, size)
    }
    ctx.fill()
    // Bloom on the brightest neurons.
    ctx.globalAlpha = 0.09
    for (let i = 0; i < n; i += 5) {
      if (bright[i] < 0.8) continue
      ctx.drawImage(this.glow, this.px[i] - 9, this.py[i] - 9, 18, 18)
    }
    ctx.globalAlpha = 1
    // At genesis the letters themselves glow, so the name reads as light rather than dots.
    if (wGen > 0.05) {
      const gs = Math.max(10, Math.min(26, scale * 0.055))
      ctx.globalAlpha = (gs < 18 ? 0.045 : 0.07) * wGen
      for (let i = 0; i < this.genN; i += 3) ctx.drawImage(this.glow, this.px[i] - gs / 2, this.py[i] - gs / 2, gs, gs)
      ctx.globalAlpha = 1
    }

    // The singularity, and the flash of the bang.
    if (waiting || k < 1.2) {
      const pulse = waiting ? 0.75 + Math.sin(t * 3) * 0.25 : Math.max(0, 1 - k / 1.2)
      const r = waiting ? 70 + Math.sin(t * 3) * 10 : 70 + k * 900
      ctx.globalAlpha = pulse
      ctx.drawImage(this.glow, cx - r, cy - r, r * 2, r * 2)
      ctx.globalAlpha = 1
    }
    ctx.globalCompositeOperation = 'source-over'
  }
}
