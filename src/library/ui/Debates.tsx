import { useEffect, useState, type CSSProperties } from 'react'
import { debates, type Debate } from '../../data/debates'
import { prefersReducedMotion } from '../store'
import '../debates.css'

// The chess corner: every question is a short game. The visitor picks a side and opens; the other side answers, and each
// move writes one line on the score sheet. Their side wins, unless they change their mind.

type Point = [number, number]
const COLS = 8
const ROWS = 3

/** Where a spot on the board is drawn, seen from a chair at its long side. Squares are counted from the far left. */
function at(col: number, row: number) {
  const t = row / ROWS
  const half = 196 + 48 * t
  return { x: 260 + (col / COLS - 0.5) * 2 * half, y: 98 + 78 * t + 14 * t * t, size: half / 244 }
}
const quad = (c: number, r: number) =>
  [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

/** A turned piece from half of its outline, foot first. */
const turned = (half: Point[]) => {
  const right = half.map(([x, y]) => `${x} ${y}`).join('L')
  const left = [...half].reverse().map(([x, y]) => `${-x} ${y}`).join('L')
  return `M${right}L${left}Z`
}
const FOOT: Point[] = [[17, 0], [17, -6], [14, -9], [13, -13]]
const SHAPES = {
  pawn: [turned([...FOOT, [8, -19], [5.5, -29], [9, -32], [9, -35], [4, -36]]), 'M-9.5 -44a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0'],
  king: [turned([...FOOT, [9, -20], [7, -44], [11.5, -48], [11.5, -52], [8, -54], [12, -70], [7, -74], [2, -75]]), 'M-2 -74V-79H-6V-83H-2V-88H2V-83H6V-79H2V-74Z'],
  knight: [turned([...FOOT, [11, -16]]), 'M-11 -14C-12 -26 -2 -30 -2 -37C-6 -34 -9 -31 -14 -31C-18 -31 -20 -35 -18 -39C-14 -44 -12 -49 -9 -54L-9 -62L-3 -57C9 -56 15 -44 14 -30C13.500 -23 12 -19 11 -14Z'],
} as const
type Kind = keyof typeof SHAPES

/** White's half of the table; Black's is its mirror image. `move` is the turn on which a piece goes, if it does. */
const SETUP: { kind: Kind; from: Point; to: Point; move?: 0 | 1 }[] = [
  { kind: 'knight', from: [1, 0], to: [2, 2], move: 1 },
  { kind: 'king', from: [0, 1], to: [0, 1] },
  { kind: 'pawn', from: [1, 2], to: [3, 2], move: 0 },
]
const PIECES = SETUP.flatMap((p) => [0, 1].map((side) => ({ ...p, side: side as 0 | 1 }))).sort((a, b) => a.from[1] - b.from[1])

type Game = { side: 0 | 1; first: 0 | 1; moves: number }
const played = (g: Game | undefined, side: 0 | 1) => (g ? Math.floor((g.moves + (g.first === side ? 1 : 0)) / 2) : 0)

function Shape({ kind, side }: { kind: Kind; side: 0 | 1 }) {
  return (
    <g data-side={side} className="lib-piece-shape">
      {SHAPES[kind].map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  )
}

function Board({ game }: { game?: Game }) {
  const over = game?.moves === 4
  return (
    <svg viewBox="0 30 520 184" className="lib-board" role="img" aria-label={over ? 'The board after the game' : 'A chessboard, set for a short game'}>
      <defs>
        <linearGradient id="lib-ivory" x1="0" x2="1">
          <stop offset="0" stopColor="#fff9ea" />
          <stop offset="0.45" stopColor="#f3e4c1" />
          <stop offset="1" stopColor="#bd9c66" />
        </linearGradient>
        <linearGradient id="lib-ebony" x1="0" x2="1">
          <stop offset="0" stopColor="#855239" />
          <stop offset="0.4" stopColor="#4a2a1b" />
          <stop offset="1" stopColor="#1d100a" />
        </linearGradient>
      </defs>
      <path className="lib-board-edge" d="M54 90H466L516 194V208Q516 212 512 212H8Q4 212 4 208V194Z" />
      <path className="lib-board-rim" d="M54 90H466L516 194H4Z" />
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const [c, r] = [i % COLS, Math.floor(i / COLS)]
        return <polygon key={i} points={quad(c, r)} fill={(c + r) % 2 ? '#7a4a2e' : '#e3c591'} />
      })}
      {PIECES.map((p) => {
        const gone = p.move !== undefined && played(game, p.side) > p.move
        const [col, row] = gone ? p.to : p.from
        const { x, y, size } = at((p.side ? COLS - 1 - col : col) + 0.5, row + 0.72)
        return (
          <g key={p.kind + p.side} className="lib-piece" data-fallen={over && p.kind === 'king' && p.side !== game.side} style={{ transform: `translate(${x}px, ${y}px) scale(${size * 1.06})` }}>
            <ellipse rx="19" ry="5" cy="1" className="lib-piece-shadow" />
            <g key={String(gone)} className={gone ? 'lib-piece-hop' : undefined}>
              <g className="lib-piece-body">
                <g transform={p.kind === 'knight' && !p.side ? 'scale(-1 1)' : undefined}>
                  <Shape kind={p.kind} side={p.side} />
                </g>
              </g>
            </g>
          </g>
        )
      })}
    </svg>
  )
}

function Match({ d, game, onPick }: { d: Debate; game?: Game; onPick: (side: 0 | 1) => void }) {
  const over = game?.moves === 4
  return (
    <>
      <h3 className="lib-title lib-debate-question">{d.question}</h3>
      <Board game={game} />
      <p className="lib-debate-end" role="status">
        {!game ? 'Pick a side. The other one answers back.' : over ? 'Your side wins. Changed your mind? Switch.' : 'Playing…'}
      </p>
      <div className="lib-sides" data-picked={game ? game.side : undefined}>
        {d.sides.map((s, i) => {
          const side = i as 0 | 1
          return (
            <div key={side}>
              <button type="button" className="lib-side" aria-pressed={game?.side === side} onClick={() => onPick(side)}>
                <svg viewBox="-20 -58 40 60" aria-hidden>
                  <Shape kind="pawn" side={side} />
                </svg>
                {s.name}
              </button>
              <ol aria-live="polite">
                {s.points.slice(0, played(game, side)).map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            </div>
          )
        })}
      </div>
      {over && d.mine && (
        <p className="lib-debate-mine">
          <b>My take</b> {d.mine}
        </p>
      )}
    </>
  )
}

export function Debates({ lite }: { lite?: boolean }) {
  const [now, setNow] = useState(0)
  const [games, setGames] = useState<Record<string, Game>>({})
  const d = debates[now]
  const game = games[d.id]
  const moves = game?.moves

  // Turn by turn: theirs first, then the answer.
  useEffect(() => {
    if (moves === undefined || moves >= 4) return
    const t = window.setTimeout(() => setGames((g) => ({ ...g, [d.id]: { ...g[d.id], moves: moves + 1 } })), 1250)
    return () => window.clearTimeout(t)
  }, [d.id, moves])

  const pick = (side: 0 | 1) => setGames((g) => ({ ...g, [d.id]: g[d.id] ? { ...g[d.id], side } : { side, first: side, moves: prefersReducedMotion() ? 4 : 1 } }))

  if (lite)
    return (
      <ul className="lib-rows">
        {debates.map((q) => (
          <li key={q.id}>
            <p className="lib-name">{q.question}</p>
            {q.sides.map((s) => (
              <p key={s.name} className="mt-1">
                <b>{s.name}.</b> {s.points.join(' ')}
              </p>
            ))}
            {q.mine && <p className="mt-1 italic">My take: {q.mine}</p>}
          </li>
        ))}
      </ul>
    )

  return (
    <div className="lib-debate">
      <Match d={d} game={game} onPick={pick} />
      <nav aria-label="Questions" className="lib-debate-nav">
        <div>
          {debates.map((q, i) => (
            <button key={q.id} type="button" aria-label={`Question ${i + 1}: ${q.question}`} aria-current={i === now} onClick={() => setNow(i)} style={{ '--i': i } as CSSProperties}>
              {games[q.id] || i === now ? (
                <svg viewBox="-20 -58 40 62" aria-hidden data-waiting={!games[q.id]}>
                  <Shape kind="pawn" side={games[q.id]?.side ?? 0} />
                </svg>
              ) : null}
            </button>
          ))}
        </div>
        <button type="button" className={`lib-btn ${moves === 4 ? 'lib-btn-primary' : 'lib-btn-ghost'}`} onClick={() => setNow((now + 1) % debates.length)}>
          Next question <span aria-hidden>→</span>
        </button>
      </nav>
    </div>
  )
}
