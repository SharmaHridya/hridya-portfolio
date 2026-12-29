import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { GREET_CHOICES, prefersReducedMotion, useLibrary, type GreetChoice } from '../store'
import { desk, onto } from '../world/deskMarks'

// Hridya's welcome. There is no box: what she says is set beside her, and what the visitor can answer is written on the
// two blank pages of the book lying open between them, a line at a time, as if she were writing it for them. The line they look at is underlined, and she points to it.
// Every choice opens its shelf immediately; "I'll look around" (or just walking away) closes it.

const LINES = ['Hi! I’m Hridya.', 'What would you like to explore today?']
const CHARS = LINES.join('').length
type Answer = { label: string; note: string; /** A doodle, on a 24 by 24 square. */ sketch: string; choice: GreetChoice | null }
const NOTES: Record<string, [note: string, sketch: string]> = {
  projects: ['things I’ve built', 'M4 19.5c2.6-1.4 5.4-1.4 8 0 2.6-1.4 5.4-1.4 8 0V6c-2.6-1.4-5.4-1.4-8 0-2.6-1.4-5.4-1.4-8 0zM12 6v13.5M6.6 9.4l2.8-.2M6.6 12.4l2.8-.2M14.6 9.2l2.8.2'],
  about: ['the short version', 'M12 11.6a4 4 0 1 0-.1 0M4.6 20c.6-4.4 3.6-6.2 7.4-6.2s6.8 1.8 7.4 6.200M9 7.400h2.200M12.8 7.400H15'],
  experience: ['beyond the code', 'M12 14.600a5.2 5.2 0 1 0-.1 0M8.8 13.600L7 21l5-2.600L17 21l-1.8-7.400M10 9.400l1.5 1.5 2.7-3'],
  skills: ['what’s in my toolbox', 'M14.6 6.200a4 4 0 0 1 5-1.600l-2.7 2.7.3 2 2 .3 2.5-2.500a4.1 4.1 0 0 1-5.7 5L8.2 20a2 2 0 0 1-3-3l7.9-7.600a4 4 0 0 1 1.5-3.200z'],
  contact: ['send me a letter', 'M3.6 6.400h16.900l-.2 11.800H3.800zM3.8 6.600l8.3 6.6 8.2-6.600M4 18l5.7-6.200M20.2 18l-5.6-6.2'],
}
const ANSWERS: Answer[] = [
  ...GREET_CHOICES.map((c) => ({ label: c.label, note: NOTES[c.id][0], sketch: NOTES[c.id][1], choice: c })),
  { label: 'Just looking', note: 'no rush, wander', sketch: 'M8.2 12.500c2-.2 2.6-2.3 2.2-4.700C10 5.3 8.6 3.6 7 4.200s-1.7 2.9-1.1 5.200c.4 1.7 1 3.2 2.3 3.100zM6.7 14.600l2.9-.5c.6 1.3.3 2.7-.9 2.900s-1.9-1-2-2.400zM16.3 15.500c-1.9-.5-2.2-2.6-1.5-4.9.8-2.4 2.4-3.9 3.9-3.100s1.4 3 .5 5.200c-.6 1.7-1.5 3-2.9 2.800zM17.5 17.700l-2.8-.8c-.8 1.2-.6 2.6.5 3s2-.8 2.3-2.200z', choice: null },
]

export function Dialogue() {
  const greeting = useLibrary((s) => s.greeting)
  const choose = useLibrary((s) => s.chooseGreeting)
  const open = greeting === 'talking'
  const [typed, setTyped] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const said = useRef<HTMLParagraphElement>(null)
  const pages = useRef<(HTMLUListElement | null)[]>([])

  useEffect(() => {
    if (!open) return
    root.current?.focus({ preventScroll: true })
    if (prefersReducedMotion()) {
      setTyped(CHARS)
      return
    }
    setTyped(0)
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setTyped(i)
      if (i >= CHARS) window.clearInterval(id)
    }, 28)
    return () => window.clearInterval(id)
  }, [open])

  // The words stay on the pages, and by her side, wherever those are on the screen.
  useEffect(() => {
    desk.line = -1
    if (!open) return
    let raf = 0
    const from = desk.seen
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (desk.seen === from) return
      ;[desk.left, desk.right].forEach((q, i) => {
        const el = pages.current[i]
        if (!el) return
        const w = (q[2] - q[0] + q[4] - q[6]) / 2
        const h = (q[5] - q[3] + q[7] - q[1]) / 2
        el.style.width = `${w}px`
        el.style.height = `${h}px`
        const px = Math.min(h * 0.168, w * 0.152)
        el.style.fontSize = `${px}px`
        // On a small page the names have it to themselves.
        el.dataset.small = String(px < 18)
        el.style.transform = onto(w, h, q)
      })
      const s = said.current!.style
      s.setProperty('--bx', `${desk.beside[0]}px`)
      s.setProperty('--by', `${desk.beside[1]}px`)
      s.setProperty('--ay', `${desk.above[1]}px`)
      root.current!.dataset.placed = 'true'
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [open])

  const done = typed >= CHARS
  return (
    <div ref={root} role="dialog" tabIndex={-1} aria-labelledby="lib-hridya-line" inert={!open} data-show={open} className="lib-welcome">
      <p ref={said} id="lib-hridya-line" className="lib-said" aria-label={LINES.join(' ')}>
        {LINES.map((line, i) => {
          const n = Math.max(0, typed - (i ? LINES[0].length : 0))
          // The rest is there but unseen, so nothing moves as she talks.
          return (
            <span key={line} aria-hidden>
              {line.slice(0, n)}
              <span className="invisible">{line.slice(n)}</span>
            </span>
          )
        })}
      </p>
      {[0, 1].map((side) => (
        <ul key={side} ref={(el) => void (pages.current[side] = el)} data-written={open && done} className="lib-answers">
          {ANSWERS.slice(side * 3, side * 3 + 3).map((a, i) => (
            <li key={a.label}>
              <button
                type="button"
                disabled={!done}
                style={{ '--i': side * 3 + i } as CSSProperties}
                onClick={() => choose(a.choice)}
                onPointerEnter={(e) => e.pointerType === 'mouse' && (desk.line = side * 3 + i)}
                onPointerLeave={() => (desk.line = -1)}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && (desk.line = side * 3 + i)}
                onBlur={() => (desk.line = -1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={a.sketch} pathLength={1} />
                </svg>
                <span>
                  <b>{a.label}</b>
                  <small>{a.note}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}

/** Her one-line reply after a choice, shown for a few seconds. */
export function DialogueReply() {
  const reply = useLibrary((s) => s.greetReply)
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!reply) return
    setShow(true)
    const t = window.setTimeout(() => setShow(false), 3600)
    return () => window.clearTimeout(t)
  }, [reply])
  return (
    <p data-show={show} aria-live="polite" className="lib-said lib-reply">
      {reply?.text}
    </p>
  )
}
