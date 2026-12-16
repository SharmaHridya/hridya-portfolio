import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import { navItems, profile } from '../../data/profile'
import { useScrollTo } from '../../hooks/useScrollTo'
import { GitHubIcon, LeetCodeIcon, LinkedInIcon } from '../ui/BrandIcons'

export function Footer() {
  const scrollTo = useScrollTo()
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-line">
      <div className="container-x py-16 md:py-20">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-display text-[clamp(2.5rem,6vw,4.5rem)] leading-none font-medium tracking-[-0.04em]">
              {profile.name.split(' ')[0]}
              <span className="text-accent">.</span>
            </p>
            <p className="mt-5 max-w-sm text-[1.02rem] leading-relaxed text-muted">
              {profile.degree}, {profile.college}.
            </p>
          </div>

          <nav aria-label="Footer" className="md:col-span-3">
            <p className="label mb-4">Navigate</p>
            <ul className="space-y-1.5">
              {navItems.map((n) => (
                <li key={n.id}>
                  <a
                    href={n.id === 'home' ? '/' : `/#${n.id}`}
                    onClick={(e) => {
                      e.preventDefault()
                      scrollTo(n.id)
                    }}
                    className="link-underline text-ink/80 transition-colors hover:text-ink"
                  >
                    {n.label}
                  </a>
                </li>
              ))}
              <li>
                <Link to="/origins" className="link-underline text-ink/80 transition-colors hover:text-ink">
                  Origins <span className="text-muted">· the long way round</span>
                </Link>
              </li>
            </ul>
          </nav>

          <div className="md:col-span-4">
            <p className="label mb-4">Elsewhere</p>
            <ul className="space-y-2">
              <li>
                <a href={profile.links.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink/80 transition-colors hover:text-accent">
                  <GitHubIcon /> GitHub
                </a>
              </li>
              <li>
                <a href={profile.links.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink/80 transition-colors hover:text-accent">
                  <LinkedInIcon /> LinkedIn
                </a>
              </li>
              <li>
                <a href={profile.links.leetcode} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-ink/80 transition-colors hover:text-accent">
                  <LeetCodeIcon /> LeetCode
                </a>
              </li>
              <li>
                <a href={`mailto:${profile.email}`} className="break-all text-ink/80 transition-colors hover:text-accent">
                  {profile.email}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 font-mono text-[0.8rem] text-muted">
          <p>
            © {year} {profile.name}
          </p>
          <button onClick={() => scrollTo('home')} className="inline-flex items-center gap-1.5 transition-colors hover:text-ink">
            Back to top <ArrowUp className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </footer>
  )
}
