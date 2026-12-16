import { Fragment } from 'react'
import { skillGroups } from '../../data/skills'
import { Reveal } from '../ui/Reveal'

export function Toolkit() {
  return (
    <Reveal className="mt-28">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <h3 className="text-3xl font-medium md:text-4xl">The toolkit</h3>
        <p className="flex items-center gap-5 font-mono text-[0.8rem] text-muted">
          <span className="text-ink">used in projects</span>
          <span className="h-3 w-px bg-line" aria-hidden />
          <span className="underline decoration-muted/60 decoration-dotted underline-offset-4">learning</span>
        </p>
      </div>
      <dl className="divide-y divide-line">
        {skillGroups.map((group) => (
          <div key={group.label} className="grid grid-cols-1 gap-3 py-5 md:grid-cols-12">
            <dt className="label pt-0.5 md:col-span-3">{group.label}</dt>
            <dd className="text-[1.02rem] leading-relaxed md:col-span-9">
              {group.items.map((item, i) => (
                <Fragment key={item.name}>
                  {i > 0 && (
                    <span className="px-2 text-muted/50" aria-hidden>
                      ·
                    </span>
                  )}
                  <span
                    className={
                      item.status === 'using'
                        ? 'text-ink transition-colors hover:text-cobalt-deep'
                        : 'text-muted underline decoration-muted/60 decoration-dotted underline-offset-4'
                    }
                  >
                    {item.name}
                    {item.status === 'learning' && <span className="sr-only"> (learning)</span>}
                  </span>
                </Fragment>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Reveal>
  )
}
