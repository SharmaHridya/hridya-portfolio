import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { Project } from '../../data/projects'
import { heldAt, shelfView } from '../camera/shelfView'
import { prefersReducedMotion, useLibrary } from '../store'
import { cover as coverPrint, leftPage, rightPage, spine as spinePrint, usePrint } from './bookPages'
import { mark, PLATES } from './caseShelf'
import { setCursor } from './Interactable'
import { roundedBoxGeo } from './primitives'

// One case study as a real book. On the shelf it leans out when pointed at; choosing it swings it round to face the
// visitor, the cover opens and the leaves follow, to a spread with the project on the left and its pictures on the right.
// Clicking the page goes on to the full case study. Put away, it goes back into its own gap.

export type Shelved = { t: number; h: number; d: number; colour: string; at: THREE.Vector3 }

const COLS = 14
const LEAVES = 4 // the first is the right-hand page and never turns
const LAID = [0, -3.06, -3.075, -3.09]
const OPEN_COVER = -3.12
const SPINE_OUT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0))
const FINE_POINTER = typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

/** A leaf bound at the origin, `d` wide, from y0 to y1. `bend` shapes it; the back shares its points but is read from the
 *  other side. */
function leafGeometry(y0: number, y1: number) {
  const g = new THREE.PlaneGeometry(1, 1, COLS, 1)
  const back = new THREE.BufferGeometry()
  back.setIndex(g.index)
  back.setAttribute('position', g.attributes.position)
  back.setAttribute('normal', g.attributes.normal)
  const uv = g.attributes.uv.clone()
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
  back.setAttribute('uv', uv)
  return { front: g, back, y0, y1 }
}
type Leaf = ReturnType<typeof leafGeometry>

/** Lays the leaf out as a curve: `turn` is its angle, `lag` how far the outer edge trails, `arch` its rise at the fold. */
function bend({ front, y0, y1 }: Leaf, d: number, turn: number, lag: number, arch: number) {
  const p = front.attributes.position as THREE.BufferAttribute
  let [x, z] = [0, 0]
  for (let i = 0; i <= COLS; i++) {
    const u = i / COLS
    p.setXYZ(i, x, y1, z)
    p.setXYZ(i + COLS + 1, x, y0, z)
    const a = turn + lag * u + arch * (1 - u) ** 3
    x += (-Math.sin(a) * d) / COLS
    z -= (Math.cos(a) * d) / COLS
  }
  p.needsUpdate = true
  front.computeVertexNormals()
}

/** The project's film, playing in the top half of the page. Only where there is room and bandwidth for it. */
function useFilm(src: string | undefined, on: boolean) {
  const [film, setFilm] = useState<THREE.VideoTexture | null>(null)
  useEffect(() => {
    if (!src || !on || !FINE_POINTER || prefersReducedMotion()) return
    const v = Object.assign(document.createElement('video'), { src, muted: true, loop: true, playsInline: true, preload: 'auto' })
    const t = new THREE.VideoTexture(v)
    t.colorSpace = THREE.SRGBColorSpace
    const ready = () => setFilm(t)
    v.addEventListener('playing', ready, { once: true })
    void v.play().catch(() => {})
    return () => {
      v.removeEventListener('playing', ready)
      setFilm(null)
      v.pause()
      v.removeAttribute('src')
      v.load()
      t.dispose()
    }
  }, [src, on])
  return film
}

export function CaseBook({ project: p, index, shelved }: { project: Project; index: number; shelved: Shelved }) {
  const { t, h, d, colour, at } = shelved
  const id = `book:${p.slug}`
  const root = useRef<THREE.Group>(null)
  const tilt = useRef<THREE.Group>(null)
  const board = useRef<THREE.Group>(null)
  const active = useLibrary((s) => s.book === p.slug)
  const reading = useLibrary((s) => s.reading)
  const hovered = useLibrary((s) => s.hover?.id === id)
  const beside = useLibrary((s) => (s.book ? 0 : s.hover?.id === `book:${p.slug}` ? 0 : aside(s.hover?.id, index)))
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  // Everything inside is only made once the book has first been opened.
  const [opened, setOpened] = useState(false)
  if (active && !opened) setOpened(true)
  const [out, setOut] = useState(false)

  const spine = usePrint(Math.round((1100 * t) / h), 1100, true, spinePrint(p, colour))
  const front = usePrint(768, Math.round((768 * h) / d), opened, coverPrint(p, colour))
  const left = usePrint(1024, Math.round((1024 * h) / d), opened, leftPage(p))
  const right = usePrint(1024, Math.round((1024 * h) / d), opened, rightPage(p), PLATES[p.slug])
  const film = useFilm(p.demo?.src, active)

  const made = useMemo(() => {
    const cloth = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85 })
    const paper = new THREE.MeshStandardMaterial({ color: '#efe5cf', roughness: 1, side: THREE.DoubleSide })
    const printed = (map: THREE.Texture, glow: number, side: THREE.Side) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow, side })
    return {
      cloth,
      paper,
      spine: [cloth, cloth, cloth, cloth, new THREE.MeshStandardMaterial({ map: spine, roughness: 0.8 }), cloth],
      cover: [new THREE.MeshStandardMaterial({ map: front, roughness: 0.85 }), cloth, cloth, cloth, cloth, cloth],
      left: printed(left, 0.34, THREE.BackSide),
      right: printed(right, 0.42, THREE.FrontSide),
      leaves: Array.from({ length: LEAVES }, () => leafGeometry(-h / 2 + 0.006, h / 2 - 0.006)),
      film: leafGeometry(0, h / 2 - 0.006),
    }
  }, [colour, spine, front, left, right, h])
  const screen = useMemo(() => (film ? new THREE.MeshBasicMaterial({ map: film, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) : null), [film])
  useEffect(() => {
    if (!film) return
    // The film is a little wider than half a page: trim its sides.
    const share = d / (h / 2) / (16 / 9)
    film.repeat.x = share
    film.offset.x = (1 - share) / 2
    return () => screen?.dispose()
  }, [film, screen, d, h])

  // The room goes dim behind an open book.
  const shade = useMemo(() => new THREE.MeshBasicMaterial({ color: '#0d0805', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [])

  // The pose: where the middle of the spine is, which way the open book faces, and how far everything has opened.
  const pose = useMemo(() => ({ pos: at.clone(), quat: SPINE_OUT.clone(), lean: 0, scale: 1, cover: 0, turn: Array(LEAVES).fill(0) as number[] }), [at])
  const lay = useMemo(
    () => () => {
      const g = root.current
      if (!g || !board.current) return
      g.position.copy(pose.pos)
      g.scale.setScalar(pose.scale)
      g.quaternion.setFromAxisAngle(X, pose.lean).multiply(pose.quat)
      board.current.rotation.y = pose.cover
      const openness = pose.cover / OPEN_COVER
      // Open, the board lies behind the leaves it was in front of.
      board.current.position.x = t / 2 - 0.0045 - openness * 0.022
      shade.opacity = openness * 0.5
      shade.visible = openness > 0.01
      made.leaves.forEach((leaf, i) => {
        const k = pose.turn[i]
        bend(leaf, d - 0.012, LAID[i] * k, Math.sin(k * Math.PI) * 0.85, openness * (i ? 0.42 * k * k : -0.42))
      })
      bend(made.film, d - 0.012, 0, 0, openness * -0.42)
    },
    [pose, made, d, t, shade],
  )
  useEffect(lay, [lay, out])

  useEffect(() => {
    const still = prefersReducedMotion()
    const tl = gsap.timeline({ onUpdate: lay })
    const go = (pos: THREE.Vector3, quat: THREE.Quaternion, duration: number, when: number, ease: string) => {
      const from = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
      const k = { t: 0 }
      tl.to(
        k,
        {
          t: 1,
          duration,
          ease,
          onStart: () => {
            from.pos.copy(pose.pos)
            from.quat.copy(pose.quat)
          },
          onUpdate: () => {
            pose.pos.lerpVectors(from.pos, pos, k.t)
            pose.quat.slerpQuaternions(from.quat, quat, k.t)
          },
        },
        when,
      )
    }
    if (active) {
      setOut(true)
      const held = heldAt(shelfView('projects', { width, height }, reading), { width, height }, reading, d * 2, h)
      if (still) {
        Object.assign(pose, { pos: held.pos, quat: held.quat, scale: held.scale, lean: 0, cover: OPEN_COVER, turn: [0, 1, 1, 1] })
        lay()
        return
      }
      const fresh = pose.pos.distanceTo(at) < 0.12
      if (fresh) {
        // Tipped out by the top of its spine, the way you take any book from a full shelf.
        tl.to(pose, { lean: 0.2, duration: 0.26, ease: 'power2.out' }, 0)
        go(at.clone().add(new THREE.Vector3(0, 0.012, 0.27)), SPINE_OUT, 0.4, 0.06, 'power2.in')
      }
      const off = fresh ? 0.44 : 0
      tl.to(pose, { lean: 0, duration: 0.5, ease: 'power2.out' }, off)
      go(held.pos, held.quat, fresh ? 1 : 0.85, off, fresh ? 'power3.out' : 'power3.inOut')
      tl.to(pose, { scale: held.scale, duration: 0.85, ease: 'power2.inOut' }, off)
      tl.to(pose, { cover: OPEN_COVER, duration: 1, ease: 'power2.inOut' }, off + (fresh ? 0.34 : 0))
      for (let i = LEAVES - 1; i > 0; i--) tl.to(pose.turn, { [i]: 1, duration: 0.95, ease: 'power2.inOut' }, off + (fresh ? 0.42 + (LEAVES - i) * 0.13 : 0))
      return () => void tl.kill()
    }
    if (pose.pos.distanceTo(at) < 0.12) return
    if (still) {
      Object.assign(pose, { pos: at.clone(), quat: SPINE_OUT.clone(), lean: 0, scale: 1, cover: 0, turn: Array(LEAVES).fill(0) })
      lay()
      setOut(false)
      return
    }
    for (let i = 1; i < LEAVES; i++) tl.to(pose.turn, { [i]: 0, duration: 0.42, ease: 'power2.inOut' }, (i - 1) * 0.05)
    tl.to(pose, { cover: 0, duration: 0.5, ease: 'power2.inOut' }, 0.12)
    go(at.clone().add(new THREE.Vector3(0, 0.012, 0.27)), SPINE_OUT, 0.72, 0.24, 'power2.inOut')
    tl.to(pose, { scale: 1, duration: 0.7, ease: 'power2.inOut' }, 0.24)
    tl.to(pose, { lean: 0.16, duration: 0.25, ease: 'power2.out' }, 0.78)
    go(at, SPINE_OUT, 0.36, 0.96, 'power2.in')
    tl.to(pose, { lean: 0, duration: 0.3, ease: 'power2.in' }, 1.04).call(() => setOut(false))
    return () => void tl.kill()
  }, [active, reading, width, height, pose, lay, at, d, h])

  // On the shelf: out a little when pointed at, and room made for a neighbour.
  useEffect(() => {
    if (active || out) return
    const tw = gsap.timeline({ onUpdate: lay, defaults: { duration: 0.45, ease: 'power3.out' } })
    tw.to(pose.pos, { x: at.x + beside * 0.007, z: at.z + (hovered ? 0.05 : 0) }, 0).to(pose, { lean: hovered ? 0.11 : 0 }, 0)
    return () => void tw.kill()
  }, [hovered, beside, active, out, pose, lay, at])

  const point = useMemo(() => new THREE.Vector3(), [])
  useFrame((state, dt) => {
    const g = tilt.current
    if (!g) return
    // Held, it turns a little in the hand towards the pointer.
    const k = active && !prefersReducedMotion() ? 1 : 0
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, k * state.pointer.x * 0.13, 5, dt)
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, k * -state.pointer.y * 0.08, 5, dt)
    if (!hovered || active) return
    const front = at.z + 0.05
    point.set(at.x, at.y + h / 2, front + 0.02).project(state.camera)
    mark.id = p.slug
    mark.x = (point.x * 0.5 + 0.5) * width
    mark.top = (0.5 - point.y * 0.5) * height
    point.set(at.x, at.y - h / 2, front - 0.02).project(state.camera)
    mark.bottom = (0.5 - point.y * 0.5) * height
  })

  return (
    <group
      ref={root}
      name={`project_book_${p.slug}`}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        useLibrary.getState().setHover(active ? { id, label: 'Read the case study' } : { id, label: p.title, hint: p.kicker })
        setCursor(true)
      }}
      onPointerOut={() => {
        useLibrary.getState().clearHover(id)
        setCursor(false)
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6) return
        e.stopPropagation()
        useLibrary.getState().openBook(p.slug, active)
      }}
    >
      <mesh position={[0, 0, -0.25]} material={shade} raycast={() => null}>
        <planeGeometry args={[7, 5]} />
      </mesh>
      <group ref={tilt}>
        {/* From here in: the spine faces +z and the front board +x, as it stands on the shelf. */}
        <group rotation-y={-Math.PI / 2} position={[d / 2, 0, 0]}>
          <mesh geometry={roundedBoxGeo(t - 0.02, h - 0.012, d - 0.014, 0.003)} position={[0, 0, -0.005]} material={made.paper} castShadow />
          <mesh geometry={roundedBoxGeo(0.009, h, d, 0.003)} position={[-t / 2 + 0.0045, 0, 0]} material={made.cloth} castShadow />
          <mesh position={[-0.0045, 0, d / 2 - 0.006]} material={made.spine} castShadow>
            <boxGeometry args={[t - 0.009, h, 0.012]} />
          </mesh>
          <group ref={board} position={[t / 2 - 0.0045, 0, d / 2]}>
            <mesh position={[0, 0, -d / 2]} material={made.cover} castShadow>
              <boxGeometry args={[0.009, h, d]} />
            </mesh>
          </group>
          {out && (
            <group position={[t / 2 - 0.0075, 0, d / 2 - 0.003]}>
              {made.leaves.map((leaf, i) => (
                <group key={i}>
                  <mesh geometry={leaf.front} material={i ? made.paper : made.right} frustumCulled={false} />
                  {i === 1 && <mesh geometry={leaf.back} material={made.left} frustumCulled={false} />}
                </group>
              ))}
              {screen && <mesh geometry={made.film.front} material={screen} frustumCulled={false} />}
            </group>
          )}
        </group>
      </group>
    </group>
  )
}

const X = new THREE.Vector3(1, 0, 0)

/** Which way a neighbour of the hovered book leans to make room: the shelf's order is the projects' own. */
const order: string[] = []
export const shelve = (slugs: string[]) => void order.splice(0, order.length, ...slugs)
function aside(hover: string | undefined, index: number) {
  const i = hover?.startsWith('book:') ? order.indexOf(hover.slice(5)) : -1
  return i < 0 ? 0 : Math.sign(index - i) * (Math.abs(index - i) === 1 ? 1 : 0.5)
}
