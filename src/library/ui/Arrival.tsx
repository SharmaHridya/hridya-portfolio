import { useEffect, useRef, useState } from 'react'
import { approach, MIST, push } from '../approach'
import { prefersReducedMotion, useLibrary } from '../store'
import { arrivalProgress } from './arrivalProgress'
import { BEATS, createGlass, type GlassMessage } from './glass'
import { write } from './handwriting'

// The opening, shown while the 3D library loads: a cold evening at the garden gate, as a still taken from the very spot
// the visitor will be standing. The view mists over like a window and her name is written in the mist with a finger. By
// then the real garden is behind the picture, and the rest is the visitor's: as they scroll (or swipe, or drag) the
// letters melt open, the gate swings and they walk in at their own pace, backwards if they like. A click shows them the
// way. The glass is drawn in glass.ts, the walk itself is in camera/Entrance.tsx, and approach.ts is what they share.

const MIN_SHOW = 5700 // ms: the name written, with a beat to read it
const TALL = '(max-aspect-ratio: 17/20)'
const STILL = { wide: '/media/library/gate-wide.webp', tall: '/media/library/gate-tall.webp' }
const WALK_PX = 2600 // of scrolling, from the glass to the door
const IDLE = 3500 // ms of standing still before a word of encouragement

const isTouch = () => window.matchMedia('(pointer: coarse)').matches
/** Somewhere a swipe already means something else. A button isn't: thumbs start on them all the time. */
const scrolls = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, .lib-scroll, [role="dialog"]')
/** Somewhere a press or a scroll already means something else. */
const taken = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('button, a, input, textarea, select, .lib-scroll, [role="dialog"]')

/** Older iPhones have canvases for workers, but without the graphics card. */
function workerCanDraw() {
  try {
    return !!new OffscreenCanvas(1, 1).getContext('webgl2')
  } catch {
    return false
  }
}

/** The glass's canvas, drawn by a worker where the browser allows it and here where it doesn't. */
function startGlass(host: HTMLElement) {
  const canvas = document.createElement('canvas')
  canvas.className = 'absolute inset-0 size-full'
  host.append(canvas)
  if (typeof Worker !== 'undefined' && 'transferControlToOffscreen' in canvas && workerCanDraw()) {
    const worker = new Worker(new URL('./glass.worker.ts', import.meta.url), { type: 'module' })
    const off = canvas.transferControlToOffscreen()
    worker.postMessage({ canvas: off } satisfies GlassMessage, [off])
    return {
      send: (m: GlassMessage) => worker.postMessage(m),
      stop() {
        worker.terminate()
        canvas.remove()
      },
    }
  }
  const glass = createGlass(canvas)
  let raf = 0
  const loop = () => {
    glass.frame(performance.now())
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  return {
    send: (m: GlassMessage) => void glass.tell(m),
    stop() {
      cancelAnimationFrame(raf)
      canvas.remove()
    },
  }
}

type Phase = 'writing' | 'ready' | 'leaving' | 'gone'
type Hint = 'start' | 'idle' | 'loading' | 'none'

export function Arrival() {
  const arrive = useLibrary((s) => s.arrive)
  const skip = useLibrary((s) => s.skipIntro)
  const skipped = useLibrary((s) => s.skipped)
  const [phase, setPhase] = useState<Phase>('writing')
  const [hint, setHint] = useState<Hint>('none')
  const [cut, setCut] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const [still] = useState(prefersReducedMotion)

  useEffect(() => {
    let raf = 0
    let at = 0 // ms into the story
    let rate = 1
    let last = 0
    let moved = 0 // when the visitor last got anywhere
    // While the library is still on its way the mist can already be cleared, over a picture of the garden, and any steps
    // beyond that are kept for when the gate can open.
    let wiping = 0 // how far they have asked for it to clear, 0..1
    let wiped = 0
    let kept = 0
    let asked = false // to be shown the way
    let shown = 0 // of the loading, 0..100
    let now: Phase = 'writing'
    let gone = 0
    const glass = !still && host.current ? startGlass(host.current) : null
    Object.assign(approach, { to: 0, at: 0, speed: 0, led: false, through: false })
    const enter = (p: Phase) => setPhase((now = p))
    /** The walk is the visitor's to make. */
    const walking = () => {
      const s = useLibrary.getState()
      return now === 'ready' && !approach.through && !s.skipped && !s.zone && !s.indexOpen && !s.helpOpen
    }

    const layout = () => {
      const [w, h] = [window.innerWidth, window.innerHeight]
      const writing = write(w < 640 || w < h * 0.8 ? ['Hridya', 'Sharma'] : ['Hridya Sharma'], w, h)
      glass?.send({ layout: { w, h, dpr: Math.min(window.devicePixelRatio || 1, 2), writing } })
    }
    /** Moves them along: up the path, or before that is there, through the mist. */
    const move = (by: number) => {
      if (walking()) push(by)
      else if (now === 'writing' && !still) {
        if (by > 0) hurry()
        const over = wiping + by / MIST - 1
        wiping = Math.min(1, Math.max(0, wiping + by / MIST))
        kept = Math.min(0.3, Math.max(0, kept + (over > 0 ? Math.min(by, over * MIST) : Math.min(0, by))))
        if (by < 0) asked = false
        root.current?.style.setProperty('--lean', kept.toFixed(3))
      }
    }
    const hurry = () => {
      if (rate > 1) return
      rate = 4
      glass?.send({ hurry: true })
    }
    const onWheel = (e: WheelEvent) => {
      if (taken(e)) return
      const dy = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1)
      move(Math.max(-160, Math.min(160, dy)) / WALK_PX)
    }
    // Swiping up or dragging up is the same as scrolling, and carries on a little when let go.
    let grip: { id: number; y: number; from: number; at: number; v: number } | null = null
    let dragged = false
    const onDown = (e: PointerEvent) => {
      dragged = false
      grip = (e.pointerType === 'mouse' ? taken(e) : scrolls(e)) ? null : { id: e.pointerId, y: e.clientY, from: e.clientY, at: e.timeStamp, v: 0 }
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        approach.look.x = (e.clientX / window.innerWidth) * 2 - 1
        approach.look.y = 1 - (e.clientY / window.innerHeight) * 2
      }
      if (!grip || grip.id !== e.pointerId) return
      if (!dragged && Math.abs(e.clientY - grip.from) < 8) return
      dragged = true
      const dy = grip.y - e.clientY
      grip.v = grip.v * 0.6 + (dy / Math.max(1, e.timeStamp - grip.at)) * 0.4
      grip.y = e.clientY
      grip.at = e.timeStamp
      move(dy / (window.innerHeight * 1.5))
    }
    const onUp = (e: PointerEvent) => {
      if (grip && dragged && walking() && e.timeStamp - grip.at < 80) push((grip.v * 160) / (window.innerHeight * 1.5))
      grip = null
    }
    // The browser would take a swipe for itself (to scroll, or to reload the page) and stop telling us about it.
    const onTouch = (e: TouchEvent) => {
      if (grip && e.cancelable) e.preventDefault()
    }
    /** A click finishes the writing; the next one asks to be shown the way. */
    const go = () => {
      if (now === 'writing') {
        if (rate > 1 || at > BEATS.written - 250) {
          asked = true
          wiping = 1
        }
        hurry()
      }
      else if (walking()) approach.led = true
    }
    const onClick = (e: MouseEvent) => {
      if (!dragged && !taken(e)) go()
    }
    const onKey = (e: KeyboardEvent) => {
      if (taken(e)) return
      if (e.key === 'Enter' || e.key === ' ') go()
      else if (walking() && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'w', 's'].includes(e.key)) push(['ArrowDown', 'PageDown', 'w'].includes(e.key) ? 0.08 : -0.08)
    }
    const ears = new AbortController()
    const opts = { passive: true, signal: ears.signal }
    if (glass) {
      window.addEventListener('resize', layout, opts)
      window.addEventListener('wheel', onWheel, opts)
      window.addEventListener('pointerdown', onDown, opts)
      window.addEventListener('pointermove', onMove, opts)
      window.addEventListener('pointerup', onUp, opts)
      window.addEventListener('pointercancel', onUp, opts)
      window.addEventListener('touchmove', onTouch, { passive: false, signal: ears.signal })
      window.addEventListener('click', onClick, opts)
      window.addEventListener('keydown', onKey, opts)
      layout()
      glass.send({ scene: new URL(window.matchMedia(TALL).matches ? STILL.tall : STILL.wide, location.href).href })
    }

    let began = 0
    const t0 = (t: number) => t - (began ||= t)
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      const s = useLibrary.getState()
      const dt = last ? t - last : 0
      last = t
      if (now === 'writing') {
        at += dt * rate
        // It gives a little under the first swipe, and the rest of the way once her name is there to be read.
        const to = at > BEATS.written + 1200 ? wiping : Math.min(wiping, 0.13)
        wiped += (to - wiped) * (1 - Math.exp(-dt / (asked ? 700 : 160)))
        if (Math.abs(to - wiped) < 0.002) wiped = to
        const open = wiped * wiped * (3 - 2 * wiped)
        if (glass && at > BEATS.breath) {
          glass.send({ open, live: false, look: [approach.look.x, approach.look.y] })
          root.current?.style.setProperty('--open', open.toFixed(3))
        }
        // The count is of files, and one is far bigger than the rest: time fills in what it can't tell.
        const share = s.navReady ? 1 : arrivalProgress.value * 0.55 + 0.42 * (1 - Math.exp(-t0(t) / 9000))
        const next = Math.max(shown, Math.floor(share * 100))
        if (next !== shown) root.current?.style.setProperty('--share', `'${(shown = next)}%'`)
        setHint(s.indexOpen || at < BEATS.written ? 'none' : wiped > 0.85 ? 'loading' : wiping > 0.5 ? 'none' : 'start')
      }
      // Someone who already chose where to go (a project link, the index, past all this) is taken there, with no story
      // and no walk.
      const chosen = !!s.zone || s.skipped || (s.indexOpen && now === 'writing')
      if ((now === 'writing' || now === 'ready') && s.navReady && (still || chosen)) {
        setCut(now === 'ready')
        enter('leaving')
        gone = t + 700
        arrive()
      } else if (now === 'writing' && s.navReady && at > MIN_SHOW) {
        enter('ready')
        moved = t
        arrive()
        if (kept) push(kept)
        if (asked) approach.led = true
      }
      if (now === 'ready') {
        if (Math.abs(approach.speed) > 0.004 || approach.led || !walking()) moved = t
        const k = Math.min(1, approach.at / MIST)
        const open = Math.max(k * k * (3 - 2 * k), wiped * wiped * (3 - 2 * wiped))
        glass?.send({ open, live: true, look: [approach.look.x, approach.look.y] })
        root.current?.style.setProperty('--open', open.toFixed(3))
        setHint(!walking() ? 'none' : approach.at < 0.02 && wiped < 0.3 && !approach.led ? 'start' : t - moved > IDLE ? 'idle' : 'none')
        if (s.entry === 'inside') enter('gone')
      }
      if (now === 'leaving' && t > gone) enter('gone')
      if (now === 'gone') cancelAnimationFrame(raf)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      glass?.stop()
      ears.abort()
    }
  }, [arrive, still])

  if (phase === 'gone') return null
  const touch = isTouch()
  return (
    <div ref={root} className="lib-arrival" data-phase={phase}>
      <div className="lib-arrival-scene" aria-hidden>
        <picture>
          <source media={TALL} srcSet={STILL.tall} />
          <img src={STILL.wide} alt="" fetchPriority="high" className="lib-arrival-still" />
        </picture>
      </div>
      <div ref={host} aria-hidden />
      {still && <p className="lib-title lib-arrival-name">Hridya Sharma</p>}
      <p role="status" className="sr-only">
        {phase === 'writing' ? 'Opening the library. Press Escape to skip the introduction.' : still ? '' : 'The library is open. Press Enter to be shown in, the down arrow to walk, or Escape to skip.'}
      </p>
      {!still && (
        <div className="lib-arrival-hints" aria-hidden>
          <p data-show={hint === 'start'}>
            <i />
            {touch ? 'Swipe up to walk in, or tap and be shown the way' : 'Scroll to walk in, or click and be shown the way'}
          </p>
          <p data-show={hint === 'loading'} data-out className="lib-arrival-share">
            Unlocking the gate…
          </p>
          <p data-show={hint === 'idle'} data-out>
            {touch ? 'Keep swiping, the door is just ahead' : 'Keep scrolling, the door is just ahead'}
          </p>
        </div>
      )}
      {!still && (phase === 'writing' || phase === 'ready') && (
        <button type="button" className="lib-skip" disabled={skipped} onClick={skip}>
          {skipped ? <span className="lib-arrival-share">Opening the doors…</span> : 'Skip intro'}
          {!skipped && <span aria-hidden>→</span>}
        </button>
      )}
      {cut && <div className="lib-arrival-cut" />}
    </div>
  )
}
