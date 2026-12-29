// The garden gate, as drawn by a blacksmith: every bar and scroll as a line, from which the 3D gate (GardenGate.tsx) is
// forged. Plain numbers only.

type P = [number, number]
export type IronLine = { pts: P[]; r: number; gilt?: boolean }

export const GATE = { z: 19.2, ground: -0.3, hinge: 1.56, width: 1.545, pillar: 1.92, lanternY: 2.56 }
const W = GATE.width

const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
const smooth = (t: number) => t * t * (3 - 2 * t)
/** The swan-necked top of a leaf, rising to the middle. */
const top = (x: number) => 2.12 + 0.66 * smooth(Math.min(1, Math.max(0, x / W)))
const arc = (cx: number, cy: number, r: number, a: number, b: number, n = 28): P[] => range(n).map((t) => [cx + Math.cos(a + (b - a) * t) * r, cy + Math.sin(a + (b - a) * t) * r])
const bezier = (a: P, b: P, c: P, d: P, n = 16): P[] =>
  range(n).map((t) => {
    const u = 1 - t
    const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
    return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]]
  })
/** A volute from its eye outwards, ending at angle `end`. */
const volute = (cx: number, cy: number, r: number, end: number, turns: number): P[] =>
  range(34).map((t) => {
    const a = end - turns * Math.PI * 2 * (1 - t)
    const k = r * (0.12 + 0.88 * t ** 1.25)
    return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]
  })
/** Two volutes joined by a sweeping stem. */
const scroll = (a: [number, number, number, number, number], b: [number, number, number, number, number], pull: number): P[] => {
  const p = volute(...a)
  const q = volute(...b).reverse()
  const [p1, p0] = [p[p.length - 1], p[p.length - 2]]
  const [q1, q0] = [q[0], q[1]]
  const lead = (x: P, y: P): P => {
    const l = Math.hypot(x[0] - y[0], x[1] - y[1]) || 1
    return [x[0] + ((x[0] - y[0]) / l) * pull, x[1] + ((x[1] - y[1]) / l) * pull]
  }
  return [...p, ...bezier(p1, lead(p1, p0), lead(q1, q0), q1).slice(1, -1), ...q]
}

/** One leaf, x from its hinge (0) to where the leaves meet (W), y from the ground. */
function leaf(side: 'left' | 'right'): IronLine[] {
  const lines: IronLine[] = []
  const add = (r: number, ...pts: P[]) => void lines.push({ r, pts })
  const gild = (r: number, ...pts: P[]) => void lines.push({ r, pts, gilt: true })
  const ring = { y: 1.62, r: 0.4 }
  add(0.03, [0.03, 0.05], [0.03, top(0) + 0.16])
  add(0.026, [W - 0.028, 0.05], [W - 0.028, top(W) + 0.02])
  add(0.022, [0.03, 0.13], [W - 0.03, 0.13])
  add(0.017, [0.03, 0.86], [W - 0.03, 0.86])
  add(0.017, [0.03, 1.03], [W - 0.03, 1.03])
  add(0.024, ...range(26).map((t): P => [0.03 + (W - 0.06) * t, top(W * t)]))
  add(0.013, ...range(26).map((t): P => [0.03 + (W - 0.06) * t, top(W * t) - 0.17]))
  // A row of rings between the middle rails.
  for (let i = 0; i < 8; i++) add(0.009, ...arc(0.125 + i * 0.185, 0.945, 0.072, 0, Math.PI * 2, 20))
  // Uprights, broken where the medallion sits, ending in spears.
  for (let i = 1; i < 10; i++) {
    const x = (W * i) / 10
    const reach = ring.r ** 2 - (W - x) ** 2
    const end = top(x) + 0.17
    if (reach > 0) {
      const d = Math.sqrt(reach)
      add(0.0115, [x, 0.13], [x, ring.y - d])
      add(0.0115, [x, ring.y + d], [x, end])
    } else add(0.0115, [x, 0.13], [x, end])
    gild(0.01, [x, end - 0.01], [x + 0.03, end + 0.05], [x, end + 0.15], [x - 0.03, end + 0.05], [x, end - 0.01])
    add(0.009, [x - W / 20, 0.13], [x - W / 20, 0.62], [x - W / 20 + 0.02, 0.66], [x - W / 20, 0.74], [x - W / 20 - 0.02, 0.66], [x - W / 20, 0.62])
  }
  // The medallion: half on each leaf, parting as they open, with her initials either side.
  gild(0.02, ...arc(W, ring.y, ring.r, Math.PI / 2, Math.PI * 1.5))
  gild(0.009, ...arc(W, ring.y, ring.r - 0.065, Math.PI / 2, Math.PI * 1.5))
  const mx = W - 0.17
  if (side === 'left') {
    gild(0.015, [mx - 0.07, ring.y - 0.15], [mx - 0.07, ring.y + 0.15])
    gild(0.015, [mx + 0.07, ring.y - 0.15], [mx + 0.07, ring.y + 0.15])
    gild(0.013, [mx - 0.07, ring.y + 0.005], [mx + 0.07, ring.y + 0.005])
  } else {
    // Mirrored with the leaf, so drawn backwards here.
    gild(0.015, ...[...bezier([0.075, 0.095], [0.05, 0.17], [-0.085, 0.175], [-0.08, 0.075]), ...bezier([-0.08, 0.075], [-0.075, 0], [0.085, 0.01], [0.082, -0.075]).slice(1), ...bezier([0.082, -0.075], [0.08, -0.175], [-0.06, -0.17], [-0.08, -0.09]).slice(1)].map(([x, y]): P => [mx - x, ring.y + y]))
  }
  // Scrollwork in the upper panel and along the crest.
  add(0.012, ...scroll([0.36, 1.27, 0.15, Math.PI * 0.95, 1.6], [0.62, 1.74, 0.13, Math.PI * -0.05, 1.6], 0.2))
  add(0.01, ...scroll([0.83, 1.22, 0.1, Math.PI * 0.1, 1.5], [0.3, 1.74, 0.09, Math.PI * 1.1, 1.5], 0.18))
  add(0.013, ...scroll([W - 0.2, top(W - 0.2) + 0.15, 0.12, Math.PI * 1.35, 1.6], [W - 0.72, top(W - 0.72) + 0.13, 0.085, Math.PI * -0.3, 1.5], 0.16))
  add(0.013, [W - 0.028, top(W)], [W - 0.028, top(W) + 0.3])
  gild(0.013, [W - 0.028, top(W) + 0.28], [W - 0.075, top(W) + 0.38], [W - 0.028, top(W) + 0.56], [W + 0.0, top(W) + 0.38], [W - 0.028, top(W) + 0.28])
  return lines
}

export const LEAVES = { left: leaf('left'), right: leaf('right') }

/** Where the visitor stands before the gate. Tall screens stand further back, to fit it between the edges. */
export function gateView(aspect: number) {
  return { pos: [0, 1.36, aspect <= 0.85 ? 28.2 : 23.35] as const, look: [0, 1.95, 6.3] as const, fov: 55 }
}
