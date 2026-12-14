import { ArrowUpRight, ImageIcon, Play } from 'lucide-react'
import { useState } from 'react'
import { speaking, type SpeakingEntry } from '../../data/speaking'
import { cn } from '../../utils/format'
import { Modal } from '../ui/Modal'
import { RevealGroup, RevealItem } from '../ui/Reveal'
import { DraftBadge } from '../ui/Tag'
import { SubHeading } from './SubHeading'

// Grid placement on large screens: the first card is tall, a video card spans two columns.
const span = (s: SpeakingEntry, i: number) => cn(i === 0 && 'lg:row-span-2', s.media?.type === 'video' && 'lg:col-span-2')

export function Speaker() {
  const [open, setOpen] = useState<SpeakingEntry | null>(null)

  return (
    <div className="mb-28">
      <SubHeading
        kicker="The speaker"
        title={
          <>
            Conferences, debates, consulting and <span className="serif-italic">a pitch.</span>
          </>
        }
      />
      <RevealGroup className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3" gap={0.06}>
        {speaking.map((s, i) => (
          <RevealItem key={s.id} className={span(s, i)}>
            <button
              onClick={() => setOpen(s)}
              className="group flex h-full w-full flex-col border-t border-line pt-5 text-left"
              aria-haspopup="dialog"
            >
              {s.mediaSlot !== false && (
                <div
                  className={cn(
                    'relative mb-5 w-full overflow-hidden rounded-sm border border-line bg-paper-deep',
                    i === 0 ? 'aspect-[4/3] lg:flex-1' : s.media?.type === 'video' ? 'aspect-[16/9] lg:aspect-[21/8]' : 'aspect-[16/9]',
                  )}
                >
                  {s.media?.type === 'image' ? (
                    <img src={s.media.src} alt={s.media.alt} loading="lazy" className="size-full object-cover opacity-90 transition-opacity duration-500 group-hover:opacity-100" />
                  ) : s.media?.type === 'video' ? (
                    <>
                      <img src={s.media.poster} alt="" loading="lazy" className="size-full object-cover opacity-90 transition-opacity duration-500 group-hover:opacity-100" />
                      <span className="absolute inset-0 grid place-items-center">
                        <span className="grid size-14 place-items-center rounded-full border border-ink/60 bg-paper/70 text-ink transition-colors duration-300 group-hover:border-accent group-hover:text-accent">
                          <Play className="ml-0.5 size-4" strokeWidth={1.5} aria-hidden />
                        </span>
                      </span>
                      <span className="absolute right-3 bottom-3 rounded-sm bg-paper/85 px-2 py-0.5 font-mono text-[0.8rem] text-ink/85">Watch · 2:13</span>
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-2 text-muted/70">
                      <ImageIcon className="size-5" strokeWidth={1.25} aria-hidden />
                      <span className="font-mono text-[0.8rem]">Photo / video slot</span>
                    </div>
                  )}
                </div>
              )}
              <p className="font-mono text-[0.8rem] text-accent">{s.kind}</p>
              <h4 className="mt-3 text-xl leading-snug font-medium tracking-[-0.02em] transition-colors duration-300 group-hover:text-accent">{s.title}</h4>
              <p className="mt-1.5 text-[0.95rem] text-muted">
                {s.org}
                {s.when && ` · ${s.when}`}
              </p>
              <p className={cn('mt-3 text-[1rem] leading-relaxed text-ink/80', s.mediaSlot !== false && 'line-clamp-3')}>{s.summary}</p>
              <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm text-ink/85 underline decoration-line underline-offset-[5px] transition-colors group-hover:text-accent group-hover:decoration-accent">
                Open <ArrowUpRight className="size-3.5" aria-hidden />
              </span>
            </button>
          </RevealItem>
        ))}
      </RevealGroup>

      <Modal open={!!open} onClose={() => setOpen(null)} labelledBy="speaking-title" wide={open?.media?.type === 'video'}>
        {open && (
          <div>
            <p className="label">{open.kind}</p>
            <h3 id="speaking-title" className="mt-3 pr-8 text-3xl font-medium tracking-[-0.03em]">
              {open.title}
            </h3>
            <p className="mt-1.5 text-[0.95rem] text-muted">{open.org}</p>
            {open.mediaSlot !== false && (
              <div className={cn('mt-6 grid aspect-video place-items-center overflow-hidden rounded-sm bg-paper', open.media ? 'border border-line' : 'border border-dashed border-ink/25')}>
                {open.media?.type === 'video' ? (
                  <video src={open.media.src} poster={open.media.poster} controls autoPlay playsInline preload="metadata" className="size-full bg-paper" aria-label={open.media.alt} />
                ) : open.media?.type === 'image' ? (
                  <img src={open.media.src} alt={open.media.alt} className="size-full object-cover" />
                ) : (
                  <span className="font-mono text-[0.8rem] text-muted">Photo or video to be added</span>
                )}
              </div>
            )}
            <p className="mt-6 text-ink/85">{open.summary}</p>
            <dl className="mt-6 grid grid-cols-[7rem_1fr] gap-y-3 border-t border-line pt-5 text-[0.95rem]">
              <dt className="label pt-0.5">When</dt>
              <dd>{open.when ?? <DraftBadge>Add dates</DraftBadge>}</dd>
              <dt className="label pt-0.5">Details</dt>
              <dd>{open.details ?? <DraftBadge>Add conferences, committees, motions or results</DraftBadge>}</dd>
            </dl>
          </div>
        )}
      </Modal>
    </div>
  )
}
