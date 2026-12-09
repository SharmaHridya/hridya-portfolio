import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { scrollToElement } from '../lib/smoothScroll'

/** Scrolls to a section on the home page, navigating there first from other routes. */
export function useScrollTo() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  return useCallback(
    (id: string) => {
      if (pathname !== '/') {
        navigate(id === 'home' ? '/' : `/#${id}`)
        return
      }
      const el = document.getElementById(id)
      if (!el) return
      scrollToElement(el)
      history.replaceState(null, '', id === 'home' ? '/' : `#${id}`)
      // Move focus for keyboard and screen-reader users without a second scroll jump.
      el.setAttribute('tabindex', '-1')
      el.focus({ preventScroll: true })
    },
    [navigate, pathname],
  )
}
