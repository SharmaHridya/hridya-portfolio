import * as THREE from 'three'

// Small shape-making helpers for the parts of the grounds that are built in code: iron, stems, leaves and blossom.

/** A repeatable random sequence, so the vines grow the same way on every visit. */
export function sequence(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rod = { pts: THREE.Vector3[]; r: number | ((t: number) => number); hang?: (t: number) => number }

/** Many round rods as one geometry. `hang` (0 fixed, 1 loose) is kept per vertex for things that sway. */
export function rods(list: Rod[], sides = 6) {
  const pos: number[] = []
  const nor: number[] = []
  const hang: number[] = []
  const index: number[] = []
  const t = new THREE.Vector3()
  const n = new THREE.Vector3()
  const b = new THREE.Vector3()
  const d = new THREE.Vector3()
  for (const { pts, r, hang: loose } of list) {
    const base = pos.length / 3
    n.set(0.13, 0.05, 1).normalize()
    pts.forEach((p, i) => {
      t.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize()
      // Carry the last frame along the rod so it doesn't twist.
      b.crossVectors(t, n)
      if (b.lengthSq() < 1e-6) b.set(1, 0, 0)
      b.normalize()
      n.crossVectors(b, t).normalize()
      const at = i / (pts.length - 1)
      const rad = typeof r === 'number' ? r : r(at)
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2
        d.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a))
        pos.push(p.x + d.x * rad, p.y + d.y * rad, p.z + d.z * rad)
        nor.push(d.x, d.y, d.z)
        hang.push(loose ? loose(at) : 0)
      }
      if (i === 0) return
      const row = base + i * sides
      for (let s = 0; s < sides; s++) {
        const e = (s + 1) % sides
        index.push(row - sides + s, row + s, row - sides + e, row - sides + e, row + s, row + e)
      }
    })
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aHang', new THREE.Float32BufferAttribute(hang, 1))
  g.setIndex(index)
  return g
}

/** A flat shape cupped about its middle, as a fan of triangles. */
function cupped(outline: [number, number][], cup: number) {
  const pos: number[] = []
  const index: number[] = []
  pos.push(0, outline.reduce((a, p) => a + p[1], 0) / outline.length, cup)
  for (const [x, y] of outline) pos.push(x, y, -cup * (x * x + (y - 0.5) ** 2) * 1.2)
  for (let i = 1; i <= outline.length; i++) index.push(0, i, (i % outline.length) + 1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** An ivy leaf, one unit long, hanging from its stalk at the origin. */
export function ivyLeaf() {
  const half: [number, number][] = [
    [0.1, 0.06],
    [0.36, 0.0],
    [0.3, -0.2],
    [0.52, -0.42],
    [0.24, -0.52],
    [0.2, -0.72],
  ]
  const outline: [number, number][] = [[0, 0], ...half, [0, -1.02], ...half.map(([x, y]): [number, number] => [-x, y]).reverse()]
  return cupped(outline, 0.1)
}

/** A small five-petalled flower, one unit across, facing +z. */
export function blossom() {
  const outline: [number, number][] = []
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2
    const r = 0.3 + 0.2 * Math.abs(Math.cos((a * 5) / 2)) ** 0.7
    outline.push([Math.cos(a) * r, Math.sin(a) * r])
  }
  const g = cupped(outline, -0.12)
  return g
}
