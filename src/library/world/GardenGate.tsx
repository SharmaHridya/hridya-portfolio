import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
import { atDusk } from './dusk'
import { rods, type Rod } from './forge'
import { GATE, LEAVES } from './gatePlan'
import { WORLD_URL } from './World'

// The way in: a wrought-iron gate between two stone pillars, each carrying one of the library's lanterns, with a low
// wall running off either side. The leaves are named so the arrival (camera/Entrance.tsx) can swing them.

export const GATE_LEAVES = ['gate_leaf_l', 'gate_leaf_r'] as const

const COURSE = 0.29
const COURSES = 8

function boxes(list: { at: [number, number, number]; size: [number, number, number] }[], tile: number) {
  const parts = list.map(({ at, size }) => {
    const g = new THREE.BoxGeometry(...size).toNonIndexed()
    // Texture by real size, so a cap stone and a long coping wear the same grain.
    const p = g.attributes.position
    const n = g.attributes.normal
    const uv = g.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]]
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, z / tile, y / tile)
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, x / tile, z / tile)
      else uv.setXY(i, x / tile + at[1], y / tile)
    }
    return g.translate(...at)
  })
  const merged = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'uv']) {
    const size = name === 'uv' ? 2 : 3
    const all = new Float32Array(parts.reduce((a, g) => a + g.attributes[name].count * size, 0))
    let o = 0
    for (const g of parts) {
      all.set(g.attributes[name].array, o)
      o += g.attributes[name].array.length
    }
    merged.setAttribute(name, new THREE.BufferAttribute(all, size))
  }
  return merged
}

export function GardenGate() {
  const gltf = useGLTF(WORLD_URL)
  const parts = useMemo(() => {
    const iron = new THREE.MeshStandardMaterial({ color: '#1b1518', metalness: 0.5, roughness: 0.45, envMapIntensity: 0.6 })
    const gilt = new THREE.MeshStandardMaterial({ color: '#e2a94e', emissive: '#6a3c10', emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.34, envMapIntensity: 1.5 })
    atDusk(iron, 'garden')
    atDusk(gilt, 'garden')
    const textured = (name: string, tint: string) => {
      const from = gltf.materials[name] as THREE.MeshStandardMaterial | undefined
      const m = new THREE.MeshStandardMaterial({ color: tint, map: from?.map ?? null, normalMap: from?.normalMap ?? null, roughness: 0.9, envMapIntensity: 0.4 })
      for (const t of [m.map, m.normalMap]) if (t) t.wrapS = t.wrapT = THREE.RepeatWrapping
      atDusk(m, 'garden')
      return m
    }
    const stone = textured('sandstone', '#d9c3b2')
    const cap = textured('sandstone_smooth', '#d8c2b4')
    const cobble = textured('cobble', '#d8c6bb')

    const leaves = (['left', 'right'] as const).map((side) => {
      const s = side === 'left' ? 1 : -1
      const forge = (gold: boolean) => rods(LEAVES[side].filter((l) => !!l.gilt === gold).map(({ pts, r }): Rod => ({ r, pts: pts.map(([x, y]) => new THREE.Vector3(s * x, y, gold ? 0.012 : 0)) })), 7)
      return { iron: forge(false), gilt: forge(true) }
    })
    // Pillars of rough courses, every other one standing proud; then coping, and the walls beyond.
    const rough: Parameters<typeof boxes>[0] = []
    const smooth: Parameters<typeof boxes>[0] = []
    for (const s of [-1, 1]) {
      const x = s * GATE.pillar
      for (let i = 0; i < COURSES; i++) {
        const w = i % 2 ? 0.56 : 0.6
        rough.push({ at: [x, COURSE * (i + 0.5), 0], size: [w, COURSE - 0.012, w] })
      }
      const top = COURSE * COURSES
      smooth.push({ at: [x, 0.05, 0], size: [0.72, 0.16, 0.72] }, { at: [x, top + 0.035, 0], size: [0.7, 0.08, 0.7] }, { at: [x, top + 0.11, 0], size: [0.54, 0.08, 0.54] }, { at: [x, top + 0.23, 0], size: [0.38, 0.16, 0.38] })
      const wall = 9
      const from = GATE.pillar + 0.3
      for (let i = 0; i < 4; i++) rough.push({ at: [s * (from + wall / 2), 0.115 + i * 0.23, 0], size: [wall, 0.222, i % 2 ? 0.34 : 0.37] })
      smooth.push({ at: [s * (from + wall / 2), 0.97, 0], size: [wall, 0.1, 0.48] })
    }
    // Railings along the walls.
    const rails: Rod[] = []
    const V = (x: number, y: number) => new THREE.Vector3(x, y, 0)
    for (const s of [-1, 1]) {
      const from = GATE.pillar + 0.3
      for (const y of [1.12, 1.72]) rails.push({ r: 0.014, pts: [V(s * from, y), V(s * (from + 9), y)] })
      for (let x = from + 0.14; x < from + 9; x += 0.17) {
        rails.push({ r: 0.0095, pts: [V(s * x, 1.0), V(s * x, 1.86)] })
        rails.push({ r: (t) => 0.022 * Math.sin(Math.PI * Math.min(1, t + 0.12)) + 0.001, pts: [0, 1, 2, 3, 4].map((k) => V(s * x, 1.84 + k * 0.035)) })
      }
    }
    // The drive in front, running up to meet the garden path.
    const drive = boxes([{ at: [0, -0.02, 7.2], size: [2.6, 0.08, 13] }], 2)
    const kerb = boxes([-1, 1].map((s) => ({ at: [s * 1.36, 0.0, 6.5], size: [0.12, 0.09, 13] })), 1.2)

    const model = gltf.scene.getObjectByName('lantern1')
    const lanterns = [-1, 1].map((s) => {
      const l = model?.clone(true) ?? new THREE.Group()
      l.position.set(s * GATE.pillar, GATE.lanternY - 0.24 - GATE.ground, 0)
      l.rotation.set(0, s * 0.35, 0)
      l.traverse((o) => (o.raycast = () => {}))
      return l
    })
    return { iron, gilt, stone, cap, cobble, leaves, rough: boxes(rough, 1.3), smooth: boxes(smooth, 1.1), rails: rods(rails, 5), drive, kerb, lanterns }
  }, [gltf])

  return (
    <group position={[0, GATE.ground, GATE.z]}>
      {parts.leaves.map((g, i) => (
        <group key={i} name={GATE_LEAVES[i]} position={[i ? GATE.hinge : -GATE.hinge, 0, 0]}>
          <mesh geometry={g.iron} material={parts.iron} raycast={() => null} />
          <mesh geometry={g.gilt} material={parts.gilt} raycast={() => null} />
        </group>
      ))}
      <mesh geometry={parts.rough} material={parts.stone} raycast={() => null} />
      <mesh geometry={parts.smooth} material={parts.cap} raycast={() => null} />
      <mesh geometry={parts.rails} material={parts.iron} raycast={() => null} />
      <mesh geometry={parts.drive} material={parts.cobble} raycast={() => null} />
      <mesh geometry={parts.kerb} material={parts.cap} raycast={() => null} />
      {parts.lanterns.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </group>
  )
}
