import { useMemo } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { atDusk } from './dusk'
import { blossom, ivyLeaf, rods, sequence, type Rod } from './forge'
import { GATE } from './gatePlan'

// What has grown over the library: ivy climbing the front from its roots in the beds, more of it hanging from the
// cornice, the gable and the arch, blossom through all of it, flower boxes under the upper windows, and a little on the
// gate's pillars and walls. Grown once by rule from a fixed seed; it steers round the windows, the sign and the door.

type Leaf = { p: THREE.Vector3; size: number; facing: number; tilt: number; spin: number; hang: number; hue: number }
type Bloom = { p: THREE.Vector3; size: number; spin: number; hang: number; tint: number; facing: number }

/** The front wall's surface at (x, y): the middle bay and its corner stones stand forward. */
function wallAt(x: number) {
  const a = Math.abs(x)
  return a < 2.0 ? 6.4 : a < 2.6 ? 6.56 : 5.9
}
const WINDOWS: [number, number][] = [
  [-6.6, 0],
  [-3.9, 0],
  [3.9, 0],
  [6.6, 0],
]
/** Glass, sign and door are kept clear; leaves may only just reach over the stone around them. */
function clear(x: number, y: number, margin = 0) {
  for (const [wx] of WINDOWS) {
    const dx = Math.abs(x - wx)
    if (dx < 0.72 - margin && y > 0.45 && y < 2.65) return false
    if (Math.hypot(dx, y - 2.62) < 0.74 - margin) return false
    if (dx < 0.6 - margin && y > 3.85 && y < 5.05) return false
    if (Math.hypot(dx, y - 5.05) < 0.6 - margin) return false
  }
  if (Math.abs(x) < 1.76 - margin && y > 3.62 && y < 4.18) return false
  if (Math.abs(x) < 1.22 - margin && y < 2.3) return false
  if (Math.hypot(x, y - 2.25) < 1.22 - margin) return false
  if (Math.hypot(x, y - 7.15) < 0.72 - margin) return false
  // The lanterns beside the door need room to shine.
  if (Math.hypot(Math.abs(x) - 1.7, y - 2.2) < 0.36) return false
  if (Math.abs(x) > 8.95) return false
  return y > -0.3 && y < 6.12 + (Math.abs(x) < 2.3 ? (2.3 - Math.abs(x)) * 1.2 : 0)
}

function grow() {
  const rnd = sequence(20)
  const between = (a: number, b: number) => a + rnd() * (b - a)
  const stems: Rod[] = []
  const leaves: Leaf[] = []
  const blooms: Bloom[] = []

  const leafAt = (p: THREE.Vector3, size: number, hang = 0, facing = 0) =>
    leaves.push({ p, size, hang, facing: facing + between(-0.55, 0.55), tilt: between(-0.15, 0.6), spin: between(-0.8, 0.8), hue: rnd() })
  const cluster = (p: THREE.Vector3, n: number, spread: number, size: number, hang = 0, tint = rnd()) => {
    for (let i = 0; i < n; i++)
      blooms.push({ p: p.clone().add(new THREE.Vector3(between(-spread, spread), between(-spread, spread), between(0, spread * 0.6))), size: size * between(0.7, 1.2), spin: rnd() * 6, hang, tint: tint * 0.7 + rnd() * 0.3, facing: between(-0.6, 0.6) })
  }

  /** A stem feeling its way over the wall, throwing side shoots. */
  const climb = (x: number, y: number, angle: number, length: number, thick: number, depth = 0) => {
    const pts: THREE.Vector3[] = []
    const step = 0.075
    const pull = angle
    const n = Math.round(length / step)
    for (let i = 0; i < n; i++) {
      pts.push(new THREE.Vector3(x, y, wallAt(x) + 0.018))
      angle += between(-0.3, 0.3) + (pull - angle) * 0.07
      let ok = false
      for (const turn of [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, 1.8, -1.8]) {
        const [nx, ny] = [x + Math.cos(angle + turn) * step, y + Math.sin(angle + turn) * step]
        if (!clear(nx, ny)) continue
        angle += turn
        ;[x, y] = [nx, ny]
        ok = true
        break
      }
      if (!ok) break
      const t = i / n
      const many = depth === 0 ? 3 : 2.4
      for (let k = 0; k < many; k++) {
        const [lx, ly] = [x + between(-0.19, 0.19), y + between(-0.15, 0.15)]
        if (clear(lx, ly, 0.1)) leafAt(new THREE.Vector3(lx, ly, wallAt(lx) + between(0.03, 0.12)), between(0.14, 0.235) * (1 - t * 0.4))
      }
      if (rnd() < 0.022) cluster(new THREE.Vector3(x, y, wallAt(x) + 0.13), 5, 0.09, 0.075)
      if (depth < 2 && i > 5 && rnd() < (depth ? 0.05 : 0.11)) climb(x, y, angle + (rnd() < 0.5 ? -1 : 1) * between(0.5, 1.15), length * between(0.22, 0.45), thick * 0.55, depth + 1)
    }
    if (pts.length > 3) stems.push({ pts, r: (t) => thick * (1 - t * 0.75) })
  }

  /** A loose strand, falling from an edge. */
  const hang = (x: number, y: number, z: number, length: number, flowers: number, size = 0.165) => {
    const pts: THREE.Vector3[] = []
    const n = Math.max(5, Math.round(length / 0.06))
    const drift = between(-0.12, 0.12)
    const out = between(0.03, 0.1)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const p = new THREE.Vector3(x + drift * t * t + Math.sin(t * 7 + x * 9) * 0.018, y - length * t + 0.05 * Math.sin(Math.min(1, t * 6) * Math.PI), z + out * Math.sin(Math.min(1, t * 3) * Math.PI * 0.5))
      pts.push(p)
      for (let k = 0; k < 2; k++) leafAt(p.clone().add(new THREE.Vector3(between(-0.08, 0.08), between(-0.03, 0.03), between(-0.02, 0.05))), size * between(0.7, 1.15) * (1 - t * 0.45), t * t)
      if (rnd() < flowers) cluster(p, 2, 0.045, 0.06, t * t)
    }
    stems.push({ pts, r: (t) => 0.007 * (1 - t * 0.6), hang: (t) => t * t })
  }

  // Climbing: a great old plant at the left corner, a younger one at the right, others between the windows and up
  // either side of the door.
  for (const [x, a, l, r] of [
    [-8.7, 1.5, 6.4, 0.034], [-8.35, 1.4, 6.2, 0.03], [-7.95, 1.25, 5.2, 0.026], [-7.6, 1.35, 4.6, 0.022], [-5.45, 1.62, 5.6, 0.026], [-5.1, 1.5, 6.1, 0.026], [-2.85, 1.6, 5.6, 0.022],
    [8.7, 1.65, 5.6, 0.03], [8.2, 1.75, 4.6, 0.026], [5.3, 1.55, 5.4, 0.024], [5.0, 1.6, 3.8, 0.02], [2.8, 1.52, 6.0, 0.024],
    [-1.72, 1.6, 3.2, 0.024], [1.72, 1.5, 3.1, 0.024], [-1.95, 1.55, 5.6, 0.02], [1.95, 1.6, 5.4, 0.02],
  ]) climb(x, -0.28, a, l, r)
  // Along the top, thickest at the left corner, and draped over the gable.
  for (let x = -9.05; x < 9.1; x += between(0.1, 0.24)) {
    if (Math.abs(x) < 2.55) continue
    const lush = x < -4.8 ? 1 : x > 7 ? 0.8 : 0.42
    if (rnd() > lush + 0.12) continue
    const overGlass = WINDOWS.some(([wx]) => Math.abs(x - wx) < 0.62)
    hang(x, 6.32, 6.26, overGlass ? between(0.3, 0.62) : between(0.45, 1.75) * (0.55 + lush * 0.5), 0.05)
  }
  for (const s of [-1, 1])
    for (let t = 0.05; t < 1; t += 0.065) {
      if (rnd() < 0.2) continue
      hang(s * (0.2 + t * 2.15), 9.0 - t * 2.75, 6.82, between(0.25, 0.7) * (0.6 + t * 0.6), 0.09, 0.1)
    }
  // Over the arch: a thick garland with wisteria falling from it, clear of the door itself.
  for (let i = 0; i <= 90; i++) {
    const a = Math.PI * (0.02 + (i / 90) * 0.96)
    const c = new THREE.Vector3(Math.cos(a) * 1.3, 2.25 + Math.sin(a) * 1.3, 6.62)
    for (let k = 0; k < 6; k++) leafAt(c.clone().add(new THREE.Vector3(between(-0.13, 0.13), between(-0.12, 0.12), between(-0.04, 0.1))), between(0.09, 0.16))
    if (rnd() < 0.3) cluster(c.clone().setZ(6.72), 4, 0.08, 0.075)
  }
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * between(0.1, 0.9)
    const top = new THREE.Vector3(Math.cos(a) * 1.3, 2.2 + Math.sin(a) * 1.3, 6.74 + rnd() * 0.06)
    const l = between(0.28, 0.6)
    const tint = between(0.55, 1)
    for (let k = 0; k < 30; k++) {
      const t = k / 30
      const w = 0.062 * (1 - t * 0.8)
      blooms.push({ p: top.clone().add(new THREE.Vector3(between(-w, w), -l * t, between(-w, w))), size: 0.052 * (1.1 - t * 0.5), spin: rnd() * 6, hang: t * 0.6, tint: 1 + tint, facing: between(-1, 1) })
    }
  }
  // Boxes under the upper windows, spilling over.
  for (const [wx] of WINDOWS) {
    for (let k = 0; k < 95; k++) {
      const x = wx + between(-0.6, 0.6)
      const over = rnd()
      leafAt(new THREE.Vector3(x, 3.93 - over * 0.24, 6.02 + between(-0.05, 0.12) + over * 0.05), between(0.07, 0.12), over * 0.2)
    }
    for (let k = 0; k < 13; k++) cluster(new THREE.Vector3(wx + between(-0.56, 0.56), between(3.82, 4.04), 6.13), 4, 0.06, 0.085, 0, 0.1 + rnd() * 0.3)
    for (let k = 0; k < 6; k++) hang(wx + between(-0.56, 0.56), 3.86, 6.12, between(0.2, 0.5), 0.12, 0.09)
  }

  // The gate: ivy up both pillars and over the walls.
  const Z = GATE.z
  const g0 = GATE.ground
  for (const s of [-1, 1]) {
    for (let v = 0; v < 5; v++) {
      const pts: THREE.Vector3[] = []
      let x = s * (GATE.pillar + between(-0.22, 0.3))
      const front = v < 4
      const l = between(1.5, 2.2)
      for (let y = 0; y < l; y += 0.07) {
        x += between(-0.045, 0.045) + (s * GATE.pillar - x) * 0.05
        const p = new THREE.Vector3(x, g0 + y, Z + (front ? 0.315 : -0.315))
        pts.push(p)
        for (let k = 0; k < 6; k++) leafAt(p.clone().add(new THREE.Vector3(between(-0.15, 0.15), between(-0.06, 0.06), (front ? 1 : -1) * between(0.0, 0.07))), between(0.07, 0.125) * (1 - (y / l) * 0.35), 0, front ? 0 : Math.PI)
        if (rnd() < 0.05) cluster(p.clone().add(new THREE.Vector3(0, 0, 0.07)), 4, 0.06, 0.06)
      }
      if (pts.length > 3) stems.push({ pts, r: 0.011 })
    }
    for (let x = GATE.pillar + 0.4; x < 8; x += between(0.12, 0.3)) {
      const bushy = 0.5 + 0.5 * Math.sin(x * 2.1 + s)
      if (rnd() < 0.75 * bushy + 0.15) hang(s * x, g0 + 1.05, Z + 0.24, between(0.25, 0.85) * (0.4 + bushy * 0.7), 0.07)
      if (rnd() < 0.5 * bushy)
        for (let k = 0; k < 16; k++) leafAt(new THREE.Vector3(s * x + between(-0.2, 0.2), g0 + 1.05 + rnd() * rnd() * 0.75, Z + between(-0.08, 0.16)), between(0.08, 0.13))
    }
  }
  return { stems, leaves, blooms }
}

/** Repeats one shape at many places in a single draw. */
function scatter(shape: THREE.BufferGeometry, material: THREE.Material, items: (Leaf | Bloom)[], colour: (item: Leaf | Bloom, out: THREE.Color) => void) {
  // Shuffled, so drawing only some of them on a slow machine thins the plant evenly.
  const rnd = sequence(7)
  const order = items.map((item) => ({ item, k: rnd() })).sort((a, b) => a.k - b.k)
  const g = shape.clone()
  g.setAttribute('aHang', new THREE.InstancedBufferAttribute(new Float32Array(order.map(({ item }) => item.hang)), 1))
  const mesh = new THREE.InstancedMesh(g, material, order.length)
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  o.rotation.order = 'YXZ'
  order.forEach(({ item }, i) => {
    o.position.copy(item.p)
    o.rotation.set('tilt' in item ? -item.tilt : 0.1, item.facing, item.spin)
    o.scale.setScalar(item.size)
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    colour(item, c)
    mesh.setColorAt(i, c)
  })
  mesh.frustumCulled = false
  mesh.raycast = () => {}
  return mesh
}

export function Vines() {
  const quality = useLibrary((s) => s.quality)
  const outside = useLibrary((s) => s.entry !== 'inside')
  const parts = useMemo(() => {
    const { stems, leaves, blooms } = grow()
    const bark = new THREE.MeshStandardMaterial({ color: '#5a4236', roughness: 0.95, envMapIntensity: 0.3 })
    const green = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide, envMapIntensity: 0.4 })
    const petal = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, envMapIntensity: 0.55 })
    for (const m of [bark, green, petal]) atDusk(m, 'garden', false, true)
    const stem = new THREE.Mesh(rods(stems, 5), bark)
    stem.frustumCulled = false
    stem.raycast = () => {}
    const leaf = scatter(ivyLeaf(), green, leaves, (l, c) => {
      const h = (l as Leaf).hue
      // Mostly dark winter green, some rimed with frost, a few turned red.
      if (h > 0.93) c.setHSL(0.99 + (h - 0.93) * 0.3, 0.55, 0.24)
      else if (h > 0.72) c.setHSL(0.5, 0.16, 0.4 + (h - 0.72) * 0.9)
      else c.setHSL(0.33 + h * 0.09, 0.32, 0.08 + ((h * 7) % 1) ** 1.6 * 0.14)
    })
    const bloom = scatter(blossom(), petal, blooms, (b, c) => {
      const t = (b as Bloom).tint
      if (t > 1) c.setHSL(0.58 + (t - 1) * 0.05, 0.4, 0.84)
      else c.setHSL(0.96 + t * 0.03, 0.4, 0.76 + t * 0.14)
    })
    return { stem, leaf, bloom, leaves: leaves.length, blooms: blooms.length }
  }, [])
  parts.leaf.count = Math.round(parts.leaves * (quality === 'high' ? 1 : 0.75))
  parts.bloom.count = Math.round(parts.blooms * (quality === 'high' ? 1 : 0.75))
  return (
    <group visible={outside}>
      <primitive object={parts.stem} />
      <primitive object={parts.leaf} />
      <primitive object={parts.bloom} />
    </group>
  )
}
