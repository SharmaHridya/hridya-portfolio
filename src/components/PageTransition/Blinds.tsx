import { animate, stagger, useReducedMotion } from 'framer-motion'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Page transition as window blinds (after Motion's "Curtains: Blinds" example): mustard slats, each with an ink
 * edge, drop shut from the top down, the route changes behind them, then they lift away top-first to reveal the
 * new page. Mustard reads against both the forest hero and the graphite pages (ink slats vanished on graphite).
 *
 * Same-page section jumps (the navbar on the home page, the hero CTA) use `cover()`: the blinds close, the page
 * jumps to the section underneath, and they open on it.
 *
 * Links marked `data-transition="expand"` (Selected works → case study) open with the project's cover instead: a
 * copy of it grows from where it sits to fill the screen, the case study loads behind it, and it fades away.
 *
 * Every internal link that leads to another page goes through it, and so do the programmatic navigations that
 * use `useTransitionNavigate()`. Links within the same page, external links, files, modified clicks and the
 * browser's back/forward buttons are left alone. Reduced motion skips the blinds entirely.
 */

const SLATS = 9
const CLOSE = { duration: 0.5, ease: [0.76, 0, 0.24, 1] as const }
const OPEN = { duration: 0.55, ease: [0.76, 0, 0.24, 1] as const }
const GAP = 0.045

/** Held shut for a beat so the closed blinds register before they open. */
const HOLD_MS = 140

type Go = (to: string) => void
type Cover = (swap: () => void) => void
const TransitionContext = createContext<{ go: Go; cover: Cover } | null>(null)

/** `navigate()` that plays the blinds when the path changes. Falls back to a plain navigate outside the provider. */
export function useTransitionNavigate(): Go {
  const ctx = useContext(TransitionContext)
  const navigate = useNavigate()
  return ctx?.go ?? navigate
}

/** Runs `swap` behind closed blinds (or straight away outside the provider / with reduced motion → returns false). */
export function useBlindsCover(): ((swap: () => void) => boolean) {
  const ctx = useContext(TransitionContext)
  const reduce = useReducedMotion()
  return useCallback(
    (swap: () => void) => {
      if (!ctx || reduce) return false
      ctx.cover(swap)
      return true
    },
    [ctx, reduce],
  )
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))

/** Resolves once a lazily loaded route has replaced the Suspense placeholder (or after a short cap). */
async function routeReady() {
  await frame()
  await frame()
  for (let t = 0; t < 1500; t += 50) {
    const main = document.getElementById('main')
    const placeholder = main?.childElementCount === 1 && main.firstElementChild?.className === 'min-h-screen'
    if (!placeholder) break
    await wait(50)
  }
  await wait(120)
}

/** The cover artwork a link should expand from: its own, else the one for that project that is on screen. */
function coverFor(a: HTMLElement, slug: string): HTMLElement | null {
  const own = a.querySelector<HTMLElement>('[data-cover]')
  if (own) return own
  const onScreen = [...document.querySelectorAll<HTMLElement>(`[data-cover="${CSS.escape(slug)}"]`)].find((el) => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight
  })
  return onScreen ?? null
}

export function BlindsTransition({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const layer = useRef<HTMLDivElement>(null)
  const busy = useRef(false)
  const here = useRef(pathname)
  here.current = pathname

  /** Close the blinds, run `swap` (and whatever it needs to settle), open them again. */
  const run = useCallback(async (swap: () => void | Promise<void>) => {
    const el = layer.current
    if (!el || busy.current) return
    busy.current = true

    const slats = [...el.querySelectorAll<HTMLElement>('[data-slat]')]
    el.dataset.active = 'true'
    slats.forEach((s) => (s.style.transformOrigin = '50% 0%'))
    await animate(slats, { scaleY: [0, 1] }, { ...CLOSE, delay: stagger(GAP) })

    await swap()
    await wait(HOLD_MS)

    // Lift away from the top, each slat rolling up toward its lower edge.
    slats.forEach((s) => (s.style.transformOrigin = '50% 100%'))
    await animate(slats, { scaleY: [1, 0] }, { ...OPEN, delay: stagger(GAP) })
    delete el.dataset.active
    busy.current = false
  }, [])

  const go = useCallback<Go>(
    (to) => {
      const target = new URL(to, window.location.href)
      if (!layer.current || reduce || target.pathname === here.current) return navigate(to)
      void run(async () => {
        navigate(to)
        await routeReady()
      })
    },
    [navigate, reduce, run],
  )

  /** Grow a copy of `from` to fill the viewport, change route behind it, then fade it out. */
  const expand = useCallback(
    async (from: HTMLElement, to: string) => {
      if (busy.current) return
      busy.current = true
      const r = from.getBoundingClientRect()
      const ghost = from.cloneNode(true) as HTMLElement
      ghost.removeAttribute('data-cover')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.inert = true
      Object.assign(ghost.style, {
        position: 'fixed',
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
        margin: '0',
        maxWidth: 'none',
        aspectRatio: 'auto',
        transform: 'none',
        zIndex: '100',
        pointerEvents: 'none',
      })
      document.body.appendChild(ghost)
      await animate(ghost, { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }, { duration: 0.8, ease: [0.76, 0, 0.24, 1] })
      navigate(to)
      await routeReady()
      await animate(ghost, { opacity: 0 }, { duration: 0.5, ease: [0.16, 1, 0.3, 1] })
      ghost.remove()
      busy.current = false
    },
    [navigate],
  )

  const cover = useCallback<Cover>(
    (swap) =>
      void run(async () => {
        swap()
        await frame()
        await frame()
      }),
    [run],
  )

  // Internal links: catch the click before React Router's <Link> handles it.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      const url = new URL(a.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname) return // same page: in-page links keep their own scroll
      if (/\.[a-z0-9]+$/i.test(url.pathname)) return // files (the résumé PDF)
      e.preventDefault()
      e.stopPropagation()
      const to = url.pathname + url.search + url.hash
      if (a.dataset.transition === 'expand' && !reduce) {
        const art = coverFor(a, url.pathname.split('/').pop() ?? '')
        if (art) return void expand(art, to)
      }
      go(to)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [go, expand, reduce])

  const value = useMemo(() => ({ go, cover }), [go, cover])

  return (
    <TransitionContext.Provider value={value}>
      {children}
      <div
        ref={layer}
        aria-hidden
        className="pointer-events-none invisible fixed inset-0 z-[100] flex flex-col data-[active]:pointer-events-auto data-[active]:visible"
      >
        {Array.from({ length: SLATS }, (_, i) => (
          // A hair of overlap so no seam of page shows between slats at fractional heights; the ink edge along the
          // bottom of each slat is what makes them read as blinds.
          <div
            key={i}
            data-slat
            className="-mb-px flex-1 border-b-[3px] border-ink-deep bg-mustard"
            style={{ transform: 'scaleY(0)' }}
          />
        ))}
      </div>
    </TransitionContext.Provider>
  )
}
