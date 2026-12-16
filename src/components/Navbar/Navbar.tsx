import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { cn } from '../../utils/format'

/** The main destinations, numbered like the sections they lead to. */
const SECTIONS: { id: string; label: string; n: string }[] = [
  { id: 'work', label: 'Work', n: '01' },
  { id: 'journal', label: 'Journal', n: '02' },
  { id: 'personal', label: 'Personal', n: '03' },
  { id: 'contact', label: 'Contact', n: '04' },
]

/**
 * Over Selected Works and the journal the header follows that section's tone. Re-pointing the theme colours the header already
 * uses (paper, ink, muted, line, accent) restyles it without a second set of classes: ivory with pine type, or
 * pine with ivory type.
 */
const WORKS_TONE = {
  ivory:
    '[--color-paper:var(--color-ivory)] [--color-ink:var(--color-pine)] [--color-muted:color-mix(in_srgb,var(--color-pine)_65%,transparent)] [--color-line:color-mix(in_srgb,var(--color-pine)_22%,transparent)] [--color-accent:var(--color-ember)]',
  pine: '[--color-paper:var(--color-pine)] [--color-ink:var(--color-ivory)] [--color-muted:color-mix(in_srgb,var(--color-ivory)_65%,transparent)] [--color-line:color-mix(in_srgb,var(--color-ivory)_20%,transparent)] [--color-accent:var(--color-marigold)]',
} as const
type WorksTone = keyof typeof WORKS_TONE

export function Navbar() {
  const { pathname } = useLocation()
  const onHome = pathname === '/'
  const scrollTo = useScrollTo()
  const [scrolled, setScrolled] = useState(false)
  // Over the home masthead's forest block the header takes its colours instead of the graphite page's.
  const [overHero, setOverHero] = useState(onHome)
  const [worksTone, setWorksTone] = useState<WorksTone | null>(null)
  const [menu, setMenu] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const hero = onHome ? document.getElementById('home') : null
      setOverHero(!!hero && window.scrollY < hero.offsetHeight - 72)
      // Selected works, the journal's forest chapter page or the ivory journal under the header's midline: take its tone.
      const toned = onHome
        ? [document.getElementById('journal-opener'), document.getElementById('work'), document.getElementById('journal')].find((el) => {
            const r = el?.getBoundingClientRect()
            return !!r && r.top <= 36 && r.bottom > 36
          })
        : undefined
      const tone = toned?.dataset.tone
      setWorksTone(tone === 'ivory' || tone === 'pine' ? tone : null)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('works:tone', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('works:tone', onScroll)
    }
  }, [pathname, onHome])

  const forest = overHero && !menu

  // The small-screen menu closes on route change and on Escape.
  useEffect(() => setMenu(false), [pathname])
  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menu])

  const go = (id: string) => {
    setMenu(false)
    scrollTo(id)
  }

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:rounded-sm focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      {/* Editorial header: transparent, a hairline beneath, plain links. Over the page body it gains a solid
          graphite fill (no blur) so text never sits on moving content. */}
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-colors duration-500',
          !forest && worksTone && WORKS_TONE[worksTone],
          forest ? (scrolled ? 'bg-forest' : 'bg-transparent') : scrolled || menu ? 'bg-paper/95' : 'bg-transparent',
        )}
      >
        <nav className="container-x" aria-label="Primary">
          <div className={cn('flex h-[4.5rem] items-center justify-between gap-6 border-b transition-colors duration-500', forest ? 'border-cream/15' : 'border-line/80')}>
            <Link
              to="/"
              onClick={(e) => {
                if (onHome) {
                  e.preventDefault()
                  scrollTo('home')
                }
              }}
              className="group flex items-center gap-4 text-ink"
              aria-label={`${profile.name}, home`}
            >
              <span
                className={cn(
                  'text-[1.5rem] leading-none font-medium tracking-[-0.05em] transition-colors duration-300',
                  forest ? 'group-hover:text-mustard' : 'group-hover:text-accent',
                )}
                aria-hidden
              >
                {profile.initials.toLowerCase()}
              </span>
              <span className={cn('hidden h-5 w-px sm:block', forest ? 'bg-cream/25' : 'bg-line')} aria-hidden />
              <span className="hidden text-[0.95rem] tracking-[-0.01em] text-ink/90 sm:block">{profile.name}</span>
            </Link>

            <ul className="hidden items-center gap-7 lg:flex" aria-label="Sections">
              {SECTIONS.map((sec) => (
                <li key={sec.id}>
                  <a
                    href={`/#${sec.id}`}
                    onClick={(e) => {
                      e.preventDefault()
                      go(sec.id)
                    }}
                    className="group flex items-baseline gap-1.5 text-[0.95rem] text-ink/90 transition-colors duration-300 hover:text-ink"
                  >
                    <span
                      className={cn(
                        'font-mono text-[0.7rem] transition-colors',
                        forest ? 'text-cream/70 group-hover:text-mustard' : 'text-muted group-hover:text-accent',
                      )}
                    >
                      {sec.n}
                    </span>
                    <span className="link-underline">{sec.label}</span>
                  </a>
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-6 sm:gap-8">
              <a
                href={profile.resume}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  'text-[0.95rem] transition-colors duration-300',
                  forest
                    ? 'rounded-full bg-mustard px-4 py-1.5 font-medium text-ink-deep shadow-[3px_3px_0_var(--color-ink-deep)] hover:bg-cream'
                    : 'text-ink/90 hover:text-ink',
                )}
              >
                <span className={forest ? undefined : 'link-underline'}>Resume</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <button
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-controls="site-menu"
                className={cn('text-[0.92rem] text-ink transition-colors lg:hidden', forest ? 'hover:text-mustard' : 'hover:text-accent')}
              >
                {menu ? 'Close' : 'Menu'}
              </button>
            </div>
          </div>
          <AnimatePresence>
            {menu && (
              <motion.ul
                id="site-menu"
                aria-label="Sections"
                className="flex flex-col border-b border-line/80 py-3 lg:hidden"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
              >
                {SECTIONS.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`/#${sec.id}`}
                      onClick={(e) => {
                        e.preventDefault()
                        go(sec.id)
                      }}
                      className="block py-2.5 text-[1.15rem] tracking-[-0.01em] text-ink transition-colors hover:text-accent"
                    >
                      {sec.label}
                    </a>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </nav>
      </header>
    </>
  )
}
