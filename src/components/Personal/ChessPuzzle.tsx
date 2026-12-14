import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../utils/format'

/* The Opera Game, Paris 1858: Paul Morphy (White) against the Duke of Brunswick and Count Isouard.
   Position after 15…Nxd7. White mates in two: 16.Qb8+ Nxb8 17.Rd8#.
   The board knows how pieces move (no check detection), so a legal but wrong move gets a different reply from an impossible one. */

type Piece = { c: 'w' | 'b'; t: 'k' | 'q' | 'r' | 'b' | 'n' | 'p' }
type Board = (Piece | null)[] // index = rank * 8 + file, rank 0 = the first rank

const sq = (s: string) => (Number(s[1]) - 1) * 8 + (s.charCodeAt(0) - 97)
const name = (i: number) => String.fromCharCode(97 + (i % 8)) + (Math.floor(i / 8) + 1)

function start(): Board {
  const b: Board = Array(64).fill(null)
  const put = (c: Piece['c'], list: string) =>
    list.split(' ').forEach((p) => {
      const t = (p.length === 3 ? p[0].toLowerCase() : 'p') as Piece['t']
      b[sq(p.slice(-2))] = { c, t }
    })
  put('w', 'Kc1 Qb3 Rd1 Bg5 a2 b2 c2 e4 f2 g2 h2')
  put('b', 'Ke8 Qe6 Rh8 Bf8 Nd7 a7 e5 f7 g7 h7')
  return b
}

function targets(b: Board, from: number): number[] {
  const p = b[from]
  if (!p) return []
  const f = from % 8
  const r = Math.floor(from / 8)
  const out: number[] = []
  const at = (ff: number, rr: number) => (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 ? rr * 8 + ff : -1)
  const tryAdd = (i: number) => {
    if (i < 0) return false
    const q = b[i]
    if (!q) {
      out.push(i)
      return true
    }
    if (q.c !== p.c) out.push(i)
    return false
  }
  const slide = (dirs: number[][]) =>
    dirs.forEach(([df, dr]) => {
      for (let k = 1; k < 8 && tryAdd(at(f + df * k, r + dr * k)); k++);
    })
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  if (p.t === 'r') slide(ORTHO)
  if (p.t === 'b') slide(DIAG)
  if (p.t === 'q') slide([...ORTHO, ...DIAG])
  if (p.t === 'k') [...ORTHO, ...DIAG].forEach(([df, dr]) => tryAdd(at(f + df, r + dr)))
  if (p.t === 'n') [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([df, dr]) => tryAdd(at(f + df, r + dr)))
  if (p.t === 'p') {
    const d = p.c === 'w' ? 1 : -1
    const one = at(f, r + d)
    if (one >= 0 && !b[one]) {
      out.push(one)
      const two = at(f, r + 2 * d)
      if ((p.c === 'w' ? r === 1 : r === 6) && two >= 0 && !b[two]) out.push(two)
    }
    for (const df of [-1, 1]) {
      const i = at(f + df, r + d)
      if (i >= 0 && b[i] && b[i]!.c !== p.c) out.push(i)
    }
  }
  return out
}

const GLYPH: Record<Piece['t'], string> = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const WORD: Record<Piece['t'], string> = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }

const SOLUTION = [
  { from: 'b3', to: 'b8', san: '16.Qb8+', reply: { from: 'd7', to: 'b8', san: 'Nxb8' } },
  { from: 'd1', to: 'd8', san: '17.Rd8#' },
]

type Phase = 'move1' | 'reply' | 'move2' | 'mate'

export function ChessPuzzle() {
  const reduce = useReducedMotion()
  const [board, setBoard] = useState<Board>(start)
  const [phase, setPhase] = useState<Phase>('move1')
  const [sel, setSel] = useState<number | null>(null)
  const [last, setLast] = useState<number[]>([])
  const [msg, setMsg] = useState('White to move. Mate in two.')
  const [log, setLog] = useState<string[]>([])
  const [hint, setHint] = useState(false)
  const [focus, setFocus] = useState(sq('b3'))
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  const timer = useRef<number | undefined>(undefined)
  const busy = useRef(false)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const legal = sel !== null ? targets(board, sel) : []
  const step = phase === 'move1' ? SOLUTION[0] : phase === 'move2' ? SOLUTION[1] : null

  const move = (b: Board, from: number, to: number) => {
    const n = b.slice()
    n[to] = n[from]
    n[from] = null
    return n
  }

  const reset = () => {
    window.clearTimeout(timer.current)
    busy.current = false
    setBoard(start())
    setPhase('move1')
    setSel(null)
    setLast([])
    setLog([])
    setHint(false)
    setMsg('White to move. Mate in two.')
  }

  const click = (i: number) => {
    if (!step || busy.current) return
    const p = board[i]
    if (p?.c === 'w') {
      setSel(i === sel ? null : i)
      return
    }
    if (sel === null) {
      setMsg(p ? 'That’s a Black piece. You’re playing White.' : 'Pick a White piece first.')
      return
    }
    if (!legal.includes(i)) {
      setMsg(`The ${WORD[board[sel]!.t]} can’t go to ${name(i)}.`)
      return
    }
    if (name(sel) !== step.from || name(i) !== step.to) {
      // A legal move, but not the one that wins by force: show it, then put it back.
      const tried = move(board, sel, i)
      const before = board
      setBoard(tried)
      setLast([sel, i])
      setSel(null)
      setMsg(`${WORD[board[sel]!.t][0].toUpperCase() + WORD[board[sel]!.t].slice(1)} to ${name(i)} is legal, but Black survives it. Try again.`)
      window.clearTimeout(timer.current)
      busy.current = true
      timer.current = window.setTimeout(() => {
        busy.current = false
        setBoard(before)
        setLast([])
      }, reduce ? 0 : 900)
      return
    }
    const after = move(board, sel, i)
    setBoard(after)
    setLast([sel, i])
    setSel(null)
    setHint(false)
    setLog((l) => [...l, step.san])
    if (phase === 'move1') {
      setPhase('reply')
      setMsg('Check, and it’s a queen sacrifice. Black has only one answer…')
      const r = SOLUTION[0].reply!
      timer.current = window.setTimeout(
        () => {
          setBoard((b) => move(b, sq(r.from), sq(r.to)))
          setLast([sq(r.from), sq(r.to)])
          setLog((l) => [...l, r.san])
          setPhase('move2')
          setFocus(sq('d1'))
          setMsg('16…Nxb8, forced. The d-file is open now. Finish it.')
        },
        reduce ? 0 : 700,
      )
    } else {
      setPhase('mate')
      setMsg('Checkmate. That is how the game ended, in 1858: the bishop on g5 covers e7 and d8, the rook does the rest.')
    }
  }

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const f = i % 8
    const r = Math.floor(i / 8)
    const go = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]
    if (!go) return
    e.preventDefault()
    const nf = Math.min(7, Math.max(0, f + go[0]))
    const nr = Math.min(7, Math.max(0, r + go[1]))
    const n = nr * 8 + nf
    setFocus(n)
    cells.current[n]?.focus()
  }

  const hintFrom = hint && step ? sq(step.from) : -1

  return (
    <div className="grid gap-y-8 md:grid-cols-12 md:gap-x-10">
      <div className="md:col-span-7">
        <div className="grid grid-cols-[1.1rem_1fr] gap-1">
          <div className="grid grid-rows-8 font-mono text-[0.7rem] text-muted" aria-hidden>
            {[8, 7, 6, 5, 4, 3, 2, 1].map((n) => (
              <span key={n} className="flex items-center">
                {n}
              </span>
            ))}
          </div>
          <div role="grid" aria-label="Chess board, White at the bottom. Use the arrow keys to move between squares and Enter to select." className="grid aspect-square grid-cols-8 border border-line">
            {Array.from({ length: 64 }, (_, k) => {
              const r = 7 - Math.floor(k / 8)
              const f = k % 8
              const i = r * 8 + f
              const p = board[i]
              const dark = (r + f) % 2 === 0
              const isTarget = legal.includes(i)
              return (
                <button
                  key={i}
                  ref={(el) => {
                    cells.current[i] = el
                  }}
                  type="button"
                  role="gridcell"
                  tabIndex={i === focus ? 0 : -1}
                  onFocus={() => setFocus(i)}
                  onKeyDown={(e) => onKey(e, i)}
                  onClick={() => click(i)}
                  aria-label={`${name(i)}${p ? `, ${p.c === 'w' ? 'white' : 'black'} ${WORD[p.t]}` : ''}${sel === i ? ', selected' : ''}${isTarget ? ', can move here' : ''}`}
                  aria-pressed={sel === i}
                  className={cn(
                    'relative flex items-center justify-center outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset',
                    dark ? 'bg-[#26282b]' : 'bg-[#34363a]',
                    last.includes(i) && 'bg-accent/25',
                    sel === i && 'ring-2 ring-accent ring-inset',
                    hintFrom === i && 'ring-2 ring-accent/70 ring-inset motion-safe:animate-pulse',
                  )}
                >
                  {p && (
                    <span
                      aria-hidden
                      className={cn(
                        'leading-none select-none [font-family:"Apple_Symbols","Segoe_UI_Symbol","Noto_Sans_Symbols_2","DejaVu_Sans",serif] [font-variant-emoji:text] text-[clamp(1.4rem,5.2vw,2.9rem)]',
                        p.c === 'w' ? 'text-[#efece4]' : 'text-[#0d0e0f] [-webkit-text-stroke:0.7px_#7d8079]',
                      )}
                    >
                      {GLYPH[p.t]}
                      {'︎'}
                    </span>
                  )}
                  {isTarget && <span aria-hidden className={cn('absolute rounded-full', p ? 'inset-1 border-2 border-accent/70' : 'size-[22%] bg-accent/70')} />}
                </button>
              )
            })}
          </div>
          <span />
          <div className="grid grid-cols-8 font-mono text-[0.7rem] text-muted" aria-hidden>
            {'abcdefgh'.split('').map((c) => (
              <span key={c} className="text-center">
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col md:col-span-5">
        <p className="font-mono text-[0.78rem] text-accent">puzzle · mate in 2</p>
        <h3 className="mt-2 text-[clamp(1.8rem,2.6vw,2.4rem)] leading-[1.05] font-medium tracking-[-0.03em]">The Opera Game</h3>
        <p className="mt-4 text-[1rem] leading-relaxed text-ink/85">
          Paris, 1858. Paul Morphy, playing White from the Duke’s box during a performance, against the Duke of Brunswick and Count Isouard. Probably the most
          replayed game in chess teaching, because every move develops something. Fifteen moves in, it ends in two.
        </p>
        <p role="status" aria-live="polite" className={cn('mt-6 border-l pl-4 text-[1rem] leading-relaxed', phase === 'mate' ? 'border-accent text-ink' : 'border-line text-ink/85')}>
          {msg}
        </p>
        <p className="mt-6 font-mono text-[0.8rem] text-muted">
          moves: <span className="text-ink">{log.length ? log.join(' ') : '—'}</span>
        </p>
        <div className="mt-auto flex flex-wrap gap-1 pt-8 font-mono text-[0.8rem]">
          {step && (
            <button type="button" onClick={() => setHint(true)} className="px-2 py-1 text-ink hover:text-accent">
              hint
            </button>
          )}
          <button type="button" onClick={reset} className="px-2 py-1 text-ink hover:text-accent">
            start again
          </button>
          <a href="https://en.wikipedia.org/wiki/Opera_Game" target="_blank" rel="noreferrer" className="px-2 py-1 text-muted hover:text-ink">
            the full game ↗
          </a>
        </div>
      </div>
    </div>
  )
}
