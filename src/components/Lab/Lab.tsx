import { useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { rabbitHoles } from '../../data/interests'
import { dataset, type DatasetName } from '../../lib/mlp'
import { cn } from '../../utils/format'
import { datasets as lineSets, gradientDescent, leastSquares, type DatasetId } from '../../utils/regression'
import { FieldCanvas, useTrainer, type Trainer } from './classifier'

/* ─── Shared bits ────────────────────────────────────────────────────────────────────────────────────────── */

function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { v: T; t: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-x-1 gap-y-1">
      <span className="mr-2 font-mono text-[0.78rem] text-muted">{label}</span>
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          aria-pressed={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn('px-2 py-1 font-mono text-[0.8rem] transition-colors', value === o.v ? 'bg-ink text-paper' : 'text-ink hover:text-accent')}
        >
          {o.t}
        </button>
      ))}
    </div>
  )
}

function Experiment({ n, title, children, aside, id }: { n: string; title: string; children: ReactNode; aside: ReactNode; id: string }) {
  return (
    <article id={id} aria-labelledby={`${id}-title`} className="grid gap-y-10 border-t border-line py-16 md:py-24 lg:grid-cols-12 lg:gap-x-10">
      <div className="lg:col-span-4">
        <p className="font-mono text-[0.78rem] text-accent">exp. {n}</p>
        <h3 id={`${id}-title`} className="mt-2 text-[clamp(1.8rem,2.6vw,2.4rem)] leading-[1.05] font-medium tracking-[-0.03em]">
          {title}
        </h3>
        <div className="mt-5 space-y-4 text-[1rem] leading-relaxed text-ink/85">{aside}</div>
      </div>
      <div className="lg:col-span-8">{children}</div>
    </article>
  )
}

function Try({ items }: { items: string[] }) {
  return (
    <div className="border-t border-line pt-4">
      <p className="font-mono text-[0.78rem] text-muted">try</p>
      <ul className="mt-2 space-y-1.5 text-[0.98rem] text-ink/85">
        {items.map((t) => (
          <li key={t} className="relative pl-5 before:absolute before:top-[0.65em] before:left-0 before:h-px before:w-2.5 before:bg-accent">
            {t}
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ─── exp. 01 · Decision boundary + the network itself ─────────────────────────────────────────────────── */

/** The network drawn as nodes and weights: brightness and thickness are |w|, chartreuse positive, ivory negative. */
function NetworkDiagram({ trainer }: { trainer: Trainer }) {
  const [, setTick] = useState(0)
  const { subscribe, netRef } = trainer
  useEffect(() => {
    let last = 0
    return subscribe(() => {
      const now = performance.now()
      if (now - last > 120) {
        last = now
        setTick((t) => t + 1)
      }
    })
  }, [subscribe])
  const net = netRef.current
  const W = 520
  const H = 220
  const layers = net.sizes
  const xs = layers.map((_, l) => 30 + (l * (W - 60)) / (layers.length - 1))
  const ys = layers.map((n) => Array.from({ length: n }, (_, i) => H / 2 + (i - (n - 1) / 2) * Math.min(26, (H - 40) / Math.max(1, n - 1))))
  let maxW = 0.001
  net.W.forEach((w) => w.forEach((v) => (maxW = Math.max(maxW, Math.abs(v)))))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Network diagram, layer sizes ${layers.join(', ')}`}>
      {net.W.map((w, l) =>
        Array.from({ length: layers[l + 1] }, (_, j) =>
          Array.from({ length: layers[l] }, (_, i) => {
            const v = w[j * layers[l] + i]
            const k = Math.abs(v) / maxW
            return (
              <line
                key={`${l}-${j}-${i}`}
                x1={xs[l]}
                y1={ys[l][i]}
                x2={xs[l + 1]}
                y2={ys[l + 1][j]}
                stroke={v > 0 ? 'rgb(213,229,138)' : 'rgb(231,228,219)'}
                strokeOpacity={0.08 + k * 0.7}
                strokeWidth={0.4 + k * 2.2}
              />
            )
          }),
        ),
      )}
      {layers.map((n, l) =>
        Array.from({ length: n }, (_, i) => (
          <circle key={`n${l}-${i}`} cx={xs[l]} cy={ys[l][i]} r={l === 0 || l === layers.length - 1 ? 6 : 4.5} fill="#151618" stroke="rgb(231,228,219)" strokeWidth={1.2} />
        )),
      )}
      <text x={xs[0]} y={H - 6} textAnchor="middle" className="fill-[#959891] font-mono text-[10px]">
        x, y
      </text>
      <text x={xs[xs.length - 1]} y={H - 6} textAnchor="middle" className="fill-[#959891] font-mono text-[10px]">
        p(●)
      </text>
    </svg>
  )
}

const ARCHS: { v: string; t: string; sizes: number[] }[] = [
  { v: '4', t: '2·4·1', sizes: [2, 4, 1] },
  { v: '66', t: '2·6·6·1', sizes: [2, 6, 6, 1] },
  { v: '888', t: '2·8·8·8·1', sizes: [2, 8, 8, 8, 1] },
]

function DecisionBoundary() {
  const [data, setData] = useState<DatasetName>('spiral')
  const [arch, setArch] = useState('66')
  const [lr, setLr] = useState(0.03)
  const [place, setPlace] = useState<0 | 1>(1)
  const trainer = useTrainer({ sizes: [2, 6, 6, 1], points: dataset('spiral', 120), lr: 0.03 })
  const { stats, reset } = trainer
  const sizes = ARCHS.find((a) => a.v === arch)!.sizes
  return (
    <Experiment
      id="exp-boundary"
      n="01"
      title="Decision boundary"
      aside={
        <>
          <p>
            A small neural network learns to separate two classes of points, here, in your browser. Each dot in the field is the network’s
            prediction at that spot; the chartreuse line is where it’s exactly 50/50.
          </p>
          <p className="text-ink/70">
            tanh hidden layers, a sigmoid output, cross-entropy loss and Adam, written from scratch in TypeScript. The diagram underneath
            is the network itself, redrawn as its weights change.
          </p>
          <Try items={['The spiral with 2·4·1: it can’t bend enough.', 'The same spiral with 2·8·8·8·1.', 'A learning rate of 0.3, then 0.003.', 'Click a point of the wrong class into the middle of the other.']} />
        </>
      }
    >
      <div className="flex flex-col gap-3 border-b border-line pb-3">
        <Seg
          label="data"
          value={data}
          options={(['moons', 'circles', 'xor', 'spiral'] as DatasetName[]).map((d) => ({ v: d, t: d }))}
          onChange={(d) => {
            setData(d)
            reset({ points: dataset(d, d === 'spiral' ? 120 : 80), sizes })
          }}
        />
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Seg
            label="layers"
            value={arch}
            options={ARCHS.map((a) => ({ v: a.v, t: a.t }))}
            onChange={(v) => {
              setArch(v)
              reset({ sizes: ARCHS.find((a) => a.v === v)!.sizes })
            }}
          />
          <Seg
            label="α"
            value={lr}
            options={[0.003, 0.03, 0.3].map((v) => ({ v, t: String(v) }))}
            onChange={(v) => {
              setLr(v)
              reset({ lr: v })
            }}
          />
        </div>
      </div>
      <FieldCanvas
        trainer={trainer}
        place={place}
        className="aspect-[16/10] w-full"
        cell={12}
        label="Decision field of the network. Click to add training points."
      />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 font-mono text-[0.78rem] text-muted">
        <span className="tabular-nums" aria-live="off">
          epoch {stats.epoch.toLocaleString('en')} · loss {Number.isFinite(stats.loss) ? stats.loss.toFixed(3) : '—'} · train acc{' '}
          {Number.isFinite(stats.acc) ? `${Math.round(stats.acc * 100)}%` : '—'} · {stats.training ? 'training' : 'resting'}
        </span>
        <span className="flex items-center gap-1">
          {([1, 0] as const).map((c) => (
            <button key={c} type="button" aria-pressed={place === c} onClick={() => setPlace(c)} className={cn('px-2 py-1', place === c ? 'bg-ink text-paper' : 'text-ink hover:text-accent')}>
              {c ? '● add A' : '○ add B'}
            </button>
          ))}
          <button type="button" onClick={() => reset({ seed: Math.floor(Math.random() * 1e6) })} className="ml-1 px-2 py-1 text-ink hover:text-accent">
            new weights
          </button>
        </span>
      </div>
      <div className="mt-8 border border-line p-4">
        <p className="mb-2 font-mono text-[0.78rem] text-muted">the network · line weight = |w| · chartreuse positive, ivory negative</p>
        <NetworkDiagram key={arch} trainer={trainer} />
      </div>
    </Experiment>
  )
}

/* ─── exp. 02 · Pathfinding ─────────────────────────────────────────────────────────────────────────────── */

type Algo = 'bfs' | 'dijkstra' | 'astar'
const MUD = 5

function search(cols: number, rows: number, cells: Uint8Array, start: number, goal: number, algo: Algo) {
  const N = cols * rows
  const dist = new Float64Array(N).fill(Infinity)
  const prev = new Int32Array(N).fill(-1)
  const order: number[] = []
  const done = new Uint8Array(N)
  const h = (i: number) => (algo === 'astar' ? Math.abs((i % cols) - (goal % cols)) + Math.abs(Math.floor(i / cols) - Math.floor(goal / cols)) : 0)
  const cost = (i: number) => (algo === 'bfs' ? 1 : cells[i] === 2 ? MUD : 1)
  dist[start] = 0
  // A tiny binary heap keyed on f = g + h (BFS uses g, which grows by one per step, so it stays breadth-first).
  const heap: [number, number][] = [[h(start), start]]
  const push = (f: number, i: number) => {
    heap.push([f, i])
    let k = heap.length - 1
    while (k > 0) {
      const p = (k - 1) >> 1
      if (heap[p][0] <= heap[k][0]) break
      ;[heap[p], heap[k]] = [heap[k], heap[p]]
      k = p
    }
  }
  const pop = () => {
    const top = heap[0]
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let k = 0
      for (;;) {
        const l = 2 * k + 1
        const r = l + 1
        let m = k
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === k) break
        ;[heap[m], heap[k]] = [heap[k], heap[m]]
        k = m
      }
    }
    return top
  }
  while (heap.length) {
    const [, u] = pop()
    if (done[u]) continue
    done[u] = 1
    order.push(u)
    if (u === goal) break
    const x = u % cols
    const y = Math.floor(u / cols)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
      const v = ny * cols + nx
      if (cells[v] === 1 || done[v]) continue
      const g = dist[u] + cost(v)
      if (g < dist[v]) {
        dist[v] = g
        prev[v] = u
        push(g + h(v), v)
      }
    }
  }
  const path: number[] = []
  if (done[goal]) for (let v = goal; v !== -1; v = prev[v]) path.unshift(v)
  let pathCost = 0
  for (let k = 1; k < path.length; k++) pathCost += cells[path[k]] === 2 ? MUD : 1
  return { order, path, pathCost }
}

function Pathfinding() {
  const reduce = useReducedMotion()
  const cols = 34
  const rows = 18
  const start = 9 * cols + 2
  const goal = 9 * cols + cols - 3
  // A mud field straight between start and goal, and a wall with a gap: BFS walks through the mud, Dijkstra and A* go round.
  const [cells, setCells] = useState(() => {
    const c = new Uint8Array(cols * rows)
    for (let x = 12; x < 22; x++) for (let y = 5; y < 14; y++) c[y * cols + x] = 2
    for (let y = 0; y < rows; y++) if (y < 7 || y > 11) c[y * cols + 26] = 1
    for (let y = 2; y < 7; y++) c[y * cols + 7] = 1
    return c
  })
  const [algo, setAlgo] = useState<Algo>('astar')
  const [brush, setBrush] = useState<1 | 2 | 0>(1)
  const [shown, setShown] = useState(Infinity)
  const painting = useRef(false)
  const raf = useRef(0)
  const result = useMemo(() => search(cols, rows, cells, start, goal, algo), [cells, algo, start, goal])

  const play = useCallback(() => {
    cancelAnimationFrame(raf.current)
    if (reduce) {
      setShown(Infinity)
      return
    }
    const total = result.order.length + result.path.length
    const t0 = performance.now()
    const dur = Math.min(3200, 700 + total * 6)
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / dur)
      setShown(Math.round(k * total))
      if (k < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [result, reduce])
  useEffect(() => () => cancelAnimationFrame(raf.current), [])
  // A change of algorithm replays the search.
  useEffect(() => {
    play()
  }, [algo]) // eslint-disable-line react-hooks/exhaustive-deps

  const paint = (i: number) => {
    if (i === start || i === goal) return
    setCells((c) => {
      if (c[i] === brush) return c
      const n = c.slice()
      n[i] = brush
      return n
    })
    setShown(Infinity)
  }

  const visitedUpTo = Math.min(shown, result.order.length)
  const pathUpTo = Math.max(0, Math.min(result.path.length, shown - result.order.length))
  const rank = useMemo(() => {
    const r = new Int32Array(cols * rows).fill(-1)
    result.order.forEach((u, k) => (r[u] = k))
    return r
  }, [result])
  const onPath = useMemo(() => {
    const r = new Int32Array(cols * rows).fill(-1)
    result.path.forEach((u, k) => (r[u] = k))
    return r
  }, [result])

  return (
    <Experiment
      id="exp-path"
      n="02"
      title="Pathfinding"
      aside={
        <>
          <p>
            Breadth-first search, Dijkstra and A* on the same grid. Draw walls or mud (mud costs {MUD} to cross) and watch how many cells
            each one has to look at before it finds the way.
          </p>
          <p className="text-ink/70">
            BFS ignores cost, so it takes the fewest steps, straight through the mud. Dijkstra finds the cheapest route. A* finds the same
            route while exploring less, guided by the Manhattan distance to the goal.
          </p>
          <Try items={['BFS, then Dijkstra: watch the path avoid the mud.', 'Dijkstra, then A*: compare cells explored.', 'Wall off the goal completely.']} />
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line pb-3">
        <Seg
          label="algorithm"
          value={algo}
          options={[
            { v: 'bfs' as Algo, t: 'BFS' },
            { v: 'dijkstra' as Algo, t: 'Dijkstra' },
            { v: 'astar' as Algo, t: 'A*' },
          ]}
          onChange={setAlgo}
        />
        <Seg
          label="draw"
          value={brush}
          options={[
            { v: 1 as const, t: 'wall' },
            { v: 2 as const, t: 'mud' },
            { v: 0 as const, t: 'erase' },
          ]}
          onChange={setBrush}
        />
      </div>
      <div
        className="grid touch-none select-none"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        onPointerDown={(e) => {
          painting.current = true
          e.currentTarget.setPointerCapture(e.pointerId)
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
          const i = el?.dataset.i
          if (i) paint(Number(i))
        }}
        onPointerMove={(e) => {
          if (!painting.current) return
          const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
          const i = el?.dataset.i
          if (i) paint(Number(i))
        }}
        onPointerUp={() => {
          painting.current = false
          play()
        }}
        role="img"
        aria-label={`Grid of ${cols} by ${rows} cells. ${result.path.length ? `Path found: ${result.path.length - 1} steps, cost ${result.pathCost}.` : 'No path.'}`}
      >
        {Array.from({ length: cols * rows }, (_, i) => {
          const c = cells[i]
          const v = rank[i] >= 0 && rank[i] < visitedUpTo
          const p = onPath[i] >= 0 && onPath[i] < pathUpTo
          return (
            <span
              key={i}
              data-i={i}
              className={cn(
                'aspect-square border-[0.5px] border-paper',
                i === start || i === goal
                  ? 'bg-accent'
                  : c === 1
                    ? 'bg-ink'
                    : p
                      ? 'bg-accent/80'
                      : c === 2
                        ? v
                          ? 'bg-[#5c5a3c]'
                          : 'bg-[#3b3a2c]'
                        : v
                          ? 'bg-[#34373b]'
                          : 'bg-paper-deep',
              )}
            />
          )
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 font-mono text-[0.78rem] text-muted">
        <span className="tabular-nums" aria-live="polite">
          explored {result.order.length} cells ·{' '}
          {result.path.length ? `path ${result.path.length - 1} steps, cost ${result.pathCost}` : 'no path to the goal'}
        </span>
        <span className="flex gap-1">
          <button type="button" onClick={play} className="px-2 py-1 text-ink hover:text-accent">
            replay
          </button>
          <button
            type="button"
            onClick={() => {
              const n = new Uint8Array(cols * rows)
              for (let i = 0; i < n.length; i++) if (i !== start && i !== goal) n[i] = Math.random() < 0.26 ? 1 : Math.random() < 0.08 ? 2 : 0
              setCells(n)
              setShown(Infinity)
            }}
            className="px-2 py-1 text-ink hover:text-accent"
          >
            random walls
          </button>
          <button
            type="button"
            onClick={() => {
              setCells(new Uint8Array(cols * rows))
              setShown(Infinity)
            }}
            className="px-2 py-1 text-ink hover:text-accent"
          >
            clear
          </button>
        </span>
      </div>
    </Experiment>
  )
}

/* ─── exp. 03 · Gradient descent ─────────────────────────────────────────────────────────────────────────── */

function GradientDescent() {
  const [setId, setSetId] = useState<DatasetId>('gentle')
  const points = useMemo(() => lineSets[setId].make(), [setId])
  const [lrExp, setLrExp] = useState(-1.7)
  const [scale, setScale] = useState(false)
  const lr = Number((10 ** lrExp).toPrecision(2))
  const run = useMemo(() => gradientDescent(points, { learningRate: lr, iterations: 200, scale }), [points, lr, scale])
  const ols = useMemo(() => leastSquares(points), [points])
  const last = run.steps[run.steps.length - 1]
  const W = 520
  const H = 300
  const xMin = Math.min(...points.map((p) => p.x))
  const xMax = Math.max(...points.map((p) => p.x))
  const yMin = Math.min(...points.map((p) => p.y))
  const yMax = Math.max(...points.map((p) => p.y))
  const pad = 24
  const X = (x: number) => pad + ((x - xMin) / (xMax - xMin || 1)) * (W - 2 * pad)
  const Y = (y: number) => H - pad - ((y - yMin) / (yMax - yMin || 1)) * (H - 2 * pad)
  const line = (t0: number, t1: number) => ({ x1: X(xMin), y1: Y(t0 + t1 * xMin), x2: X(xMax), y2: Y(t0 + t1 * xMax) })
  const ghosts = run.steps.filter((_, k) => k % 20 === 0).slice(0, 10)
  const costs = run.steps.map((s) => s.cost).filter((c) => Number.isFinite(c))
  const cMax = Math.max(...costs.slice(0, 5), 1e-9)
  const note = rabbitHoles.find((r) => r.title.startsWith('Why the learning rate'))
  const finite = last && Number.isFinite(last.cost)
  return (
    <Experiment
      id="exp-descent"
      n="03"
      title="Gradient descent"
      aside={
        <>
          <p>
            Fitting a straight line by repeatedly stepping the parameters against the slope of the cost: θ := θ − α·∂J/∂θ. The faint lines
            are the fit every 20 iterations; the dashed line is the exact least-squares answer.
          </p>
          {note && (
            <div className="border-l border-accent pl-4">
              <p className="font-mono text-[0.78rem] text-muted">note · {note.date}</p>
              <p className="mt-1">{note.description}</p>
            </div>
          )}
          <Try items={['Raise α until it diverges.', 'Then turn on feature scaling at the same α.']} />
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3 border-b border-line pb-3">
        <Seg label="data" value={setId} options={(Object.keys(lineSets) as DatasetId[]).map((k) => ({ v: k, t: lineSets[k].label.toLowerCase() }))} onChange={setSetId} />
        <label className="flex items-center gap-3 font-mono text-[0.78rem] text-muted">
          α = <span className="w-12 text-ink tabular-nums">{lr}</span>
          <input type="range" min={-3} max={0} step={0.05} value={lrExp} onChange={(e) => setLrExp(Number(e.target.value))} className="w-40 accent-[#d5e58a]" aria-label="Learning rate" />
        </label>
        <label className="flex items-center gap-2 font-mono text-[0.78rem] text-muted">
          <input type="checkbox" checked={scale} onChange={(e) => setScale(e.target.checked)} className="size-4 accent-[#d5e58a]" />
          scale features
        </label>
      </div>
      <div className="grid gap-px bg-line sm:grid-cols-[1.6fr_1fr]">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-full w-full bg-paper" role="img" aria-label="Data points with the fitted line">
          {ghosts.map((s, k) => Number.isFinite(s.theta1) && <line key={k} {...line(s.theta0, s.theta1)} stroke="rgb(231,228,219)" strokeOpacity={0.08 + k * 0.03} />)}
          <line {...line(ols.theta0, ols.theta1)} stroke="rgb(149,152,145)" strokeDasharray="4 5" />
          {finite && <line {...line(last.theta0, last.theta1)} stroke="rgb(213,229,138)" strokeWidth={2} />}
          {points.map((p, k) => (
            <circle key={k} cx={X(p.x)} cy={Y(p.y)} r={3.5} fill="#151618" stroke="rgb(231,228,219)" strokeWidth={1.2} />
          ))}
        </svg>
        <svg viewBox="0 0 300 277" className="block h-full w-full bg-paper" role="img" aria-label="Cost per iteration">
          <text x={12} y={20} className="fill-[#959891] font-mono text-[11px]">
            J(θ) per iteration
          </text>
          <polyline
            fill="none"
            stroke="rgb(213,229,138)"
            strokeWidth={1.5}
            points={costs.map((c, k) => `${12 + (k / Math.max(1, costs.length - 1)) * 276},${265 - Math.min(1, c / cMax) * 230}`).join(' ')}
          />
        </svg>
      </div>
      <p className="border-t border-line pt-3 font-mono text-[0.78rem] text-muted tabular-nums" aria-live="polite">
        {run.diverged || !finite ? (
          <span className="text-ink">diverged: each step overshoots further than the last</span>
        ) : (
          <>
            after {run.steps.length - 1} iterations · J = {last.cost.toFixed(3)} · θ₀ = {last.theta0.toFixed(2)}, θ₁ = {last.theta1.toFixed(2)} · exact θ₁ ={' '}
            {ols.theta1.toFixed(2)}
          </>
        )}
      </p>
    </Experiment>
  )
}

export function Lab() {
  return (
    <section id="lab" aria-labelledby="lab-title" className="scroll-mt-16 bg-paper">
      <div className="container-x pt-28 md:pt-36">
        <div className="grid items-end gap-6 pb-14 lg:grid-cols-12 lg:gap-x-10">
          <p className="font-mono text-[0.78rem] text-muted lg:col-span-4">[ 02 ] the lab</p>
          <div className="lg:col-span-8">
            <h2 id="lab-title" className="text-[clamp(2.8rem,6vw,5.5rem)] leading-[0.9] font-medium tracking-[-0.05em]">
              The Lab
            </h2>
            <p className="mt-5 max-w-[38rem] text-[1.1rem] leading-relaxed text-ink/85">
              Smaller experiments, built to understand something by making it work. Everything here runs in your browser; nothing is a
              recording.
            </p>
          </div>
        </div>
        <DecisionBoundary />
        <Pathfinding />
        <GradientDescent />
      </div>
    </section>
  )
}
