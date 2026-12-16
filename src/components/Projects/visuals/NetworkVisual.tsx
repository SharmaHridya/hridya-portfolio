import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Frame } from './Frame'

const NODES = [
  { id: 'L1', x: 150, y: 60 },
  { id: 'L2', x: 250, y: 120 },
  { id: 'L3', x: 220, y: 230 },
  { id: 'L4', x: 85, y: 230 },
  { id: 'L5', x: 50, y: 120 },
]
const CHUNKS = [
  { id: 'A', home: [0, 1, 2] },
  { id: 'B', home: [1, 3, 4] },
  { id: 'C', home: [0, 2, 4] },
]

/**
 * Click a laptop to switch it off. Every chunk it held is copied from a survivor to a
 * live laptop that doesn't have it yet, so each chunk stays at three copies.
 */
export function NetworkVisual() {
  const [down, setDown] = useState<number[]>([])

  const { holders, repairs } = useMemo(() => {
    const repairs: { from: number; to: number }[] = []
    const holders = CHUNKS.map((c) => {
      const alive = c.home.filter((n) => !down.includes(n))
      const result = [...alive]
      for (let n = 0; n < NODES.length && result.length < 3; n++) {
        if (!down.includes(n) && !result.includes(n)) {
          repairs.push({ from: alive[0], to: n })
          result.push(n)
        }
      }
      return result
    })
    return { holders, repairs }
  }, [down])

  const toggle = (i: number) =>
    setDown((d) => (d.includes(i) ? d.filter((n) => n !== i) : d.length >= 2 ? d : [...d, i]))

  const status = down.length === 0 ? 'All laptops up · 3 copies each' : `${down.map((n) => NODES[n].id).join(', ')} off · copies repaired on survivors`

  return (
    <Frame title="minimol · 5-node cluster" note="Click a laptop">
      <div className="flex h-full flex-col p-3">
        <svg viewBox="0 0 300 290" className="min-h-0 w-full flex-1" role="group" aria-label="Peer-to-peer cluster. Switch laptops off to see chunks repaired.">
          {NODES.flatMap((a, i) =>
            NODES.slice(i + 1).map((b, k) => {
              const j = i + 1 + k
              const dead = down.includes(i) || down.includes(j)
              return (
                <line
                  key={`${i}-${j}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  className="stroke-ink"
                  strokeWidth={0.75}
                  strokeOpacity={dead ? 0.08 : 0.22}
                  strokeDasharray={dead ? '2 4' : undefined}
                />
              )
            }),
          )}
          {repairs.map((r, k) => (
            <motion.line
              key={`r-${k}-${r.to}`}
              x1={NODES[r.from].x}
              y1={NODES[r.from].y}
              x2={NODES[r.to].x}
              y2={NODES[r.to].y}
              className="dash-flow stroke-accent"
              strokeWidth={1.25}
              style={{ animationDuration: '4s' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            />
          ))}
          {NODES.map((n, i) => {
            const off = down.includes(i)
            const held = CHUNKS.filter((_, c) => holders[c].includes(i))
            return (
              <g
                key={n.id}
                role="button"
                tabIndex={0}
                aria-pressed={off}
                aria-label={`Laptop ${n.id}, ${off ? 'off' : 'on'}. Holds chunks ${held.map((c) => c.id).join(', ') || 'none'}.`}
                onClick={() => toggle(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggle(i)
                  }
                }}
                className="cursor-pointer outline-none"
              >
                <rect
                  x={n.x - 26}
                  y={n.y - 17}
                  width={52}
                  height={34}
                  rx={2}
                  className={off ? 'fill-paper stroke-muted/50' : 'fill-paper stroke-ink/70'}
                  strokeWidth={0.9}
                  strokeDasharray={off ? '3 3' : undefined}
                />
                <text x={n.x} y={n.y - 2} textAnchor="middle" fontSize="10" className={`font-mono ${off ? 'fill-muted/50' : 'fill-ink'}`}>
                  {n.id}
                </text>
                {/* Chunk letters; copies made by the repair are set in the accent. */}
                <text x={n.x} y={n.y + 11} textAnchor="middle" fontSize="7.5" letterSpacing="0.06em" className="font-mono">
                  {held.map((c, k) => (
                    <tspan key={c.id} className={c.home.includes(i) ? 'fill-muted' : 'fill-accent'}>
                      {k > 0 ? ' ' : ''}
                      {c.id}
                    </tspan>
                  ))}
                </text>
              </g>
            )
          })}
        </svg>
        <div className="flex items-center justify-between gap-2 px-1 font-mono text-[0.62rem]">
          <span className="text-ink/75" aria-live="polite">
            {status}
          </span>
          {down.length > 0 && (
            <button onClick={() => setDown([])} className="link-underline shrink-0 text-muted transition-colors hover:text-ink">
              Reset
            </button>
          )}
        </div>
      </div>
    </Frame>
  )
}
