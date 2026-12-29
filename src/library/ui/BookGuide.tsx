import { BookOpenText, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { projects } from '../../data/projects'
import { prefersReducedMotion, useLibrary } from '../store'
import { mark, PLATES } from '../world/caseShelf'

// What goes with the case books on the shelf. Pointing at one hangs its picture above it and its story below, on a line
// that runs through the book and swings along to the next. While one is held open, a small plaque says what can be done.

export function BookGuide() {
  const held = useLibrary((s) => !!s.book && s.entry === 'inside')
  return (
    <>
      {held && <span hidden data-lib-held />}
      <Preview />
      <Plaque />
    </>
  )
}

function Preview() {
  const slug = useLibrary((s) => (!s.zone && s.entry === 'inside' && s.hover?.id.startsWith('book:') ? s.hover.id.slice(5) : null))
  const root = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState<string | null>(null)
  if (slug && slug !== shown) setShown(slug)

  useEffect(() => {
    if (!slug) return
    let raf = 0
    let last = performance.now()
    const el = root.current!
    const still = prefersReducedMotion()
    // It arrives where the pointer is, and swings from book to book after that.
    const was = el.dataset.x ? Number(el.dataset.x) : null
    let x = was
    let v = 0
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.03, (t - last) / 1000)
      last = t
      if (mark.id !== slug) return
      if (x === null || still) x = mark.x
      v += ((mark.x - x) * 130 - v * 17) * dt
      x += v * dt
      el.dataset.x = String(x)
      el.style.setProperty('--x', `${x.toFixed(1)}px`)
      el.style.setProperty('--at', `${mark.x.toFixed(1)}px`)
      el.style.setProperty('--top', `${mark.top.toFixed(1)}px`)
      el.style.setProperty('--bottom', `${mark.bottom.toFixed(1)}px`)
      el.style.setProperty('--swing', `${Math.max(-7, Math.min(7, -v * 0.012)).toFixed(2)}deg`)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [slug])
  useEffect(() => {
    if (slug) return
    const t = window.setTimeout(() => delete root.current?.dataset.x, 300)
    return () => window.clearTimeout(t)
  }, [slug])

  const p = projects.find((q) => q.slug === shown)
  return (
    <div ref={root} className="lib-book-hover" data-show={!!slug} aria-hidden>
      {p && (
        <>
          <div className="lib-book-picture">
            {projects.map((q) =>
              PLATES[q.slug] ? (
                <img key={q.slug} src={PLATES[q.slug][0]} alt="" data-on={q.slug === p.slug} decoding="async" />
              ) : (
                <span key={q.slug} data-on={q.slug === p.slug} className="lib-title">
                  {q.title}
                </span>
              ),
            )}
          </div>
          <i />
          <i />
          <div key={p.slug} className="lib-book-blurb">
            <p className="lib-title">{p.title}</p>
            <p>{p.kicker}</p>
            <p>{p.summary}</p>
          </div>
        </>
      )}
    </div>
  )
}

function Plaque() {
  const book = useLibrary((s) => (s.entry === 'inside' && !s.reading ? s.book : null))
  const openBook = useLibrary((s) => s.openBook)
  const putBack = useLibrary((s) => s.closeZone)
  const read = useRef<HTMLButtonElement>(null)
  const i = projects.findIndex((p) => p.slug === book)
  const [last, setLast] = useState(0)
  if (i >= 0 && i !== last) setLast(i)
  const p = projects[last]
  const to = (by: number) => projects[(last + by + projects.length) % projects.length]

  useEffect(() => {
    if (!book) return
    read.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!by) return
      const at = projects.findIndex((q) => q.slug === book)
      openBook(projects[(at + by + projects.length) % projects.length].slug)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [book, openBook])

  return (
    <section aria-label="The book in your hands" className="lib-walnut lib-book-bar" data-show={!!book} inert={!book}>
      <p className="sr-only" aria-live="polite">
        {book ? `${p.title}. ${p.summary}` : ''}
      </p>
      <button type="button" className="lib-icon-btn" aria-label={`Previous book: ${to(-1).title}`} title={to(-1).title} onClick={() => openBook(to(-1).slug)}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button ref={read} type="button" className="lib-book-read" onClick={() => openBook(p.slug, true)}>
        <BookOpenText className="size-5" aria-hidden />
        Read the case study
      </button>
      <button type="button" className="lib-icon-btn" aria-label={`Next book: ${to(1).title}`} title={to(1).title} onClick={() => openBook(to(1).slug)}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
      <button type="button" className="lib-icon-btn lib-book-back" aria-label="Put the book back" title="Put it back (Esc)" onClick={putBack}>
        <X className="size-5" aria-hidden />
      </button>
    </section>
  )
}
