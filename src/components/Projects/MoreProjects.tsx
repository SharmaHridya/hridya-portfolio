import { miniProjects } from '../../data/projects'
import { RevealGroup, RevealItem } from '../ui/Reveal'

/** `flush` drops the top rule and spacing, for when nothing sits above it. */
export function MoreProjects({ flush = false }: { flush?: boolean }) {
  return (
    <div className={flush ? '' : 'mt-20 pt-4'}>
      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-2xl font-medium tracking-tight md:text-3xl">More from the workbench</h3>
        <p className="text-[1rem] text-muted">Smaller builds, notebooks and early experiments</p>
      </div>
      <RevealGroup className="border-b border-line" gap={0.05}>
        {miniProjects.map((m) => (
          <RevealItem key={m.title} className="grid gap-x-8 gap-y-2 border-t border-line py-6 md:grid-cols-12">
            <h4 className="text-[1.15rem] font-medium tracking-tight md:col-span-4">{m.title}</h4>
            <p className="text-[1rem] leading-relaxed text-ink/75 md:col-span-5">{m.blurb}</p>
            <div className="flex flex-col gap-2 md:col-span-3">
              <p className="text-[0.95rem] leading-relaxed text-muted">{m.stack.join(' · ')}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {m.links.map((l) => (
                  <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="link-underline text-[0.98rem] text-ink/80 transition-colors hover:text-cobalt-deep">
                    {l.label} ↗<span className="sr-only"> (GitHub, opens in a new tab)</span>
                  </a>
                ))}
              </div>
            </div>
          </RevealItem>
        ))}
      </RevealGroup>
    </div>
  )
}
