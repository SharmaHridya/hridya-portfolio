import { useEffect, useRef } from 'react'
import { prefersReducedMotion, useLibrary } from '../store'

// The large words over the room. Each letter rises in; when the words change, the old ones break into gold dust that
// blows away while the next are arriving.

const BLOW = 900 // ms
const COLOURS = ['#f6e6bd', '#e3c48a', '#bd8f4f']
type Grain = { x: number; y: number; vx: number; vy: number; delay: number; size: number; colour: number }

/** Grains covering the letters currently on screen. */
function grainsFrom(root: HTMLElement): Grain[] {
  const letters = [...root.querySelectorAll<HTMLElement>('[data-ch]')]
  const box = root.getBoundingClientRect()
  if (!letters.length || box.width < 2 || getComputedStyle(root).visibility === 'hidden') return []
  const c = document.createElement('canvas')
  const pad = 20
  c.width = Math.ceil(box.width) + pad * 2
  c.height = Math.ceil(box.height) + pad * 2
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return []
  const style = getComputedStyle(letters[0])
  g.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  g.textBaseline = 'middle'
  for (const el of letters) {
    const r = el.getBoundingClientRect()
    g.fillText(el.dataset.ch!, r.left - box.left + pad, r.top - box.top + r.height / 2 + pad)
  }
  const data = g.getImageData(0, 0, c.width, c.height).data
  const out: Grain[] = []
  const step = 3
  for (let y = 0; y < c.height; y += step)
    for (let x = 0; x < c.width; x += step) {
      if (data[(y * c.width + x) * 4 + 3] < 120) continue
      const sweep = x / c.width
      out.push({
        x: x + box.left - pad + Math.random() * step,
        y: y + box.top - pad + Math.random() * step,
        vx: 60 + Math.random() * 260,
        vy: -30 - Math.random() * 190,
        delay: sweep * 0.28 + Math.random() * 0.1,
        size: 1 + Math.random() * 1.7,
        colour: Math.floor(Math.random() ** 1.4 * COLOURS.length),
      })
    }
  // Plenty for the effect; more would only cost frames.
  const limit = 5200
  return out.length > limit ? out.filter(() => Math.random() < limit / out.length) : out
}

export function DustHeadline({ id, text }: { id: string | null; text: string }) {
  const words = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (prefersReducedMotion()) return
    let raf = 0
    const blow = () => {
      const el = canvas.current
      const g = el?.getContext('2d')
      if (!el || !g || !words.current) return
      const grains = grainsFrom(words.current)
      if (!grains.length) return
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const w = window.innerWidth
      const h = window.innerHeight
      el.width = w * dpr
      el.height = h * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const start = performance.now()
      cancelAnimationFrame(raf)
      const frame = (now: number) => {
        const t = (now - start) / BLOW
        g.clearRect(0, 0, w, h)
        if (t >= 1) return
        for (let c = 0; c < COLOURS.length; c++) {
          g.fillStyle = COLOURS[c]
          for (const d of grains) {
            if (d.colour !== c) continue
            const k = Math.min(1, Math.max(0, (t - d.delay) / 0.6))
            if (k >= 1) continue
            const e = k * k
            const s = d.size * (1 - e)
            g.fillRect(d.x + d.vx * e + Math.sin(k * 6 + d.x) * 6 * k, d.y + d.vy * e, s, s)
          }
        }
        raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)
    }
    // The store changes before React repaints, so the old words are still there to be measured.
    const key = (s: ReturnType<typeof useLibrary.getState>) => `${s.zone}|${s.touring}|${s.stop}|${s.greeting === 'approaching'}`
    const stop = useLibrary.subscribe((s, prev) => {
      if (key(s) !== key(prev)) blow()
    })
    return () => {
      stop()
      cancelAnimationFrame(raf)
    }
  }, [])

  let n = 0
  return (
    <>
      <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 size-full" />
      <div ref={words} aria-hidden className="w-fit">
        {id && (
          <p key={id} className="lib-title">
            {text.split(' ').map((word, w) => (
              <span key={w} className="lib-headline-word">
                {[...word].map((ch, i) => (
                  <span key={i} data-ch={ch} style={{ animationDelay: `${120 + n++ * 24}ms` }}>
                    {ch}
                  </span>
                ))}
              </span>
            ))}
          </p>
        )}
      </div>
    </>
  )
}
