import { motion } from 'framer-motion'
import { useState } from 'react'
import { Frame } from './Frame'

const POSTS = [
  { title: 'Notes on state management', mins: 4 },
  { title: 'A week with Appwrite', mins: 6 },
  { title: 'Writing for the web', mins: 3 },
]

/** A miniature Inkwell: switch feeds, pick a post, and the reading pane follows. */
export function InkwellVisual() {
  const [feed, setFeed] = useState<'community' | 'yours'>('community')
  const [selected, setSelected] = useState(0)
  const posts = feed === 'community' ? POSTS : POSTS.slice(1, 2)

  return (
    <Frame title="inkwell · read & write" note="Try it">
      <div className="grid h-full grid-cols-5">
        <div className="col-span-2 border-r border-line p-3">
          <div className="mb-3 flex gap-3 border-b border-line font-mono text-[0.6rem]" role="tablist" aria-label="Feed">
            {(['community', 'yours'] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={feed === f}
                onClick={() => {
                  setFeed(f)
                  setSelected(0)
                }}
                className={`-mb-px border-b py-1.5 capitalize transition-colors ${feed === f ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}
              >
                {f === 'yours' ? 'Your posts' : 'Community'}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-line">
            {posts.map((p, i) => (
              <li key={p.title}>
                <button
                  onClick={() => setSelected(i)}
                  className={`w-full border-l py-2 pl-2 text-left transition-colors ${selected === i ? 'border-accent text-ink' : 'border-transparent text-ink/70 hover:text-ink'}`}
                >
                  <span className="block text-[0.68rem] leading-tight font-medium">{p.title}</span>
                  <span className="font-mono text-[0.58rem] text-muted">{p.mins} min read</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <motion.article
          key={`${feed}-${selected}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="col-span-3 p-4"
        >
          <span className="grid-paper mb-3 block h-16 border border-line" aria-hidden />
          <h4 className="text-base leading-tight font-medium tracking-tight">{posts[selected].title}</h4>
          <p className="mt-1 font-mono text-[0.6rem] text-muted">{posts[selected].mins} min read · rich text</p>
          <div className="mt-3 space-y-1.5" aria-hidden>
            {[92, 100, 84, 96, 60].map((w, i) => (
              <span key={i} className="block h-1 bg-ink/10" style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="mt-4 flex items-center gap-1 font-mono text-[0.62rem] text-ink/70">
            <span>Draft</span>
            <span className="h-3 w-px bg-accent" aria-hidden />
          </div>
        </motion.article>
      </div>
    </Frame>
  )
}
