import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from 'framer-motion'
import { ArrowUp } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useScrollTo } from '../../hooks/useScrollTo'
import { scrollToY } from '../../lib/smoothScroll'

const R = 22
const C = 2 * Math.PI * R

/**
 * A floating "back to top" button. On the home page it appears once the visitor has left the cosmos;
 * elsewhere after one screen of scrolling. The ring around it fills with how far down the page they are.
 */
export function BackToTop() {
  const { pathname } = useLocation()
  const scrollTo = useScrollTo()
  const reduced = useReducedMotion()
  const { scrollY, scrollYProgress } = useScroll()
  const [shown, setShown] = useState(false)
  const [progress, setProgress] = useState(0)

  useMotionValueEvent(scrollY, 'change', (y) => {
    const hero = pathname === '/' ? document.getElementById('home') : null
    const threshold = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.5 : window.innerHeight
    setShown(y > threshold)
  })
  useMotionValueEvent(scrollYProgress, 'change', setProgress)

  const goTop = () => {
    if (pathname === '/') scrollTo('home')
    else scrollToY(0)
  }

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="back-to-top"
          className="fixed right-[max(100px,calc((100vw-82rem)/2+12px))] bottom-6 z-40 max-md:right-4 max-md:bottom-4"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <button
            type="button"
            onClick={goTop}
            aria-label="Back to top"
            title="Back to top"
            className="group relative grid size-12 place-items-center rounded-full bg-paper/90 text-ink/75 transition-colors duration-300 hover:text-ink"
          >
            {/* A hairline circle; the brass arc over it is how far down the page the visitor is. */}
            <svg className="pointer-events-none absolute inset-0 -rotate-90" viewBox="0 0 48 48" aria-hidden>
              <circle cx="24" cy="24" r={R} fill="none" stroke="var(--color-line)" strokeWidth="1" />
              <circle
                cx="24"
                cy="24"
                r={R}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth="1"
                strokeDasharray={`${progress * C} ${C}`}
              />
            </svg>
            <ArrowUp className="size-4" strokeWidth={1.5} aria-hidden />
            <span className="pointer-events-none absolute right-[calc(100%+10px)] rounded-sm border border-line bg-paper px-2 py-1 text-[0.85rem] whitespace-nowrap text-muted opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:hidden">
              Back to top
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
