import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { GREET_CHOICES, prefersReducedMotion, useLibrary, type GreetChoice } from '../store'
import { desk, onto } from '../world/deskMarks'

// Hridya's welcome. There is no box: what she says is set beside her, and what the visitor can answer is written on the
// two blank pages of the book lying open between them, a line at a time, as if she were writing it for them.
// Every choice opens its shelf immediately; "I'll look around" (or just walking away) closes it.

const LINES = ['Hi! I’m Hridya.', 'What would you like to explore today?']
const CHARS = LINES.join('').length
const ANSWERS: { label: string; choice: GreetChoice | null }[] = [...GREET_CHOICES.map((c) => ({ label: c.label, choice: c })), { label: 'I’ll look around', choice: null }]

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
        el.style.fontSize = `${Math.min(h * 0.205, w * 0.155)}px`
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
              <button type="button" disabled={!done} style={{ '--i': side * 3 + i } as CSSProperties} onClick={() => choose(a.choice)}>
                <span>{a.label}</span>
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
