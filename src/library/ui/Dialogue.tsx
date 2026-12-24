import { useEffect, useRef, useState } from 'react'
import { GREET_CHOICES, prefersReducedMotion, useLibrary } from '../store'

// Hridya's welcome, as a cozy game dialogue box: her name tag, the line typed out, then the choices.
// Every choice opens its shelf immediately; "look around" (or just walking away) closes it.

const LINE = 'Hi! I’m Hridya. What would you like to explore today?'

export function Dialogue() {
  const greeting = useLibrary((s) => s.greeting)
  const choose = useLibrary((s) => s.chooseGreeting)
  const open = greeting === 'talking'
  const [typed, setTyped] = useState(0)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    if (prefersReducedMotion()) {
      setTyped(LINE.length)
      return
    }
    setTyped(0)
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setTyped(i)
      if (i >= LINE.length) window.clearInterval(id)
    }, 28)
    return () => window.clearInterval(id)
  }, [open])

  const done = typed >= LINE.length
  useEffect(() => {
    if (open && done) first.current?.focus({ preventScroll: true })
  }, [open, done])

  return (
    <div
      role="dialog"
      aria-labelledby="lib-hridya-line"
      aria-hidden={!open}
      inert={!open}
      data-show={open}
      className="lib-fade lib-paper lib-card absolute bottom-4 left-1/2 z-30 w-[min(40rem,calc(100%-2rem))] -translate-x-1/2 px-6 pb-5 pt-7 sm:bottom-8"
    >
      <p className="absolute -top-3.5 left-6 rounded-full bg-[#33493a] px-4 py-1 font-serif text-[1.05rem] font-semibold text-[#f6eedd] shadow">Hridya</p>
      <p id="lib-hridya-line" className="min-h-[3.2rem] font-serif text-[1.35rem] leading-snug sm:text-[1.5rem]" aria-label={LINE}>
        <span aria-hidden>{LINE.slice(0, typed)}</span>
        {!done && <span className="ml-0.5 inline-block h-5 w-[2px] translate-y-0.5 animate-pulse bg-[#33493a]" aria-hidden />}
      </p>
      <div data-show={done} className="lib-fade mt-4 flex flex-wrap gap-2">
        {GREET_CHOICES.map((c, i) => (
          <button key={c.id} ref={i === 0 ? first : undefined} type="button" tabIndex={open && done ? 0 : -1} className="lib-btn lib-btn-primary !py-2.5" onClick={() => choose(c)}>
            {c.label}
          </button>
        ))}
        <button type="button" tabIndex={open && done ? 0 : -1} className="lib-btn lib-btn-ghost !py-2.5" onClick={() => choose(null)}>
          I’ll look around
        </button>
      </div>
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
    <div data-show={show} aria-live="polite" className="lib-fade lib-paper lib-card pointer-events-none absolute bottom-4 left-4 z-30 max-w-[22rem] px-5 py-3.5 sm:bottom-8 sm:left-8">
      <p className="font-serif text-[0.95rem] font-semibold text-[#33493a]">Hridya</p>
      <p className="mt-0.5 font-serif text-[1.1rem] leading-snug">{reply?.text}</p>
    </div>
  )
}
