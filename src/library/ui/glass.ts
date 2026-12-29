import { createPane } from './glassPane'
import type { Writing } from './handwriting'

// The opening's window pane, over a still of the garden: snow falls outside, warm breath mists the
// glass, a finger writes in the mist and water runs from the letters. Then, as the visitor scrolls, the letters melt open
// and the pane slides past them until there is no mist left. Where it is gone the canvas is clear and what is behind shows
// through. The mist is painted here and put on screen by glassPane.ts. It has no DOM of its own, so it can run in a worker (glass.worker.ts) and stay smooth while the main thread is
// busy unpacking the library.

export type Layout = { w: number; h: number; dpr: number; writing: Writing }
export type GlassMessage = { layout: Layout } | { scene: string } | { hurry: true } | { open: number; look: [x: number, y: number] } | { canvas: OffscreenCanvas }

/** The story, in ms from the first frame. */
export const BEATS = { breath: 900, misted: 2300, write: 2100, written: 5000 }
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type Sheet = HTMLCanvasElement | OffscreenCanvas
type Drip = { x: number; y: number; r: number; left: number; wait: number; s: number }

const DRIPS = 14
const SHARP = 1.5 // mist is soft: more pixels than this cost time and show nothing

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n)
const inOut = (k: number) => k * k * (3 - 2 * k)

function blank(w: number, h: number): [Sheet, Ctx] {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  return [c, c.getContext('2d') as Ctx]
}

/** Three passes of a box blur, which together are as good as a true one. Only ever used on a thumbnail. */
function blur(d: ImageData, r: number) {
  const { width: w, height: h, data } = d
  const line = new Float32Array(Math.max(w, h))
  const pass = (n: number, count: number, step: number, jump: number) => {
    for (let l = 0; l < count; l++)
      for (let c = 0; c < 3; c++) {
        const at = (i: number) => l * jump + Math.min(n - 1, Math.max(0, i)) * step + c
        let sum = 0
        for (let i = -r; i <= r; i++) sum += data[at(i)]
        for (let i = 0; i < n; i++) {
          line[i] = sum / (r * 2 + 1)
          sum += data[at(i + r + 1)] - data[at(i - r)]
        }
        for (let i = 0; i < n; i++) data[l * jump + i * step + c] = line[i]
      }
  }
  for (let i = 0; i < 3; i++) {
    pass(w, h, 4, w * 4)
    pass(h, w, w * 4, 4)
  }
}

export function createGlass(canvas: Sheet) {
  const pane = createPane(canvas)
  let l: Layout | null = null
  let scene: ImageBitmap | null = null
  let mist: Ctx | null = null
  let drawn: number[] = [] // per stroke, how many of its points have been written
  let stale = false // the mist has changed since it was last sent to the screen
  let since = 0 // frames ago
  let t = 0 // ms into the story
  let rate = 1
  let last = 0
  let open = -1 // how far the mist has cleared, 0..1; below 0 until the live garden is behind the glass
  let outside = 1 // how much of the snow is still ours to draw
  const look = { x: 0, y: 0, tx: 0, ty: 0 }
  let drips: Drip[] = []

  /** A fresh pane of mist: the garden seen through it as soft blots of light, and the fine beads it is made of. */
  const breathe = () => {
    if (!l) return
    const { w, h } = l
    const k = l.dpr
    const [, m] = blank(Math.round(w * k), Math.round(h * k))
    m.scale(k, k)
    m.fillStyle = '#4d6482'
    m.fillRect(0, 0, w, h)
    let glow: [Sheet, Ctx] | null = null
    if (scene) {
      const sw = Math.max(24, Math.round(w / 9))
      const sh = Math.max(24, Math.round(h / 9))
      const [small, sg] = blank(sw, sh)
      const wide = (scene.width / scene.height) * sh
      sg.drawImage(scene, (sw - wide) / 2, 0, wide, sh)
      const d = sg.getImageData(0, 0, sw, sh)
      // Lamplight is lifted out into a layer of its own, to glow through the mist instead of greying with it.
      glow = blank(sw, sh)
      const lamps = glow[1].createImageData(sw, sh)
      for (let i = 0; i < d.data.length; i += 4) {
        const warm = clamp01((d.data[i] - d.data[i + 2] - 35) / 80)
        lamps.data.set([255 * warm, 138 * warm, 48 * warm, 255], i)
      }
      blur(lamps, 3)
      glow[1].putImageData(lamps, 0, 0)
      blur(d, 3)
      sg.putImageData(d, 0, 0)
      m.imageSmoothingEnabled = true
      m.imageSmoothingQuality = 'high'
      m.drawImage(small, 0, 0, w, h)
    }
    const wash = m.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, 'rgba(92,122,164,0.5)')
    wash.addColorStop(0.55, 'rgba(122,150,188,0.5)')
    wash.addColorStop(1, 'rgba(158,182,212,0.62)')
    m.fillStyle = wash
    m.fillRect(0, 0, w, h)
    if (glow) {
      m.globalCompositeOperation = 'screen'
      m.drawImage(glow[0], 0, 0, w, h)
      m.globalAlpha = 0.7
      m.drawImage(glow[0], -w * 0.05, -h * 0.05, w * 1.1, h * 1.1)
      m.globalAlpha = 1
      m.globalCompositeOperation = 'source-over'
    }
    // Thicker, whiter mist creeping in from the frame.
    const rim = m.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.35, w / 2, h * 0.46, Math.hypot(w, h) * 0.56)
    rim.addColorStop(0, 'rgba(214,228,243,0)')
    rim.addColorStop(1, 'rgba(190,210,234,0.5)')
    m.fillStyle = rim
    m.fillRect(0, 0, w, h)
    const fine = Math.round((w * h) / 190)
    for (let i = 0; i < fine; i++) {
      m.fillStyle = i % 3 ? 'rgba(236,244,252,0.16)' : 'rgba(40,62,92,0.13)'
      const r = 0.5 + Math.random() * 1.1
      m.fillRect(Math.random() * w, Math.random() * h, r, r)
    }
    for (let i = 0; i < fine / 28; i++) bead(m, Math.random() * w, Math.random() * h, 0.7 + Math.random() ** 3 * 2.4, 0.4)
    mist = m
    drawn = Array(l.writing.strokes.length / 4).fill(0)
    drips = []
    stale = true
  }

  /** A drop sitting on the glass: the world upside down in it, so dark above and light below, with a glint. */
  const bead = (c: Ctx, x: number, y: number, r: number, alpha: number) => {
    c.globalAlpha = alpha
    c.fillStyle = 'rgba(24,40,66,0.7)'
    c.beginPath()
    c.ellipse(x, y, r, r * 1.15, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = 'rgba(214,230,246,0.75)'
    c.beginPath()
    c.ellipse(x, y + r * 0.45, r * 0.62, r * 0.5, 0, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(x - r * 0.35, y - r * 0.45, Math.max(0.35, r * 0.2), 0, Math.PI * 2)
    c.fill()
    c.globalAlpha = 1
  }

  /** Clears the mist along a line. What is pushed aside gathers as a paler edge. */
  const rub = (path: (c: Ctx) => void, width: number, edge = 0.2) => {
    if (!mist) return
    stale = true
    mist.lineCap = mist.lineJoin = 'round'
    mist.beginPath()
    path(mist)
    if (edge) {
      mist.globalCompositeOperation = 'source-atop'
      mist.strokeStyle = `rgba(238,246,253,${edge})`
      mist.lineWidth = width * 1.26 + 1
      mist.stroke()
    }
    mist.globalCompositeOperation = 'destination-out'
    mist.strokeStyle = '#000'
    mist.lineWidth = width
    mist.stroke()
    mist.globalCompositeOperation = 'source-over'
  }

  const drip = (x: number, y: number, chance: number) => {
    if (!l || drips.length >= DRIPS || Math.random() > chance) return
    // The words beneath the name stay dry.
    const { bottom, finger } = l.writing
    const above = y < bottom && Math.abs(x - l.w / 2) < Math.max(210, l.w * 0.16)
    const reach = l.h * (0.05 + Math.random() ** 2 * 0.3)
    drips.push({ x, y, r: finger * (0.13 + Math.random() * 0.1), left: above ? Math.min(reach, bottom - y - 10) : reach, wait: 0.15 + Math.random() * 1.1, s: Math.random() * 50 })
  }

  const write = (t: number) => {
    if (!l) return
    const { points, strokes, finger } = l.writing
    const k = (t - BEATS.write) / (BEATS.written - BEATS.write)
    for (let i = 0; i < drawn.length; i++) {
      const [first, count, at, span] = strokes.subarray(i * 4, i * 4 + 4)
      if (drawn[i] >= count || k <= at) continue
      const to = Math.max(1, Math.round(inOut(clamp01((k - at) / span)) * count))
      if (to <= drawn[i]) continue
      const from = Math.max(0, drawn[i] - 1)
      rub((c) => {
        c.moveTo(points[(first + from) * 2], points[(first + from) * 2 + 1])
        for (let p = from; p < to; p++) c.lineTo(points[(first + p) * 2], points[(first + p) * 2 + 1])
      }, finger)
      drawn[i] = to
      if (to < count) continue
      // Water gathers at the lowest point of a finished stroke, and sometimes runs.
      let low = first
      for (let p = first; p < first + count; p++) if (points[p * 2 + 1] > points[low * 2 + 1]) low = p
      // Not from an upper line, though: it would run through the one below.
      if (points[low * 2 + 1] > l.writing.foot - finger) drip(points[low * 2], points[low * 2 + 1] + finger * 0.35, 0.55)
    }
  }

  const run = (t: number, dt: number) => {
    for (const d of drips) {
      if (d.wait > 0) {
        d.wait -= dt
        continue
      }
      if (d.left <= 0) continue
      // Drops stick, swell and slip.
      const pace = Math.max(0, Math.sin(t * 0.0021 + d.s) + 0.55) ** 2 * l!.h * 0.09
      const y = Math.min(d.left, pace * dt)
      const x = Math.sin(d.y * 0.045 + d.s) * 0.35 * Math.min(1, y)
      rub((c) => {
        c.moveTo(d.x, d.y)
        c.lineTo(d.x + x, d.y + y + 0.01)
      }, d.r * 1.5, 0.12)
      d.x += x
      d.y += y
      d.left -= y
    }
  }

  return {
    async tell(m: GlassMessage) {
      if ('layout' in m) {
        l = { ...m.layout, dpr: Math.min(m.layout.dpr, SHARP) }
        pane?.lay(l.w, l.h, l.dpr, l.writing)
        breathe()
      } else if ('scene' in m) {
        // The garden as the visitor will see it, to be blurred by the mist. Without it the mist is plain.
        const image = await fetch(m.scene).then((r) => r.blob()).then(createImageBitmap).catch(() => null)
        if (!image) return
        scene = image
        breathe()
      } else if ('hurry' in m) rate = 3.5
      else if ('open' in m) {
        // The live garden is behind the glass, and this much of the mist has cleared.
        open = m.open
        look.tx = m.look[0]
        look.ty = m.look[1]
      }
    },
    frame(now: number) {
      if (!l || !mist || !pane) return
      const passed = last ? now - last : 0
      last = now
      const dt = Math.min(0.05, passed / 1000)
      t += passed * rate
      write(t)
      // Once they are on their way in, nobody is watching the drips.
      if (open <= 0) run(t, dt * rate)
      // After the writing only drips change it, and slowly.
      if (++since > (open < 0 ? 0 : 3) && stale) {
        pane.mist(mist.canvas)
        stale = false
        since = 0
      }
      const { w, h } = l
      const k = Math.max(0, open)
      // The live garden has snow of its own.
      if (open >= 0) outside = Math.max(0, outside - dt * 2)
      // The pane is nearer than the garden: it shifts against it with the pointer, and slides past on the way in.
      look.x += (look.tx - look.x) * (1 - Math.exp(-dt * 4))
      look.y += (look.ty - look.y) * (1 - Math.exp(-dt * 4))
      pane.draw({
        t: now / 1000,
        misted: clamp01((t - BEATS.breath) / (BEATS.misted - BEATS.breath)),
        open: k,
        outside,
        shift: [-look.x * 9 * (1 + k), look.y * 6 * (1 + k)],
        near: 1 + 0.012 * (1 - outside) + k * k * 1.7,
        reach: Math.max(h, w * 0.6) * k ** 1.7,
        drops: drips.flatMap((d) => (d.wait < 0.1 ? [d.x, d.y, d.r] : [])),
      })
    },
  }
}
