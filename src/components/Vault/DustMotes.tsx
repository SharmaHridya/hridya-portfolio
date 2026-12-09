import type { MotionValue } from 'framer-motion'
import { useEffect, useRef } from 'react'

type Props = {
  x: MotionValue<number>
  y: MotionValue<number>
  radius: MotionValue<number>
}

type Mote = { x: number; y: number; r: number; vy: number; drift: number; phase: number; base: number }

/** Dust drifting up through the torchlight: barely there in the dark, bright inside the light. */
export function DustMotes({ x, y, radius }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let w = 0
    let h = 0
    let motes: Mote[] = []
    let raf = 0
    let visible = true

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(140, (w * h) / 9000))
      motes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.8,
        vy: 0.08 + Math.random() * 0.35,
        drift: 0.2 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        base: 0.25 + Math.random() * 0.75,
      }))
    }

    const frame = (t: number) => {
      raf = 0
      if (!visible) return
      ctx.clearRect(0, 0, w, h)
      const tx = x.get()
      const ty = y.get()
      const tr = Math.max(radius.get(), 1)
      for (const m of motes) {
        m.y -= m.vy
        m.x += Math.sin(t / 1600 + m.phase) * m.drift * 0.3
        if (m.y < -4) {
          m.y = h + 4
          m.x = Math.random() * w
        }
        const light = Math.max(0, 1 - Math.hypot(m.x - tx, m.y - ty) / (tr * 0.9))
        const alpha = m.base * (0.06 + 0.9 * light * light)
        if (alpha < 0.02) continue
        ctx.beginPath()
        ctx.fillStyle = `rgba(255, 214, 150, ${alpha})`
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(frame)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    // Only animate while the vault is on screen.
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(frame)
    })
    io.observe(canvas)
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [x, y, radius])

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" aria-hidden />
}
