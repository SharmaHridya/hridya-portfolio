import gsap from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { SplitText } from 'gsap/SplitText'
import { useLayoutEffect, type RefObject } from 'react'
import { prefersReducedMotion } from '../store'

gsap.registerPlugin(SplitText, DrawSVGPlugin)

/** A caption's lines rise one after another out of the line they sit on. */
export function useRisingLines(ref: RefObject<HTMLElement | null>, key: string | undefined) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const split = SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit: (self) => gsap.from(self.lines, { yPercent: 110, rotation: 2, transformOrigin: '0 100%', duration: 0.8, stagger: 0.09, delay: 0.3, ease: 'power3.out' }),
    })
    return () => split.revert()
  }, [ref, key])
}

/** Every stroke in the drawings is drawn in turn, as if by hand. `delay` is when each drawing begins. */
export function useDrawnStrokes(ref: RefObject<HTMLElement | null>, on: boolean, delay: number, each: number, duration: number) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!on || !el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.utils.toArray<SVGSVGElement>('svg[data-drawn]').forEach((svg, i) => {
        const strokes = svg.querySelectorAll('path, line, circle, polyline')
        gsap.from(strokes, { drawSVG: 0, duration, stagger: { amount: strokes.length > 1 ? 0.5 : 0 }, delay: delay + i * each, ease: 'power2.inOut' })
      })
    }, el)
    return () => ctx.revert()
  }, [ref, on, delay, each, duration])
}
