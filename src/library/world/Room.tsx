import { Sparkles } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { ROOM, WINDOWS } from './layout'
import { materials } from './materials'
import { RBox } from './primitives'
import { beamGradient } from './textures'

// The shell: floor, the two full walls (back and left) with their windows, the knee-height cut-away walls at the
// front and right, and the diorama plinth the whole room stands on.

const W = ROOM.maxX - ROOM.minX
const D = ROOM.maxZ - ROOM.minZ
const T = ROOM.wallThickness
const H = ROOM.wallHeight
const WAINSCOT = 1.0

type Opening = { center: number; width: number; sill: number; top: number }

/** Splits a wall into solid boxes around its window openings. `u` runs along the wall. */
function wallPieces(from: number, to: number, openings: Opening[]) {
  const pieces: { u0: number; u1: number; y0: number; y1: number }[] = []
  const sorted = [...openings].sort((a, b) => a.center - b.center)
  let u = from
  for (const o of sorted) {
    const a = o.center - o.width / 2
    const b = o.center + o.width / 2
    pieces.push({ u0: u, u1: a, y0: 0, y1: H })
    pieces.push({ u0: a, u1: b, y0: 0, y1: o.sill })
    pieces.push({ u0: a, u1: b, y0: o.top, y1: H })
    u = b
  }
  pieces.push({ u0: u, u1: to, y0: 0, y1: H })
  return pieces.filter((p) => p.u1 - p.u0 > 0.001 && p.y1 - p.y0 > 0.001)
}

function Floor() {
  const moveTo = useLibrary((s) => s.moveTo)
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, D)
    g.rotateX(-Math.PI / 2)
    // UVs in metres / 2, so one plank texture repeat covers 2 m.
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (W / 2), uv.getY(i) * (D / 2))
    return g
  }, [])
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    // A drag (orbiting the camera) is not a click.
    if (e.delta > 6) return
    e.stopPropagation()
    moveTo(e.point.x, e.point.z)
  }
  return <mesh name="floor" geometry={geo} material={materials().floor} position={[(ROOM.minX + ROOM.maxX) / 2, 0, (ROOM.minZ + ROOM.maxZ) / 2]} receiveShadow onClick={onClick} />
}

function BackWall() {
  const openings = WINDOWS.filter((w) => w.wall === 'back')
  const z = ROOM.minZ - T / 2
  const m = materials()
  return (
    <group name="wall_back">
      {wallPieces(ROOM.minX - T, ROOM.maxX + T, openings).map((p, i) => (
        <mesh key={i} position={[(p.u0 + p.u1) / 2, (p.y0 + p.y1) / 2, z]} material={m.plaster} castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[p.u1 - p.u0, p.y1 - p.y0, T]} />
        </mesh>
      ))}
      <Wainscot along="x" from={ROOM.minX} to={ROOM.maxX} at={ROOM.minZ + 0.02} openings={openings} />
      {openings.map((o, i) => (
        <WindowFrame key={i} wall="back" o={o} />
      ))}
    </group>
  )
}

function LeftWall() {
  const openings = WINDOWS.filter((w) => w.wall === 'left')
  const x = ROOM.minX - T / 2
  const m = materials()
  return (
    <group name="wall_left">
      {wallPieces(ROOM.minZ, ROOM.maxZ + T, openings).map((p, i) => (
        <mesh key={i} position={[x, (p.y0 + p.y1) / 2, (p.u0 + p.u1) / 2]} material={m.plaster} castShadow receiveShadow raycast={() => null}>
          <boxGeometry args={[T, p.y1 - p.y0, p.u1 - p.u0]} />
        </mesh>
      ))}
      <Wainscot along="z" from={ROOM.minZ} to={ROOM.maxZ} at={ROOM.minX + 0.02} openings={openings} />
      {openings.map((o, i) => (
        <WindowFrame key={i} wall="left" o={o} />
      ))}
    </group>
  )
}

/** Forest-green panelling to dado height, with a wooden rail, interrupted by low window sills. */
function Wainscot({ along, from, to, at, openings }: { along: 'x' | 'z'; from: number; to: number; at: number; openings: Opening[] }) {
  const m = materials()
  const segs = wallPieces(from, to, openings.filter((o) => o.sill < WAINSCOT)).filter((p) => p.y0 === 0 && p.y1 === H)
  const full = openings.some((o) => o.sill < WAINSCOT) ? segs : [{ u0: from, u1: to }]
  const place = (u: number, y: number): [number, number, number] => (along === 'x' ? [u, y, at] : [at, y, u])
  const size = (len: number, h: number, depth: number): [number, number, number] => (along === 'x' ? [len, h, depth] : [depth, h, len])
  return (
    <group>
      {full.map((s, i) => {
        const len = s.u1 - s.u0
        const c = (s.u0 + s.u1) / 2
        return (
          <group key={i}>
            <mesh position={place(c, WAINSCOT / 2)} material={m.wainscot} receiveShadow raycast={() => null}>
              <boxGeometry args={size(len, WAINSCOT, 0.04)} />
            </mesh>
            <RBox size={size(len, 0.05, 0.07)} position={place(c, WAINSCOT + 0.02)} mat="woodDark" radius={0.015} />
            <RBox size={size(len, 0.12, 0.06)} position={place(c, 0.06)} mat="woodDeep" radius={0.01} />
          </group>
        )
      })}
      {/* A sill board under each window that sits below the rail. */}
      {openings
        .filter((o) => o.sill < WAINSCOT)
        .map((o, i) => (
          <mesh key={`sill${i}`} position={place(o.center, o.sill / 2)} material={m.wainscot} receiveShadow raycast={() => null}>
            <boxGeometry args={size(o.width, o.sill, 0.04)} />
          </mesh>
        ))}
    </group>
  )
}

function WindowFrame({ wall, o }: { wall: 'back' | 'left'; o: Opening }) {
  const m = materials()
  const h = o.top - o.sill
  const yc = (o.sill + o.top) / 2
  // Local frame: x along the wall, z out of the wall into the room.
  const group: { position: [number, number, number]; rotation: [number, number, number] } =
    wall === 'back' ? { position: [o.center, 0, ROOM.minZ - T / 2], rotation: [0, 0, 0] } : { position: [ROOM.minX - T / 2, 0, o.center], rotation: [0, Math.PI / 2, 0] }
  const bars = Math.max(1, Math.round(o.width / 0.6)) - 1
  return (
    <group {...group}>
      {/* outside: a warm, softly lit garden card so the window reads as daylight */}
      <mesh position={[0, yc, -0.3]} material={m.sky} raycast={() => null}>
        <planeGeometry args={[o.width + 0.3, h + 0.3]} />
      </mesh>
      <mesh position={[-o.width * 0.2, o.sill + 0.15, -0.24]} scale={[1, 0.8, 0.15]} raycast={() => null}>
        <sphereGeometry args={[Math.min(0.55, o.width * 0.3), 12, 10]} />
        <meshBasicMaterial color="#9fb68a" toneMapped={false} />
      </mesh>
      <mesh position={[o.width * 0.28, o.sill + 0.05, -0.26]} scale={[1, 0.8, 0.15]} raycast={() => null}>
        <sphereGeometry args={[Math.min(0.5, o.width * 0.28), 12, 10]} />
        <meshBasicMaterial color="#b4c597" toneMapped={false} />
      </mesh>
      <mesh position={[0, yc, 0]} material={m.glass} raycast={() => null}>
        <planeGeometry args={[o.width, h]} />
      </mesh>
      {/* frame */}
      <RBox size={[o.width + 0.12, 0.08, T + 0.1]} position={[0, o.sill - 0.02, 0.03]} mat="woodDark" radius={0.02} />
      <RBox size={[o.width + 0.12, 0.08, T + 0.04]} position={[0, o.top + 0.02, 0]} mat="woodDark" radius={0.02} />
      <RBox size={[0.07, h, T + 0.04]} position={[-o.width / 2, yc, 0]} mat="woodDark" radius={0.02} />
      <RBox size={[0.07, h, T + 0.04]} position={[o.width / 2, yc, 0]} mat="woodDark" radius={0.02} />
      {Array.from({ length: bars }, (_, i) => (
        <RBox key={i} size={[0.035, h, 0.04]} position={[-o.width / 2 + (o.width / (bars + 1)) * (i + 1), yc, 0]} mat="woodDark" radius={0.01} cast={false} />
      ))}
      <RBox size={[o.width, 0.035, 0.04]} position={[0, o.sill + h * 0.62, 0]} mat="woodDark" radius={0.01} cast={false} />
      {/* sill ledge inside */}
      <RBox size={[o.width + 0.2, 0.04, 0.22]} position={[0, o.sill, T / 2 + 0.08]} mat="woodLight" radius={0.015} />
    </group>
  )
}

/** Light shafts and dust in the window beams. Purely decorative; disabled on the low quality tier. */
function WindowBeams() {
  const beamMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: beamGradient(), transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }),
    [],
  )
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    beamMat.opacity = 0.18 + Math.sin(clock.elapsedTime * 0.25) * 0.04
  })
  return (
    <group ref={ref}>
      {WINDOWS.filter((w) => w.wall === 'left').map((o, i) => {
        const h = o.top - o.sill
        return (
          <group key={i} position={[ROOM.minX + 1.6, (o.sill + o.top) / 2 - 0.9, o.center + 0.3]} rotation={[0, Math.PI / 2, -0.7]}>
            <mesh material={beamMat} raycast={() => null}>
              <planeGeometry args={[o.width * 1.05, h * 1.9]} />
            </mesh>
          </group>
        )
      })}
      <Sparkles count={36} scale={[2.6, 2.4, 4.5]} position={[ROOM.minX + 1.8, 1.6, 1.4]} size={2.2} speed={0.18} opacity={0.55} color="#ffe6b8" noise={0.6} />
    </group>
  )
}

function KneeWalls() {
  const k = ROOM.kneeWall
  const { fromX, toX } = ROOM.entrance
  const z = ROOM.maxZ + T / 2
  const x = ROOM.maxX + T / 2
  const frontLeft = fromX - (ROOM.minX - T)
  const frontRight = ROOM.maxX + T - toX
  return (
    <group name="knee_walls">
      <RBox size={[frontLeft, k, T]} position={[ROOM.minX - T + frontLeft / 2, k / 2, z]} mat="wainscot" radius={0.02} />
      <RBox size={[frontRight, k, T]} position={[toX + frontRight / 2, k / 2, z]} mat="wainscot" radius={0.02} />
      <RBox size={[T, k, D + T]} position={[x, k / 2, (ROOM.minZ + ROOM.maxZ + T) / 2]} mat="wainscot" radius={0.02} />
      {/* caps */}
      <RBox size={[frontLeft + 0.04, 0.05, T + 0.08]} position={[ROOM.minX - T + frontLeft / 2, k + 0.025, z]} mat="woodDark" radius={0.02} />
      <RBox size={[frontRight + 0.04, 0.05, T + 0.08]} position={[toX + frontRight / 2, k + 0.025, z]} mat="woodDark" radius={0.02} />
      <RBox size={[T + 0.08, 0.05, D + T + 0.04]} position={[x, k + 0.025, (ROOM.minZ + ROOM.maxZ + T) / 2]} mat="woodDark" radius={0.02} />
      {/* entrance posts and doormat */}
      <RBox size={[0.22, 1.2, 0.32]} position={[fromX - 0.11, 0.6, z]} mat="woodDark" radius={0.04} />
      <RBox size={[0.22, 1.2, 0.32]} position={[toX + 0.11, 0.6, z]} mat="woodDark" radius={0.04} />
      <mesh position={[fromX - 0.11, 1.26, z]} castShadow>
        <sphereGeometry args={[0.1, 14, 10]} />
        <meshStandardMaterial color="#fff1cf" emissive="#ffcf86" emissiveIntensity={1.2} />
      </mesh>
      <mesh position={[toX + 0.11, 1.26, z]} castShadow>
        <sphereGeometry args={[0.1, 14, 10]} />
        <meshStandardMaterial color="#fff1cf" emissive="#ffcf86" emissiveIntensity={1.2} />
      </mesh>
      <RBox size={[toX - fromX - 0.5, 0.02, 0.9]} position={[(fromX + toX) / 2, 0.01, ROOM.maxZ - 0.6]} mat="terracotta" radius={0.008} cast={false} />
    </group>
  )
}

/** The diorama base the room stands on, and a walkway out of the entrance. */
function Plinth() {
  const m = materials()
  return (
    <group raycast={() => null}>
      <mesh position={[(ROOM.minX + ROOM.maxX) / 2, -0.39, (ROOM.minZ + ROOM.maxZ) / 2]} material={m.woodDeep} receiveShadow raycast={() => null}>
        <boxGeometry args={[W + 1.4, 0.7, D + 1.4]} />
      </mesh>
      <mesh position={[(ROOM.minX + ROOM.maxX) / 2, -0.025, (ROOM.minZ + ROOM.maxZ) / 2]} receiveShadow raycast={() => null}>
        <boxGeometry args={[W + 1.2, 0.01, D + 1.2]} />
        <meshStandardMaterial color="#7d9a6d" roughness={1} />
      </mesh>
      <mesh position={[(ROOM.entrance.fromX + ROOM.entrance.toX) / 2, -0.01, ROOM.maxZ + 0.55]} receiveShadow raycast={() => null}>
        <boxGeometry args={[ROOM.entrance.toX - ROOM.entrance.fromX - 0.4, 0.02, 0.9]} />
        <meshStandardMaterial color="#d9c7a3" roughness={1} />
      </mesh>
    </group>
  )
}

/** A wall clock that keeps real time. */
export function WallClock({ position }: { position: [number, number, number] }) {
  const hour = useRef<THREE.Group>(null)
  const minute = useRef<THREE.Group>(null)
  useFrame(() => {
    const d = new Date()
    const mins = d.getMinutes() + d.getSeconds() / 60
    if (minute.current) minute.current.rotation.z = -(mins / 60) * Math.PI * 2
    if (hour.current) hour.current.rotation.z = -(((d.getHours() % 12) + mins / 60) / 12) * Math.PI * 2
  })
  const m = materials()
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.woodDark} castShadow>
        <cylinderGeometry args={[0.34, 0.34, 0.05, 32]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.026]} material={m.cream}>
        <cylinderGeometry args={[0.29, 0.29, 0.01, 32]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return (
          <mesh key={i} position={[Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0.034]} material={m.graphite}>
            <boxGeometry args={[0.015, i % 3 === 0 ? 0.05 : 0.025, 0.005]} />
          </mesh>
        )
      })}
      <group position={[0, 0, 0.04]}>
        <group ref={hour}>
          <mesh position={[0, 0.065, 0]} material={m.graphite}>
            <boxGeometry args={[0.02, 0.15, 0.005]} />
          </mesh>
        </group>
        <group ref={minute} position={[0, 0, 0.004]}>
          <mesh position={[0, 0.1, 0]} material={m.terracotta}>
            <boxGeometry args={[0.012, 0.23, 0.005]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function Room({ effects }: { effects: boolean }) {
  return (
    <group name="room">
      <Plinth />
      <Floor />
      <BackWall />
      <LeftWall />
      <KneeWalls />
      {effects && <WindowBeams />}
    </group>
  )
}
