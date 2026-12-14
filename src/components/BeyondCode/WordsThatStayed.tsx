import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { bookPages, type BookPage } from '../../data/books'
import { cn } from '../../utils/format'

const ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']
// Built from the data, so it stays true as pages are added or removed.
const titles = bookPages.map((p) => p.title)
const INTRO = `One line from each of ${bookPages.length} books: ${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}. Each page names its theme and links to its source and to further reading.`

type Turn = { index: number; from: number; dir: 1 | -1; id: number; turning: boolean }

/**
 * A small book of quotations you flip through. Turning forward lifts the current page off the spine
 * to reveal the next one underneath; turning back brings the previous page down over it.
 */
export function WordsThatStayed() {
  const reduced = useReducedMotion()
  const n = bookPages.length
  const [t, setT] = useState<Turn>({ index: 0, from: 0, dir: 1, id: 0, turning: false })
  const downX = useRef<number | null>(null)

  const go = (dir: 1 | -1) =>
    setT((s) => (s.turning ? s : { index: (s.index + dir + n) % n, from: s.index, dir, id: s.id + 1, turning: !reduced }))

  // Safety net: if the turn's completion callback never fires (e.g. the tab was hidden mid-turn), unlock anyway.
  useEffect(() => {
    if (!t.turning) return
    const timer = window.setTimeout(() => setT((s) => (s.id === t.id ? { ...s, turning: false } : s)), 1400)
    return () => window.clearTimeout(timer)
  }, [t.turning, t.id])

  // While a page is moving, the page underneath is the one being revealed (forward) or covered (back).
  const under = t.turning ? (t.dir === 1 ? t.index : t.from) : t.index
  const moving = t.dir === 1 ? t.from : t.index

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      go(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
    }
  }
  const swiped = useRef(false)
  const onClick = (e: MouseEvent) => {
    if (swiped.current) {
      swiped.current = false
      return
    }
    if ((e.target as HTMLElement).closest('a, button')) return
    go(1)
  }
  // Swipe left/right on touch screens.
  const onPointerDown = (e: PointerEvent) => {
    downX.current = e.clientX
  }
  const onPointerUp = (e: PointerEvent) => {
    if (downX.current === null) return
    const dx = e.clientX - downX.current
    downX.current = null
    if (Math.abs(dx) > 50) {
      swiped.current = true
      go(dx < 0 ? 1 : -1)
    }
  }

  return (
    <div className="mb-16 border-y border-line py-12 text-ink md:py-16">
      <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
        <div className="lg:col-span-5">
          <p className="label text-accent">Beyond engineering</p>
          <h4 className="mt-5 text-[clamp(2.1rem,4.2vw,3.25rem)] leading-[1.02] font-medium tracking-[-0.035em]">
            Words that <span className="serif-italic text-accent">stayed.</span>
          </h4>
          <p className="mt-6 max-w-md text-[1.02rem] leading-[1.7] text-ink/80">{INTRO}</p>
          <p className="mt-4 font-mono text-[0.8rem] text-muted">Click, swipe or use ← → to turn the page.</p>
        </div>

        <div className="lg:col-span-7">
          <div
            role="group"
            aria-roledescription="book"
            aria-label={`Words that stayed, page ${t.index + 1} of ${n}. Use the arrow keys to turn the page.`}
            tabIndex={0}
            onKeyDown={onKey}
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            className="relative cursor-pointer select-none [perspective:1800px]"
          >
            {/* Edges of the pages still to come */}
            <span className="absolute inset-0 translate-x-2 translate-y-2 rounded-r-md rounded-l-[2px] border border-line bg-paper" aria-hidden />
            <span className="absolute inset-0 translate-x-1 translate-y-1 rounded-r-md rounded-l-[2px] border border-line bg-paper-deep" aria-hidden />

            <Page page={bookPages[under]} number={under} />

            <AnimatePresence>
              {t.turning && (
                <motion.div
                  key={t.id}
                  className="absolute inset-0"
                  style={{ transformOrigin: 'left center', backfaceVisibility: 'hidden', transformStyle: 'preserve-3d' }}
                  initial={{ rotateY: t.dir === 1 ? 0 : -180 }}
                  animate={{ rotateY: t.dir === 1 ? -180 : 0 }}
                  exit={{ opacity: 0, transition: { duration: 0 } }}
                  transition={{ duration: 0.85, ease: [0.45, 0.05, 0.25, 1] }}
                  onAnimationComplete={() => setT((s) => ({ ...s, turning: false }))}
                  aria-hidden
                >
                  <Page page={bookPages[moving]} number={moving} turning />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-7 flex items-center justify-between gap-4">
            <button
              onClick={() => go(-1)}
              className="inline-flex items-center gap-2 rounded-sm border border-line px-4 py-2 text-sm text-ink/85 transition-colors duration-300 hover:border-ink/60 hover:text-ink"
              aria-label="Previous page"
            >
              <ArrowLeft className="size-4" aria-hidden /> <span className="hidden sm:inline">Back</span>
            </button>
            <div className="flex items-center gap-1.5" aria-hidden>
              {bookPages.map((p, i) => (
                <span key={p.id} className={cn('h-px transition-all duration-700', i === t.index ? 'w-7 bg-accent' : 'w-3 bg-ink/25')} />
              ))}
            </div>
            <button
              onClick={() => go(1)}
              className="inline-flex items-center gap-2 rounded-sm border border-ink/70 px-4 py-2 text-sm whitespace-nowrap text-ink transition-colors duration-300 hover:border-accent hover:text-accent sm:px-5"
              aria-label={t.index === n - 1 ? 'Back to the first page' : 'Turn the page'}
            >
              {t.index === n - 1 ? 'Start again' : 'Turn the page'} <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
          <p className="sr-only" aria-live="polite">
            {`${bookPages[t.index].title}: ${bookPages[t.index].text}`}
          </p>
        </div>
      </div>
    </div>
  )
}

function Page({ page, number, turning }: { page: BookPage; number: number; turning?: boolean }) {
  return (
    <figure
      className={cn(
        'relative flex h-full min-h-[460px] flex-col rounded-r-md rounded-l-[2px] border bg-paper-deep px-7 pt-7 pb-6 sm:min-h-[430px] sm:px-11 sm:pt-9',
        // The lifted page reads by its brighter edge rather than a cast shadow.
        turning ? 'border-ink/25' : 'border-line',
      )}
    >
      {/* The binding: a hairline set in from the spine */}
      <span className="pointer-events-none absolute inset-y-0 left-3 w-px bg-line" aria-hidden />

      <figcaption className="label relative flex items-center justify-between">
        <span>{page.theme}</span>
        <span className="font-serif text-sm text-accent italic">{ROMAN[number]}</span>
      </figcaption>

      <blockquote className="relative my-auto py-7">
        <span className="absolute -top-1 -left-2 font-serif text-6xl leading-none text-accent/35" aria-hidden>
          “
        </span>
        <p
          className={cn(
            'relative font-serif text-ink',
            page.smallCaps ? 'text-[clamp(1.1rem,2vw,1.4rem)] leading-relaxed tracking-[0.06em] uppercase' : 'text-[clamp(1.4rem,2.6vw,2rem)] leading-[1.32]',
          )}
        >
          {page.text}
        </p>
      </blockquote>

      <div className="relative border-t border-line pt-4">
        <p className="font-serif text-lg text-ink italic">{page.title}</p>
        <p className="mt-0.5 text-[0.9rem] text-muted">
          {page.author}
          {page.note && ` · ${page.note}`}
          {page.context && ` · ${page.context}`}
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[0.85rem]">
          <a href={page.source.url} target="_blank" rel="noopener noreferrer" className="text-muted transition-colors hover:text-ink" tabIndex={turning ? -1 : 0}>
            {page.source.label}
            <span className="sr-only"> (source, opens in a new tab)</span>
          </a>
          <a
            href={page.rabbitHole.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent transition-colors hover:text-ink"
            tabIndex={turning ? -1 : 0}
          >
            Explore this rabbit hole ↗<span className="sr-only">: {page.rabbitHole.label} (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </figure>
  )
}
