import * as THREE from 'three'
import { EYE, LAYOUT, walkable } from './worldLayout'

// Ways across the reading room that go round the furniture instead of through it. The floor is laid out in small squares
// once; only those that can be walked to from the entrance count, so nobody is ever put down behind a sofa.

const CELL = 0.2
const [X0, Z0, COLS, ROWS] = [-7, -8.2, 71, 69]
const x = (i: number) => X0 + (i % COLS) * CELL
const z = (i: number) => Z0 + Math.floor(i / COLS) * CELL

let open: Uint8Array | null = null
function floor() {
  if (open) return open
  open = new Uint8Array(COLS * ROWS)
  const { pos } = LAYOUT.markers.entry_spawn
  const queue = [Math.round((pos[0] - X0) / CELL) + Math.round((pos[2] - Z0) / CELL) * COLS]
  open[queue[0]] = 1
  for (let n = 0; n < queue.length; n++)
    for (const [i] of around(queue[n]))
      if (!open[i] && walkable(x(i), z(i))) {
        open[i] = 1
        queue.push(i)
      }
  return open
}

function around(i: number) {
  const out: [cell: number, far: number][] = []
  const c = i % COLS
  const r = Math.floor(i / COLS)
  for (let dc = -1; dc <= 1; dc++)
    for (let dr = -1; dr <= 1; dr++) if ((dc || dr) && c + dc >= 0 && c + dc < COLS && r + dr >= 0 && r + dr < ROWS) out.push([i + dc + dr * COLS, Math.hypot(dc, dr)])
  return out
}

/** The square nearest to a place that can be walked to. */
function nearest(px: number, pz: number) {
  const f = floor()
  let best = 0
  let far = Infinity
  for (let i = 0; i < f.length; i++) {
    const d = f[i] ? (x(i) - px) ** 2 + (z(i) - pz) ** 2 : Infinity
    if (d < far) [best, far] = [i, d]
  }
  return best
}

const clear = (ax: number, az: number, bx: number, bz: number) => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.06)
  for (let k = 1; k < n; k++) if (!walkable(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 0.24)) return false
  return true
}

/** The nearest spot to (x, z) a visitor can stand on, so they can always walk away afterwards. */
export function standable(px: number, pz: number) {
  const i = nearest(px, pz)
  // Where they already are will do, if it is part of the same floor.
  if (walkable(px, pz) && Math.hypot(x(i) - px, z(i) - pz) < CELL * 1.5) return new THREE.Vector3(px, EYE, pz)
  return new THREE.Vector3(x(i), EYE, z(i))
}

/** The places to pass on the way from one spot to another, both included. */
export function route(from: THREE.Vector3, to: THREE.Vector3) {
  const f = floor()
  const [a, b] = [nearest(from.x, from.z), nearest(to.x, to.z)]
  const cost = new Float32Array(f.length).fill(Infinity)
  const back = new Int32Array(f.length).fill(-1)
  const ahead = (i: number) => cost[i] + Math.hypot((i % COLS) - (b % COLS), Math.floor(i / COLS) - Math.floor(b / COLS))
  const edge = new Set([a])
  cost[a] = 0
  while (edge.size) {
    let i = -1
    for (const e of edge) if (i < 0 || ahead(e) < ahead(i)) i = e
    if (i === b) break
    edge.delete(i)
    for (const [n, far] of around(i))
      if (f[n] && cost[i] + far < cost[n]) {
        cost[n] = cost[i] + far
        back[n] = i
        edge.add(n)
      }
  }
  const steps: THREE.Vector3[] = []
  for (let i = b; i >= 0; i = back[i]) steps.unshift(new THREE.Vector3(x(i), EYE, z(i)))
  // Pulled tight: straight on for as long as nothing is in the way.
  const way = [from.clone()]
  const rest = [...steps, to.clone()]
  let at = 0
  while (at < rest.length) {
    const p = way[way.length - 1]
    let next = at
    for (let k = rest.length - 1; k > at; k--)
      if (clear(p.x, p.z, rest[k].x, rest[k].z)) {
        next = k
        break
      }
    if (p.distanceTo(rest[next]) > 0.02 || next === rest.length - 1) way.push(rest[next])
    at = next + 1
  }
  return way
}
