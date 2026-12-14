import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { MLP, type Point } from '../../lib/mlp'

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export type TrainerStats = { epoch: number; loss: number; acc: number; training: boolean }

/** How many epochs to train after each change before the network rests (so an idle page costs nothing). */
const BUDGET = 1400
const STEPS_PER_FRAME = 4

/**
 * Owns a network and its training points, and trains it in animation frames while it's on screen.
 * Listeners (the canvas, the network diagram) are called after every batch of steps.
 */
export function useTrainer(initial: { sizes: number[]; points: Point[]; lr?: number }) {
  const netRef = useRef<MLP>(new MLP(initial.sizes))
  const pointsRef = useRef<Point[]>(initial.points)
  const lrRef = useRef(initial.lr ?? 0.03)
  const until = useRef(BUDGET)
  const visible = useRef(false)
  const raf = useRef(0)
  const listeners = useRef(new Set<() => void>())
  const [stats, setStats] = useState<TrainerStats>({ epoch: 0, loss: NaN, acc: NaN, training: true })
  const frame = useRef(0)
  const tickRef = useRef<() => void>(() => {})

  const notify = useCallback(() => listeners.current.forEach((l) => l()), [])
  const report = useCallback(() => {
    const net = netRef.current
    setStats({ epoch: net.epoch, loss: net.loss, acc: net.accuracy(pointsRef.current), training: net.epoch < until.current })
  }, [])

  const tick = useCallback(() => {
    raf.current = 0
    const net = netRef.current
    if (!visible.current || net.epoch >= until.current) {
      report()
      return
    }
    for (let i = 0; i < STEPS_PER_FRAME; i++) net.step(pointsRef.current, lrRef.current)
    notify()
    if (++frame.current % 6 === 0) report()
    raf.current = requestAnimationFrame(tickRef.current)
  }, [notify, report])
  useEffect(() => {
    tickRef.current = tick
  }, [tick])

  /** Train again after a change. With reduced motion, train to the end at once and draw the result. */
  const wake = useCallback(() => {
    until.current = netRef.current.epoch + BUDGET
    if (reducedMotion()) {
      const net = netRef.current
      while (net.epoch < until.current) net.step(pointsRef.current, lrRef.current)
      notify()
      report()
      return
    }
    if (!raf.current && visible.current) raf.current = requestAnimationFrame(tick)
  }, [tick, notify, report])

  const setVisible = useCallback(
    (v: boolean) => {
      visible.current = v
      if (v && netRef.current.epoch < until.current && !raf.current) {
        if (reducedMotion()) wake()
        else raf.current = requestAnimationFrame(tick)
      }
    },
    [tick, wake],
  )

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const subscribe = useCallback((fn: () => void) => {
    listeners.current.add(fn)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])
  const addPoint = useCallback(
    (p: Point) => {
      pointsRef.current = [...pointsRef.current, p]
      notify()
      wake()
    },
    [notify, wake],
  )
  const reset = useCallback(
    (next: { sizes?: number[]; points?: Point[]; lr?: number; seed?: number }) => {
      if (next.points) pointsRef.current = next.points
      if (next.lr !== undefined) lrRef.current = next.lr
      netRef.current = new MLP(next.sizes ?? netRef.current.sizes, next.seed ?? 7)
      notify()
      wake()
    },
    [notify, wake],
  )
  const setLr = useCallback(
    (lr: number) => {
      lrRef.current = lr
      wake()
    },
    [wake],
  )

  return { netRef, pointsRef, stats, subscribe, setVisible, addPoint, reset, setLr }
}

export type Trainer = ReturnType<typeof useTrainer>

/** Marching squares over the grid of probabilities: the 0.5 contour as line segments. */
function contour(vals: Float32Array, cols: number, rows: number) {
  const segs: number[] = []
  const at = (c: number, r: number) => vals[r * cols + c] - 0.5
  const lerp = (a: number, b: number) => a / (a - b)
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const a = at(c, r)
      const b = at(c + 1, r)
      const d = at(c, r + 1)
      const e = at(c + 1, r + 1)
      const pts: number[] = []
      if (a > 0 !== b > 0) pts.push(c + lerp(a, b), r)
      if (b > 0 !== e > 0) pts.push(c + 1, r + lerp(b, e))
      if (d > 0 !== e > 0) pts.push(c + lerp(d, e), r + 1)
      if (a > 0 !== d > 0) pts.push(c, r + lerp(a, d))
      if (pts.length >= 4) segs.push(pts[0], pts[1], pts[2], pts[3])
      if (pts.length === 8) segs.push(pts[4], pts[5], pts[6], pts[7])
    }
  return segs
}

const INK = [231, 228, 219]
const ACC = [213, 229, 138]

/**
 * The decision field: a dot matrix of the network's prediction over the plane, the 0.5 boundary as a line, and
 * the training points. Click to add a point of the chosen class (shift-click for the other one).
 */
export function FieldCanvas({
  trainer,
  place,
  className = '',
  cell = 14,
  label,
  onHover,
}: {
  trainer: Trainer
  place: 0 | 1
  className?: string
  cell?: number
  label: string
  onHover?: (p: number | null) => void
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const geom = useRef({ w: 0, h: 0, s: 1, dpr: 1 })
  const { subscribe, setVisible, netRef, pointsRef, addPoint } = trainer

  const draw = useCallback(() => {
    const cv = canvas.current
    const ctx = cv?.getContext('2d')
    if (!cv || !ctx) return
    const { w, h, s, dpr } = geom.current
    if (!w) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const net = netRef.current
    const cols = Math.ceil(w / cell) + 1
    const rows = Math.ceil(h / cell) + 1
    const vals = new Float32Array(cols * rows)
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const p = net.predict((c * cell - w / 2) / s, -(r * cell - h / 2) / s)
        vals[r * cols + c] = p
        const k = Math.abs(p - 0.5) * 2
        const col = p > 0.5 ? ACC : INK
        const size = 1 + k * 2.2
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${p > 0.5 ? 0.1 + k * 0.5 : 0.06 + k * 0.22})`
        ctx.fillRect(c * cell - size / 2, r * cell - size / 2, size, size)
      }
    const segs = contour(vals, cols, rows)
    ctx.strokeStyle = 'rgba(213,229,138,0.9)'
    ctx.lineWidth = 1.25
    ctx.beginPath()
    for (let i = 0; i < segs.length; i += 4) {
      ctx.moveTo(segs[i] * cell, segs[i + 1] * cell)
      ctx.lineTo(segs[i + 2] * cell, segs[i + 3] * cell)
    }
    ctx.stroke()
    for (const p of pointsRef.current) {
      ctx.beginPath()
      ctx.arc(w / 2 + p.x * s, h / 2 - p.y * s, 4, 0, Math.PI * 2)
      ctx.lineWidth = 1.5
      if (p.c === 1) {
        ctx.fillStyle = 'rgb(213,229,138)'
        ctx.strokeStyle = '#151618'
      } else {
        ctx.fillStyle = '#151618'
        ctx.strokeStyle = 'rgb(231,228,219)'
      }
      ctx.fill()
      ctx.stroke()
    }
  }, [cell, netRef, pointsRef])

  useEffect(() => {
    const el = wrap.current
    const cv = canvas.current
    if (!el || !cv) return
    const resize = () => {
      const r = el.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      cv.width = Math.round(r.width * dpr)
      cv.height = Math.round(r.height * dpr)
      geom.current = { w: r.width, h: r.height, s: Math.min(r.width, r.height) / 2.3, dpr }
      draw()
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    io.observe(el)
    const off = subscribe(draw)
    return () => {
      ro.disconnect()
      io.disconnect()
      off()
    }
  }, [draw, subscribe, setVisible])

  const toData = (e: ReactPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const { w, h, s } = geom.current
    return { x: (e.clientX - r.left - w / 2) / s, y: -(e.clientY - r.top - h / 2) / s }
  }

  return (
    <div
      ref={wrap}
      className={`relative cursor-crosshair touch-manipulation ${className}`}
      onPointerUp={(e) => {
        if (e.button > 0) return
        addPoint({ ...toData(e), c: e.shiftKey ? ((1 - place) as 0 | 1) : place })
      }}
      onPointerMove={(e) => {
        if (!onHover) return
        const d = toData(e)
        onHover(netRef.current.predict(d.x, d.y))
      }}
      onPointerLeave={() => onHover?.(null)}
      role="img"
      aria-label={label}
    >
      <canvas ref={canvas} className="absolute inset-0 size-full" aria-hidden />
    </div>
  )
}
