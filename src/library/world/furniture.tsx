import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { bookSpines } from './palette'
import { Ball, Cyl, RBox, roundedBoxGeo } from './primitives'
import { materials } from './materials'

// The furniture kit. Every piece is built at the origin, faces +z, sits on y = 0 and is sized in metres, so it
// can be swapped one-for-one with a GLB exported to the same convention (see ModularAsset in assets.tsx).
// Proportions follow one rule set: 4 cm table tops, 5 cm rounded legs, 46 cm seats, 76 cm desks.

type P = { position?: [number, number, number]; rotation?: [number, number, number] }

export function Table({ w, d, h, top = 'woodLight', legs = 'wood', position, rotation }: P & { w: number; d: number; h: number; top?: 'woodLight' | 'wood' | 'woodDark'; legs?: 'wood' | 'woodDark' }) {
  const lx = w / 2 - 0.12
  const lz = d / 2 - 0.12
  return (
    <group position={position} rotation={rotation}>
      <RBox size={[w, 0.05, d]} position={[0, h - 0.025, 0]} mat={top} radius={0.02} />
      <RBox size={[w - 0.16, 0.08, d - 0.16]} position={[0, h - 0.09, 0]} mat={legs} radius={0.015} cast={false} />
      {[
        [lx, lz],
        [-lx, lz],
        [lx, -lz],
        [-lx, -lz],
      ].map(([x, z], i) => (
        <RBox key={i} size={[0.07, h - 0.05, 0.07]} position={[x, (h - 0.05) / 2, z]} mat={legs} radius={0.025} />
      ))}
    </group>
  )
}

export function DiningChair({ position, rotation, cushion = 'forest' }: P & { cushion?: 'forest' | 'terracotta' }) {
  return (
    <group position={position} rotation={rotation}>
      <RBox size={[0.44, 0.05, 0.42]} position={[0, 0.44, 0.02]} mat="wood" radius={0.02} />
      <RBox size={[0.38, 0.04, 0.34]} position={[0, 0.48, 0.03]} mat={cushion} radius={0.018} />
      {[
        [0.18, 0.18],
        [-0.18, 0.18],
        [0.18, -0.17],
        [-0.18, -0.17],
      ].map(([x, z], i) => (
        <RBox key={i} size={[0.045, 0.43, 0.045]} position={[x, 0.215, z]} mat="wood" radius={0.018} />
      ))}
      <RBox size={[0.045, 0.5, 0.045]} position={[0.18, 0.7, -0.17]} mat="wood" radius={0.018} />
      <RBox size={[0.045, 0.5, 0.045]} position={[-0.18, 0.7, -0.17]} mat="wood" radius={0.018} />
      <RBox size={[0.4, 0.16, 0.035]} position={[0, 0.84, -0.17]} mat="woodLight" radius={0.015} />
    </group>
  )
}

export function DeskChair({ position, rotation }: P) {
  return (
    <group position={position} rotation={rotation}>
      <Cyl r={0.03} h={0.36} position={[0, 0.24, 0]} mat="graphite" />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2
        return <RBox key={i} size={[0.05, 0.035, 0.3]} position={[Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14]} rotation={[0, a, 0]} mat="graphite" radius={0.015} />
      })}
      <RBox size={[0.5, 0.09, 0.48]} position={[0, 0.46, 0]} mat="forest" radius={0.04} />
      <RBox size={[0.46, 0.5, 0.08]} position={[0, 0.8, -0.22]} rotation={[-0.08, 0, 0]} mat="forest" radius={0.04} />
    </group>
  )
}

export function Armchair({ position, rotation, fabric = 'forest' }: P & { fabric?: 'forest' | 'terracotta' }) {
  return (
    <group position={position} rotation={rotation}>
      <RBox size={[0.86, 0.3, 0.82]} position={[0, 0.25, 0]} mat={fabric} radius={0.08} />
      <RBox size={[0.62, 0.14, 0.6]} position={[0, 0.45, 0.07]} mat="cream" radius={0.06} />
      <RBox size={[0.86, 0.62, 0.2]} position={[0, 0.6, -0.32]} rotation={[-0.12, 0, 0]} mat={fabric} radius={0.09} />
      <RBox size={[0.16, 0.34, 0.78]} position={[0.36, 0.5, 0.01]} mat={fabric} radius={0.07} />
      <RBox size={[0.16, 0.34, 0.78]} position={[-0.36, 0.5, 0.01]} mat={fabric} radius={0.07} />
      {[
        [0.34, 0.33],
        [-0.34, 0.33],
        [0.34, -0.33],
        [-0.34, -0.33],
      ].map(([x, z], i) => (
        <Cyl key={i} r={0.03} rb={0.022} h={0.1} position={[x, 0.05, z]} mat="woodDark" seg={8} />
      ))}
    </group>
  )
}

export function Sofa({ w, position, rotation }: P & { w: number }) {
  const seats = Math.max(2, Math.round(w / 0.8))
  const sw = (w - 0.36) / seats
  return (
    <group position={position} rotation={rotation}>
      <RBox size={[w, 0.3, 0.9]} position={[0, 0.25, 0]} mat="terracotta" radius={0.08} />
      <RBox size={[w, 0.6, 0.22]} position={[0, 0.6, -0.34]} rotation={[-0.1, 0, 0]} mat="terracotta" radius={0.09} />
      <RBox size={[0.18, 0.36, 0.86]} position={[w / 2 - 0.09, 0.48, 0]} mat="terracotta" radius={0.08} />
      <RBox size={[0.18, 0.36, 0.86]} position={[-w / 2 + 0.09, 0.48, 0]} mat="terracotta" radius={0.08} />
      {Array.from({ length: seats }, (_, i) => (
        <RBox key={i} size={[sw - 0.03, 0.13, 0.62]} position={[-w / 2 + 0.18 + sw * (i + 0.5), 0.46, 0.08]} mat="terracottaSoft" radius={0.06} />
      ))}
      <RBox size={[0.42, 0.36, 0.12]} position={[-w / 2 + 0.5, 0.66, -0.14]} rotation={[-0.25, 0.2, 0.05]} mat="cream" radius={0.06} />
      <RBox size={[0.42, 0.36, 0.12]} position={[w / 2 - 0.5, 0.66, -0.14]} rotation={[-0.25, -0.2, -0.05]} mat="forest" radius={0.06} />
    </group>
  )
}

export function RoundTable({ r, h, position }: P & { r: number; h: number }) {
  return (
    <group position={position}>
      <Cyl r={r} h={0.05} position={[0, h - 0.025, 0]} mat="woodLight" seg={28} />
      <Cyl r={0.05} h={h - 0.05} position={[0, (h - 0.05) / 2, 0]} mat="woodDark" seg={12} />
      <Cyl r={0.26} rb={0.3} h={0.04} position={[0, 0.02, 0]} mat="woodDark" seg={20} />
    </group>
  )
}

export function FloorLamp({ position, light = false }: P & { light?: boolean }) {
  return (
    <group position={position}>
      <Cyl r={0.16} rb={0.18} h={0.04} position={[0, 0.02, 0]} mat="graphite" seg={20} />
      <Cyl r={0.018} h={1.5} position={[0, 0.77, 0]} mat="brass" seg={8} />
      <Cyl r={0.15} rb={0.24} h={0.26} position={[0, 1.58, 0]} mat="parchment" seg={20} cast={false} />
      <Ball r={0.06} position={[0, 1.5, 0]} mat="lampGlow" cast={false} />
      {light && <pointLight position={[0, 1.45, 0]} color="#ffc27a" intensity={2.2} distance={4.5} decay={1.6} />}
    </group>
  )
}

export function TableLamp({ position, light = false }: P & { light?: boolean }) {
  return (
    <group position={position}>
      <Cyl r={0.07} rb={0.08} h={0.025} position={[0, 0.012, 0]} mat="brass" seg={16} />
      <Cyl r={0.012} h={0.3} position={[0, 0.16, 0]} mat="brass" seg={8} />
      <Cyl r={0.08} rb={0.14} h={0.14} position={[0, 0.34, 0]} mat="forest" seg={18} cast={false} />
      <Ball r={0.035} position={[0, 0.29, 0]} mat="lampGlow" cast={false} />
      {light && <pointLight position={[0, 0.25, 0]} color="#ffc27a" intensity={1.2} distance={3} decay={1.6} />}
    </group>
  )
}

/** A stack of closed books lying flat. */
export function BookStack({ position, rotation, count = 3, seed = 1 }: P & { count?: number; seed?: number }) {
  const books = useMemo(() => {
    let y = 0
    return Array.from({ length: count }, (_, i) => {
      const t = 0.035 + ((seed * 7 + i * 13) % 5) * 0.008
      const w = 0.2 + ((seed + i * 3) % 4) * 0.02
      const d = 0.15 + ((seed * 3 + i) % 3) * 0.02
      const b = { y: y + t / 2, t, w, d, rot: (((seed + i) % 5) - 2) * 0.08, color: bookSpines[(seed * 5 + i * 3) % bookSpines.length] }
      y += t
      return b
    })
  }, [count, seed])
  return (
    <group position={position} rotation={rotation}>
      {books.map((b, i) => (
        <group key={i} position={[0, b.y, 0]} rotation={[0, b.rot, 0]}>
          <mesh geometry={roundedBoxGeo(b.w, b.t, b.d, 0.006)} castShadow receiveShadow>
            <meshStandardMaterial color={b.color} roughness={0.8} />
          </mesh>
          <mesh geometry={roundedBoxGeo(b.w - 0.012, b.t - 0.01, b.d - 0.004, 0.002)} position={[0.006, 0, 0]} material={materials().parchment} />
        </group>
      ))}
    </group>
  )
}

/** An open book lying on a surface. */
export function OpenBook({ position, rotation, cover = '#4a6650' }: P & { cover?: string }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={roundedBoxGeo(0.36, 0.012, 0.24, 0.004)} position={[0, 0.006, 0]} receiveShadow>
        <meshStandardMaterial color={cover} roughness={0.8} />
      </mesh>
      <RBox size={[0.165, 0.018, 0.22]} position={[-0.088, 0.02, 0]} rotation={[0, 0, 0.05]} mat="cream" radius={0.004} cast={false} />
      <RBox size={[0.165, 0.018, 0.22]} position={[0.088, 0.02, 0]} rotation={[0, 0, -0.05]} mat="cream" radius={0.004} cast={false} />
    </group>
  )
}

export function Mug({ position }: P) {
  return (
    <group position={position}>
      <Cyl r={0.04} h={0.09} position={[0, 0.045, 0]} mat="terracotta" seg={14} />
      <mesh position={[0.045, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} material={materials().terracotta}>
        <torusGeometry args={[0.022, 0.007, 6, 12]} />
      </mesh>
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Plants. Leaves sway a little so the room never looks frozen.

export function Plant({ kind, scale = 1, position, seed = 0 }: P & { kind: 'fig' | 'fern' | 'snake'; scale?: number; seed?: number }) {
  const leaves = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!leaves.current) return
    const t = clock.elapsedTime + seed * 1.7
    leaves.current.rotation.z = Math.sin(t * 0.7) * 0.025
    leaves.current.rotation.x = Math.sin(t * 0.53 + 1) * 0.02
  })
  const foliage = useMemo(() => {
    const n = kind === 'fig' ? 9 : kind === 'fern' ? 12 : 7
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + seed
      const lvl = (i % 3) / 3
      if (kind === 'fig') return { pos: [Math.sin(a) * 0.22, 0.9 + lvl * 0.45 + (i % 2) * 0.1, Math.cos(a) * 0.22] as const, scale: [0.2, 0.12, 0.28] as const, rot: [0.3, a, 0] as const }
      if (kind === 'fern') return { pos: [Math.sin(a) * 0.25, 0.5 + lvl * 0.1, Math.cos(a) * 0.25] as const, scale: [0.08, 0.04, 0.34] as const, rot: [-0.5, a, 0] as const }
      return { pos: [Math.sin(a) * 0.07, 0.6 + lvl * 0.12, Math.cos(a) * 0.07] as const, scale: [0.06, 0.4, 0.02] as const, rot: [Math.sin(a) * 0.15, a, Math.cos(a) * 0.15] as const }
    })
  }, [kind, seed])
  const potH = kind === 'fig' ? 0.42 : 0.32
  return (
    <group position={position} scale={scale}>
      <Cyl r={0.2} rb={0.16} h={potH} position={[0, potH / 2, 0]} mat="terracotta" seg={18} />
      <Cyl r={0.19} h={0.02} position={[0, potH - 0.02, 0]} mat="woodDeep" seg={18} cast={false} />
      {kind === 'fig' && <Cyl r={0.025} h={0.9} position={[0, potH + 0.4, 0]} mat="woodDark" seg={6} />}
      <group ref={leaves} position={[0, potH - 0.3, 0]}>
        {foliage.map((l, i) => (
          <Ball key={i} r={1} position={[...l.pos]} scale={[...l.scale]} mat={i % 2 ? 'leaf' : 'leafDeep'} />
        ))}
      </group>
    </group>
  )
}

// ---------------------------------------------------------------------------------------------------------------
// Bookshelves with instanced decorative books.

type ShelfProps = P & { w: number; h: number; d: number; rows: number; modules?: number; reserve?: { row: number; from: number; to: number }[]; seed?: number }

export function shelfRowY(h: number, rows: number, row: number) {
  const plinth = 0.12
  const top = h - 0.1
  return plinth + ((top - plinth) / rows) * row
}

export function Bookshelf({ w, h, d, rows, modules = 1, reserve = [], seed = 1, position, rotation }: ShelfProps) {
  const t = 0.04
  const rowH = (h - 0.1 - 0.12) / rows
  return (
    <group position={position} rotation={rotation}>
      {/* carcass */}
      <RBox size={[w, h, 0.03]} position={[0, h / 2, -d / 2 + 0.015]} mat="woodDark" radius={0.01} />
      <RBox size={[w + 0.06, 0.06, d + 0.04]} position={[0, h - 0.03, 0.01]} mat="woodDeep" radius={0.02} />
      <RBox size={[w, 0.12, d]} position={[0, 0.06, 0]} mat="woodDeep" radius={0.015} />
      {Array.from({ length: modules + 1 }, (_, i) => (
        <RBox key={`v${i}`} size={[t, h - 0.06, d]} position={[-w / 2 + t / 2 + ((w - t) / modules) * i, (h - 0.06) / 2, 0]} mat="wood" radius={0.012} />
      ))}
      {Array.from({ length: rows - 1 }, (_, i) => (
        <RBox key={`s${i}`} size={[w - t, 0.03, d - 0.03]} position={[0, shelfRowY(h, rows, i + 1) - 0.015, 0.01]} mat="wood" radius={0.008} />
      ))}
      <ShelfBooks w={w} h={h} d={d} rows={rows} modules={modules} rowH={rowH} reserve={reserve} seed={seed} />
    </group>
  )
}

function ShelfBooks({ w, h, d, rows, modules, rowH, reserve, seed }: { w: number; h: number; d: number; rows: number; modules: number; rowH: number; reserve: { row: number; from: number; to: number }[]; seed: number }) {
  const mesh = useMemo(() => {
    let s = seed * 9301 + 49297
    const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
    const items: { x: number; y: number; z: number; w: number; h: number; d: number; lean: number; color: THREE.Color }[] = []
    const t = 0.04
    const moduleW = (w - t) / modules
    for (let row = 0; row < rows; row++) {
      const y0 = shelfRowY(h, rows, row)
      for (let m = 0; m < modules; m++) {
        const x0 = -w / 2 + t + moduleW * m + 0.01
        const x1 = x0 + moduleW - t - 0.02
        let x = x0
        // Leave the odd shelf section bare for a vase-free, lived-in rhythm.
        const sparse = rand() < 0.12
        while (x < x1 - 0.03) {
          const reserved = reserve.find((r) => r.row === row && x + 0.07 > r.from && x < r.to)
          if (reserved) {
            x = reserved.to + 0.01
            continue
          }
          if (sparse && rand() < 0.5) {
            x += 0.12
            continue
          }
          const bw = 0.025 + rand() * 0.045
          if (x + bw > x1) break
          const bh = Math.min(rowH - 0.04, 0.2 + rand() * 0.14)
          const bd = d * (0.6 + rand() * 0.25)
          const lean = rand() < 0.06 ? 0.22 : 0
          const base = new THREE.Color(bookSpines[Math.floor(rand() * bookSpines.length)])
          base.offsetHSL(0, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.06)
          items.push({ x: x + bw / 2 + (lean ? bh * 0.1 : 0), y: y0 + bh / 2, z: d / 2 - bd / 2 - 0.02, w: bw, h: bh, d: bd, lean, color: base })
          x += bw + (lean ? bh * 0.22 : 0.002)
          if (rand() < 0.05) x += 0.06
        }
      }
    }
    const geo = roundedBoxGeo(1, 1, 1, 0.08)
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.82 })
    const inst = new THREE.InstancedMesh(geo, mat, items.length)
    const m4 = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    items.forEach((b, i) => {
      q.setFromEuler(new THREE.Euler(0, 0, -b.lean))
      m4.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d))
      inst.setMatrixAt(i, m4)
      inst.setColorAt(i, b.color)
    })
    inst.castShadow = false
    inst.receiveShadow = true
    // Decorative books never take clicks; skip them when raycasting.
    inst.raycast = () => {}
    return inst
  }, [w, h, d, rows, modules, rowH, reserve, seed])
  return <primitive object={mesh} />
}
