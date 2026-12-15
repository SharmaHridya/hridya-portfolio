import { useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { useBlindsCover, useTransitionNavigate } from '../components/PageTransition/Blinds'
import { jumpToElement, scrollToElement } from '../lib/smoothScroll'

/** Scrolls to a section on the home page, navigating there first from other routes. */
export function useScrollTo() {
  // From another page, the jump home plays the blinds transition.
  const navigate = useTransitionNavigate()
  const cover = useBlindsCover()
  const { pathname } = useLocation()
  return useCallback(
    (id: string) => {
      if (pathname !== '/') {
        navigate(id === 'home' ? '/' : `/#${id}`)
        return
      }
      const el = document.getElementById(id)
      if (!el) return
      const land = () => {
        history.replaceState(null, '', id === 'home' ? '/' : `#${id}`)
        // Move focus for keyboard and screen-reader users without a second scroll jump.
        el.setAttribute('tabindex', '-1')
        el.focus({ preventScroll: true })
      }
      // The blinds close, the page jumps to the section behind them, and they open on it.
      // Reduced motion: a plain scroll instead.
      if (cover(() => (jumpToElement(el), land()))) return
      scrollToElement(el)
      land()
    },
    [cover, navigate, pathname],
  )
}
