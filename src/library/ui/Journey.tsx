import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { byDate, milestones, type Milestone, type Sketch } from '../../data/timeline'

// The learning log: a trail down the page, newest first, with a small ink sketch at each stop. The trail and the sketches
// draw themselves as they are reached; the details of a stop unfold when it is tapped.

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`

/** Each on a 96 by 96 square, stroke by stroke. */
const SKETCHES: Record<Sketch, string[]> = {
  campus: ['M14 40L48 20 82 40Z', 'M24 40V70M40 40V70M56 40V70M72 40V70', 'M14 72H82M10 79H86', 'M48 20V7L60 11 48 15'],
  tree: [dot(48, 18, 7), 'M43 23L31 42M53 23L65 42', dot(27, 48, 7), dot(69, 48, 7), 'M24 54L18 70M31 54L38 70M69 55V69', dot(16, 77, 7), dot(41, 77, 7), dot(69, 77, 7)],
  browser: ['M12 20H84V76H12Z', 'M12 34H84', 'M19 27h1M26 27h1M33 27h1', 'M44 44L66 54 56 57 52 67Z'],
  atom: ['M84 48A36 14 0 1 1 12 48A36 14 0 1 1 84 48', 'M66 79A36 14 60 1 1 30 17A36 14 60 1 1 66 79', 'M30 79A36 14 120 1 1 66 17A36 14 120 1 1 30 79', dot(48, 48, 4)],
  quill: ['M18 56H52V82H18Z', 'M26 56V48H44V56', 'M18 68C26 64 30 71 37 68S47 66 52 68', 'M38 52C48 30 66 14 86 9 83 30 66 45 45 49', 'M38 52L72 22'],
  satellite: ['M50 38L62 50 50 62 38 50Z', 'M18 30L30 18 42 30 30 42Z', 'M24 24L36 36M36 24L24 36', 'M58 70L70 58 82 70 70 82Z', 'M64 64L76 76M76 64L64 76', 'M39 39L44 44M56 56L61 61', 'M68 36A10 10 0 0 0 60 28M80 34A24 24 0 0 0 62 16'],
  cart: ['M8 18H20L32 60H72L83 29H23', 'M41 29L45 60M57 29V60M71 29L66 60', dot(39, 74, 5), dot(66, 74, 5)],
  protractor: ['M12 64A36 36 0 0 1 84 64Z', 'M32 64A16 16 0 0 1 64 64', 'M48 28V36M23 39L28 44M73 39L68 44', 'M18 78H78M71 72L78 78 71 84'],
  lens: [dot(41, 41, 24), 'M59 59L82 82', 'M30 34H48M30 42H53M30 50H44'],
  scatter: ['M14 12V82H86', 'M20 73L82 22', dot(28, 58, 2.5), dot(38, 64, 2.5), dot(44, 46, 2.5), dot(56, 51, 2.5), dot(62, 32, 2.5), dot(74, 38, 2.5)],
  network: [dot(48, 16, 7), dot(80, 40, 7), dot(68, 78, 7), dot(28, 78, 7), dot(16, 40, 7), 'M54 20L74 36M78 47L70 71M61 78H35M26 71L18 47M22 36L42 20', 'M46 23L30 71M50 23L66 71M23 41H73'],
  mountains: ['M4 78L32 34 45 54 63 20 92 78Z', 'M24 47L31 52 39 45M53 39L61 46 72 38', 'M15 78V69M10 71L15 60 20 71ZM80 78V72M76 73L80 64 84 73Z', dot(20, 20, 8), 'M2 85H94'],
  pennant: ['M20 8V88', 'M20 14H82L69 33 82 52H20', 'M37 24L53 42M53 24L37 42', 'M11 88H29'],
}

const Drawing = ({ of }: { of: Sketch }) => (
  <svg viewBox="0 0 96 96" aria-hidden className="lib-sketch">
    {SKETCHES[of].map((d, i) => (
      <path key={i} d={d} pathLength={1} style={{ '--i': i } as CSSProperties} />
    ))}
  </svg>
)

function Stop({ m, i, last, lite, onOpenBook }: { m: Milestone; i: number; last: boolean; lite?: boolean; onOpenBook?: (slug: string) => void }) {
  const li = useRef<HTMLLIElement>(null)
  const [seen, setSeen] = useState(!!lite)
  const [open, setOpen] = useState(!!lite)
  useEffect(() => {
    if (seen || !li.current) return
    const eye = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.35 })
    eye.observe(li.current)
    return () => eye.disconnect()
  }, [seen])
  const book = m.related?.href.startsWith('/projects/') ? m.related.href.slice('/projects/'.length) : null
  const link = m.related && (
    <>
      {m.related.label} {book ? '→' : '↗'}
    </>
  )
  return (
    <li ref={li} data-seen={seen} data-open={open} data-side={i % 2 ? 'right' : 'left'} data-tint={i % 4} className="lib-stop">
      <Drawing of={m.sketch} />
      <div className="lib-stop-words">
        <p className="lib-date">{m.when}</p>
        {lite ? (
          <p className="lib-name">{m.title}</p>
        ) : (
          <button type="button" className="lib-name" aria-expanded={open} onClick={() => setOpen(!open)}>
            {m.title}
            <i aria-hidden />
          </button>
        )}
        <div className="lib-stop-more" inert={!open}>
          <div>
            <p>{m.description}</p>
            {m.related &&
              (book && !lite ? (
                <button type="button" className="lib-link" onClick={() => onOpenBook?.(book)}>
                  {link}
                </button>
              ) : (
                <a className="lib-link" href={book ? '#projects' : m.related.href} {...(book ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                  {link}
                </a>
              ))}
          </div>
        </div>
      </div>
      {!last && (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="lib-trail">
          <path d="M0 0C0 62 100 38 100 100" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </li>
  )
}

export function Journey({ lite, onOpenBook }: { lite?: boolean; onOpenBook?: (slug: string) => void }) {
  const stops = byDate(milestones)
  return (
    <ol className="lib-journey">
      {stops.map((m, i) => (
        <Stop key={m.title} m={m} i={i} last={i === stops.length - 1} lite={lite} onOpenBook={onOpenBook} />
      ))}
    </ol>
  )
}
