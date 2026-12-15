import Lenis from 'lenis'

// Site-wide smooth scrolling (Lenis), the inertia most award-winning sites use.
// Skipped for visitors who ask for reduced motion; everything falls back to native scrolling.
//
// A part of the page can also register "stops" (the cosmos hero does, one per stage). Inside that range
// every wheel, swipe or arrow-key gesture becomes exactly one Lenis glide to the next or previous stop:
// a tiny nudge still moves a whole stage, and a hard flick can't skip one. Past the last stop, ordinary
// smooth scrolling takes over again.

let lenis: Lenis | null = null
const HEADER_OFFSET = -72

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ── Stops ────────────────────────────────────────────────────────────────────

type StopsProvider = () => { stops: number[]; end: number } | null

let stopsFn: StopsProvider | null = null
let stepping = false
let stepTimer = 0
let glideStart = 0
/** A step asked for while a glide was finishing; it runs as soon as that glide lands. */
let queued: 0 | 1 | -1 = 0
let cooling = false
let lastWheel = 0
let lastAbs = 0
let acc = 0

/** Long enough that a stage visibly morphs on the way, short enough that the page never feels heavy. */
const STEP_SECONDS = 1.3
/** Input in the last part of a glide queues the next step instead of being dropped. */
const QUEUE_AFTER = 0.45
/** Wheel events closer together than this belong to the same gesture (including trackpad momentum). */
const GESTURE_GAP_MS = 180
/** Ignore wheel jitter smaller than this before committing to a step. */
const WHEEL_THRESHOLD = 8
const SWIPE_THRESHOLD = 36
/** Moves the moment you scroll (no ease-in lag), then settles gently into the stage. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 2.2)

/** Registers the stops for a part of the page; returns a function that removes them. */
export function setScrollStops(fn: StopsProvider): () => void {
  stopsFn = fn
  return () => {
    if (stopsFn === fn) stopsFn = null
  }
}

/** The stop to glide to from `y` in direction `dir`, or null when this gesture should scroll normally. */
function stepTarget(y: number, dir: 1 | -1): number | null {
  const s = stopsFn?.()
  if (!s || !s.stops.length) return null
  const { stops, end } = s
  const last = stops[stops.length - 1]
  if (y > end + 2) return null // below the stepped range
  if (dir > 0) return y >= last - 2 ? null : (stops.find((v) => v > y + 2) ?? null)
  for (let i = stops.length - 1; i >= 0; i--) if (stops[i] < y - 2) return stops[i]
  return null
}

function glide(target: number) {
  if (!lenis) return
  stepping = true
  cooling = true
  queued = 0
  acc = 0
  glideStart = performance.now()
  window.clearTimeout(stepTimer)
  const done = () => {
    if (!stepping) return
    stepping = false
    window.clearTimeout(stepTimer)
    const dir = queued
    queued = 0
    if (!dir || !lenis) return
    const next = stepTarget(lenis.animatedScroll, dir)
    if (next !== null) glide(next)
  }
  // onComplete can be skipped if something else takes over the scroll, so a timer backs it up.
  stepTimer = window.setTimeout(done, STEP_SECONDS * 1000 + 150)
  lenis.scrollTo(target, { duration: STEP_SECONDS, easing: easeOut, lock: true, force: true, onComplete: done })
}

/** While a glide runs, a fresh request in its later part is remembered rather than dropped. */
function queueIfLate(dir: 1 | -1) {
  if (performance.now() - glideStart > STEP_SECONDS * 1000 * QUEUE_AFTER) queued = dir
}

/** Lenis hands every wheel event here first; returning false keeps Lenis from scrolling it. */
function onVirtualScroll({ deltaY, event }: { deltaY: number; event: WheelEvent | TouchEvent }): boolean {
  if (!stopsFn || !lenis || event.type !== 'wheel') return true
  const dir = Math.sign(deltaY) as 1 | -1 | 0
  if (!dir) return true
  const now = performance.now()
  const abs = Math.abs(deltaY)
  const gap = now - lastWheel
  // Momentum only ever decays. A pause, a delta that grows again, or a steady mouse wheel (equal, large ticks)
  // means a new intent — so the next stage comes without waiting for a trackpad's long momentum tail to end.
  const fresh = gap >= GESTURE_GAP_MS || abs > lastAbs * 1.4 + 3 || (abs >= 40 && abs >= lastAbs)
  lastWheel = now
  lastAbs = abs
  if (stepping) {
    if (fresh) queueIfLate(dir)
    return false
  }
  const target = stepTarget(lenis.animatedScroll, dir)
  if (target === null) return true
  if (fresh) {
    cooling = false
    acc = 0
  }
  // Still the gesture (or its momentum) that started the last step: swallow it.
  if (cooling) return false
  if (Math.sign(acc) !== dir) acc = 0
  acc += deltaY
  if (Math.abs(acc) < WHEEL_THRESHOLD) return false
  glide(target)
  return false
}

function onKeyDown(e: KeyboardEvent) {
  if (!stopsFn || !lenis) return
  const dir = e.key === 'ArrowDown' || e.key === 'PageDown' ? 1 : e.key === 'ArrowUp' || e.key === 'PageUp' ? -1 : 0
  if (!dir || e.altKey || e.ctrlKey || e.metaKey) return
  const el = e.target instanceof Element ? e.target : null
  if (el?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"]')) return
  if (stepping) {
    e.preventDefault()
    if (!e.repeat) queueIfLate(dir)
    return
  }
  const target = stepTarget(lenis.animatedScroll, dir)
  if (target === null) return
  e.preventDefault()
  if (!e.repeat) glide(target)
}

// Lenis leaves touch to the browser, so swipes inside the stepped range are handled here.
let touchY = 0
let touchActive = false
function onTouchStart(e: TouchEvent) {
  touchActive = !!stopsFn && !!lenis && e.touches.length === 1
  touchY = e.touches[0]?.clientY ?? 0
}
function onTouchMove(e: TouchEvent) {
  if (!touchActive || !lenis) return
  const dy = touchY - (e.touches[0]?.clientY ?? touchY)
  const dir = Math.sign(dy) as 1 | -1 | 0
  if (!dir) return
  if (stepping || stepTarget(lenis.animatedScroll, dir) !== null) e.preventDefault()
}
function onTouchEnd(e: TouchEvent) {
  if (!touchActive || !lenis) return
  touchActive = false
  const dy = touchY - (e.changedTouches[0]?.clientY ?? touchY)
  if (Math.abs(dy) < SWIPE_THRESHOLD) return
  if (stepping) return queueIfLate(dy > 0 ? 1 : -1)
  const target = stepTarget(lenis.animatedScroll, dy > 0 ? 1 : -1)
  if (target !== null) glide(target)
}

// ── Lifecycle ────────────────────────────────────────────────────────────────

export function startSmoothScroll(): () => void {
  if (reducedMotion()) return () => {}
  lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 1.15,
    // Let dialogs (the command palette) and their scroll areas scroll natively.
    prevent: (node) => !!node.closest('[role="dialog"]'),
    virtualScroll: onVirtualScroll,
  })
  let raf = 0
  const loop = (time: number) => {
    lenis?.raf(time)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('touchstart', onTouchStart, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: false })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  return () => {
    cancelAnimationFrame(raf)
    window.clearTimeout(stepTimer)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('touchstart', onTouchStart)
    window.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('touchend', onTouchEnd)
    lenis?.destroy()
    lenis = null
  }
}

export function scrollToElement(el: HTMLElement) {
  if (lenis) lenis.scrollTo(el, { offset: el.id === 'home' ? 0 : HEADER_OFFSET, duration: 1.4 })
  else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
}

/** Jumps straight to a section with no glide (used while the blinds cover the screen). */
export function jumpToElement(el: HTMLElement) {
  if (lenis) lenis.scrollTo(el, { offset: el.id === 'home' ? 0 : HEADER_OFFSET, immediate: true, force: true })
  else el.scrollIntoView({ behavior: 'auto' })
}

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.6 })
  else window.scrollTo({ top: y, behavior: reducedMotion() ? 'auto' : 'smooth' })
}
