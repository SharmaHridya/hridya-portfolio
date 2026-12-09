import Lenis from 'lenis'

// Site-wide smooth scrolling (Lenis), the inertia most award-winning sites use.
// Skipped for visitors who ask for reduced motion; everything falls back to native scrolling.

let lenis: Lenis | null = null
const HEADER_OFFSET = -72

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function startSmoothScroll(): () => void {
  if (reducedMotion()) return () => {}
  lenis = new Lenis({
    lerp: 0.09,
    // Let dialogs (the command palette) and their scroll areas scroll natively.
    prevent: (node) => !!node.closest('[role="dialog"]'),
  })
  let raf = 0
  const loop = (time: number) => {
    lenis?.raf(time)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
  return () => {
    cancelAnimationFrame(raf)
    lenis?.destroy()
    lenis = null
  }
}

export function scrollToElement(el: HTMLElement) {
  if (lenis) lenis.scrollTo(el, { offset: el.id === 'home' ? 0 : HEADER_OFFSET, duration: 1.4 })
  else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
}

export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1.6 })
  else window.scrollTo({ top: y, behavior: reducedMotion() ? 'auto' : 'smooth' })
}
