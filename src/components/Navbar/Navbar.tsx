import { Command, FileText } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { cn } from '../../utils/format'
import { usePalette } from '../CommandPalette/context'
import { GitHubIcon, LinkedInIcon } from '../ui/BrandIcons'

// Sections are reached from the hero's boxes (and ⌘K), so the header carries profile links instead.
const LINKS: { label: string; href: string; icon: ReactNode }[] = [
  { label: 'GitHub', href: profile.links.github, icon: <GitHubIcon /> },
  { label: 'LinkedIn', href: profile.links.linkedin, icon: <LinkedInIcon /> },
  { label: 'Resume', href: profile.resume, icon: <FileText className="size-4" aria-hidden /> },
]

export function Navbar() {
  const { pathname } = useLocation()
  const onHome = pathname === '/'
  const scrollTo = useScrollTo()
  const palette = usePalette()
  const [scrolled, setScrolled] = useState(false)
  // True while the header sits over a section marked data-nav-dark="true" (the vault).
  const [dark, setDark] = useState(false)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const darkEl = document.querySelector<HTMLElement>('[data-nav-dark]')
      const r = darkEl?.getBoundingClientRect()
      setDark(!!r && darkEl?.dataset.navDark === 'true' && r.top <= 32 && r.bottom > 32)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[90] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-300',
          !scrolled && 'border-b border-transparent',
          scrolled && !dark && 'border-b border-line bg-paper/95 backdrop-blur-md',
          scrolled && dark && 'border-b border-white/[0.06] bg-[#06070a]/55 backdrop-blur-xl',
          dark && 'text-white',
        )}
      >
        <nav className="container-x flex h-16 items-center justify-between gap-4" aria-label="Primary">
          <Link
            to="/"
            onClick={(e) => {
              if (onHome) {
                e.preventDefault()
                scrollTo('home')
              }
            }}
            className="group flex items-center gap-3"
            aria-label={`${profile.name}, home`}
          >
            <span className={cn(
                'relative grid size-9 place-items-center rounded-[10px] font-display text-[15px] font-bold transition-[transform,background-color,color] duration-500 group-hover:-rotate-6',
                dark ? 'bg-white text-[#0a0a14]' : 'bg-ink text-paper',
              )}
            >
              {profile.initials}
              <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-paper bg-tangerine" />
            </span>
            <span className="hidden font-display text-[15px] font-semibold tracking-tight sm:block">{profile.name}</span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <ul className={cn('flex items-center gap-1', dark && 'glass rounded-full p-1')}>
              {LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${link.label} (opens in a new tab)`}
                    className={cn(
                      'flex items-center gap-2 rounded-full px-2.5 py-1.5 text-[0.9rem] transition-colors duration-300 sm:px-3.5',
                      dark ? 'text-white/80 hover:bg-white hover:text-[#0a0a14]' : 'text-ink/75 hover:bg-ink hover:text-paper',
                    )}
                  >
                    {link.icon}
                    <span className="hidden sm:inline">{link.label}</span>
                  </a>
                </li>
              ))}
            </ul>
            <button
              onClick={palette.open}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[0.72rem] transition-colors',
                dark
                  ? 'border-white/20 bg-white/5 text-white/80 hover:border-white hover:text-white'
                  : 'border-line bg-card text-ink/75 hover:border-ink hover:text-ink',
              )}
              aria-label="Open command palette"
              aria-keyshortcuts="Control+K Meta+K"
            >
              <Command className="size-3.5 sm:hidden" aria-hidden />
              <span className="hidden sm:inline">{isMac ? '⌘ K' : 'Ctrl K'}</span>
            </button>
          </div>
        </nav>
      </header>
    </>
  )
}
