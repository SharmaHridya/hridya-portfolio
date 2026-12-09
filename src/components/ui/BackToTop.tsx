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
    // The astronaut has a line for this (see Astronaut.tsx).
    window.dispatchEvent(new CustomEvent('astronaut:say', { detail: 'Back to the beginning of time…' }))
    if (pathname === '/') scrollTo('home')
    else scrollToY(0)
  }

  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="back-to-top"
          className="fixed right-[max(100px,calc((100vw-82rem)/2+12px))] bottom-6 z-40 max-md:right-4 max-md:bottom-4"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.8 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          <button
            type="button"
            onClick={goTop}
            aria-label="Back to top"
            title="Back to top"
            className="group glass relative grid size-12 place-items-center rounded-full text-white/85 transition-[color,transform] duration-300 hover:-translate-y-0.5 hover:text-white"
          >
            <svg className="pointer-events-none absolute inset-0 -rotate-90" viewBox="0 0 48 48" aria-hidden>
              <circle cx="24" cy="24" r={R} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="1.5" />
              <circle
                cx="24"
                cy="24"
                r={R}
                fill="none"
                stroke="url(#back-to-top-ring)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray={`${progress * C} ${C}`}
              />
              <defs>
                <linearGradient id="back-to-top-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#c3b4ee" />
                  <stop offset="1" stopColor="#ff9b66" />
                </linearGradient>
              </defs>
            </svg>
            <ArrowUp className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden />
            <span className="pointer-events-none absolute right-[calc(100%+10px)] rounded-full bg-[#121030]/90 px-2.5 py-1 font-hud text-[0.62rem] tracking-[0.16em] whitespace-nowrap text-white/80 uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100 max-md:hidden">
              Back to top
            </span>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
