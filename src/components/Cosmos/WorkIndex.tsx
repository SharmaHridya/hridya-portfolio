import { Link } from 'react-router-dom'
import { MoreProjects } from '../Projects/MoreProjects'
import { worlds } from './worlds'

/**
 * The projects outside the animation. For visitors who asked for reduced motion the five worlds are a still, numbered index;
 * for everyone else the list is visually hidden but stays readable to screen readers and search engines.
 * The smaller builds always show.
 */
export function WorkIndex({ visible }: { visible: boolean }) {
  return (
    <section aria-labelledby="work-index-title" className="border-t border-line py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <div className={visible ? '' : 'sr-only'}>
          <h2 id="work-index-title" className="text-3xl font-medium tracking-tight md:text-4xl">
            Selected work
          </h2>
          <ul className="mt-10 border-b border-line">
            {worlds.map((w, k) => (
              <li key={w.project.slug} className="group grid gap-x-8 gap-y-2 border-t border-line py-7 md:grid-cols-12">
                <span className="font-mono text-xs text-accent md:col-span-1 md:pt-1.5">{String(k + 1).padStart(2, '0')}</span>
                <div className="md:col-span-4">
                  <h3 className="text-xl font-medium tracking-tight">{w.project.title}</h3>
                  <p className="mt-1 font-mono text-[0.74rem] text-muted">{w.project.kicker}</p>
                </div>
                <div className="md:col-span-5">
                  <p className="text-[0.95rem] text-ink/85">{w.line}</p>
                  <p className="mt-2 font-mono text-[0.74rem] leading-relaxed text-muted">{w.project.stack.slice(0, 5).join(' · ')}</p>
                </div>
                <div className="md:col-span-2 md:text-right">
                  <Link to={`/projects/${w.project.slug}`} className="group/link inline-flex items-center gap-1.5 text-sm text-ink/80 transition-colors hover:text-cobalt-deep">
                    <span className="link-underline">Open case study</span>
                    <span className="transition-transform duration-300 group-hover/link:translate-x-0.5" aria-hidden>
                      →
                    </span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <MoreProjects flush={!visible} />
      </div>
    </section>
  )
}
