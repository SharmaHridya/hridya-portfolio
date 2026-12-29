import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
import { useLayoutEffect, type RefObject } from 'react'
import { prefersReducedMotion } from '../store'

gsap.registerPlugin(SplitText)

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
