import { Link } from 'react-router-dom'
import { MoreProjects } from '../Projects/MoreProjects'
import { worlds } from './worlds'

/**
 * The projects outside the animation. For visitors who asked for reduced motion the five worlds are a still list of cards;
 * for everyone else the list is visually hidden but stays readable to screen readers and search engines.
 * The smaller builds always show.
 */
export function WorkIndex({ visible }: { visible: boolean }) {
  return (
    <section aria-labelledby="work-index-title" className="border-t border-line bg-card/40 py-16 md:py-20">
      <div className="mx-auto max-w-6xl px-5 md:px-8">
        <div className={visible ? '' : 'sr-only'}>
          <h2 id="work-index-title" className="text-3xl font-semibold md:text-4xl">
            The work: five worlds
          </h2>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {worlds.map((w, k) => (
              <li key={w.project.slug} className="flex flex-col rounded-2xl border border-line bg-card p-6">
                <p className="font-mono text-[0.68rem] tracking-wide text-muted uppercase">
                  World {String(k + 1).padStart(2, '0')} · {w.project.kicker}
                </p>
                <h3 className="mt-2 text-xl font-semibold">{w.project.title}</h3>
                <p className="mt-2 flex-1 text-sm text-ink/75">{w.line}</p>
                <p className="mt-3 font-mono text-[0.68rem] text-muted">{w.project.stack.slice(0, 5).join(' · ')}</p>
                <Link to={`/projects/${w.project.slug}`} className="link-underline mt-4 text-sm text-cobalt-deep">
                  Open case study
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <MoreProjects flush={!visible} />
      </div>
    </section>
  )
}
