import type { ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { projects, type Project } from '../../data/projects'
import { prefersReducedMotion, useLibrary } from '../store'
import { FURNITURE } from './layout'
import { materials } from './materials'
import { RBox, SANS, SERIF, roundedBoxGeo, useCanvasTexture } from './primitives'
import { setCursor } from './Interactable'
import { shelfRowY } from './furniture'

// The five case-study books on the main shelf. Hovering nudges a book forward; choosing one lifts it off the
// shelf, turns it towards the visitor and opens the cover, while the case study opens beside it.

const SHELF = FURNITURE.mainShelf
export const PROJECT_ROW = 2
export const PROJECT_RESERVE = { row: PROJECT_ROW, from: -1.3, to: 0.22 }

const BOOK = { t: 0.11, h: 0.42, d: 0.3 }
const COVERS = ['#7a3b2a', '#33493a', '#9c5b3c', '#4d3122', '#3b3a38']
const GILT = '#e3c48a'

const shelfFront = SHELF.pos[1] + SHELF.d / 2
const rowY = shelfRowY(SHELF.h, 6, PROJECT_ROW)

function homeOf(i: number) {
  const x = SHELF.pos[0] - 1.1 + i * 0.25
  return new THREE.Vector3(x, rowY + BOOK.h / 2 + 0.002, shelfFront - BOOK.d / 2 + 0.02)
}

/** Where an opened book is held up, in front of the shelf and a little left of centre. */
export const BOOK_PRESENT = new THREE.Vector3(SHELF.pos[0] - 0.75, 1.55, SHELF.pos[1] + 1.45)

export function ProjectBooks() {
  return (
    <group name="project_books">
      {projects.map((p, i) => (
        <ProjectBook key={p.slug} project={p} index={i} home={homeOf(i)} present={BOOK_PRESENT} size={BOOK} />
      ))}
      {/* brass bookends */}
      <RBox size={[0.02, 0.22, 0.22]} position={[SHELF.pos[0] - 1.26, rowY + 0.11, shelfFront - 0.13]} mat="brass" radius={0.006} />
      <RBox size={[0.02, 0.22, 0.22]} position={[SHELF.pos[0] + 0.15, rowY + 0.11, shelfFront - 0.13]} mat="brass" radius={0.006} />
      <ShelfPlaque />
    </group>
  )
}

function ShelfPlaque() {
  const tex = useCanvasTexture(
    512,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#4d3122'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = GILT
      ctx.lineWidth = 4
      ctx.strokeRect(8, 8, w - 16, h - 16)
      ctx.fillStyle = GILT
      ctx.font = `600 44px ${SERIF}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('Case Studies', w / 2, h / 2 + 2)
    },
    [],
  )
  return (
    <mesh position={[SHELF.pos[0] - 0.55, rowY + shelfRowY(SHELF.h, 6, 1) - shelfRowY(SHELF.h, 6, 0) - 0.07, shelfFront + 0.012]}>
      <planeGeometry args={[0.6, 0.11]} />
      <meshStandardMaterial map={tex} roughness={0.6} />
    </mesh>
  )
}

type BookSize = { t: number; h: number; d: number }

/** One case study as a real book. `home` is its place on the shelf, `present` where it is held up when chosen. */
export function ProjectBook({ project, index, home: at, present, size: BOOK }: { project: Project; index: number; home: THREE.Vector3; present: THREE.Vector3; size: BookSize }) {
  const group = useRef<THREE.Group>(null)
  const cover = useRef<THREE.Group>(null)
  const active = useLibrary((s) => s.book === project.slug)
  const hovered = useLibrary((s) => s.hover?.id === `book:${project.slug}`)
  const openBook = useLibrary((s) => s.openBook)
  const setHover = useLibrary((s) => s.setHover)
  const clearHover = useLibrary((s) => s.clearHover)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const home = useMemo(() => at.clone(), [at.x, at.y, at.z])
  const colour = COVERS[index % COVERS.length]

  const spine = useCanvasTexture(
    Math.round((488 * BOOK.t) / BOOK.h),
    488,
    (ctx, w, h) => {
      ctx.fillStyle = colour
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = GILT
      ctx.fillRect(0, 26, w, 5)
      ctx.fillRect(0, 38, w, 2)
      ctx.fillRect(0, h - 40, w, 2)
      ctx.fillRect(0, h - 31, w, 5)
      ctx.font = `600 30px ${SERIF}`
      ctx.textAlign = 'center'
      ctx.fillText(project.index, w / 2, h - 58)
      ctx.save()
      ctx.translate(w / 2, h / 2 - 20)
      ctx.rotate(Math.PI / 2)
      ctx.textBaseline = 'middle'
      const title = project.title
      let size = 46
      ctx.font = `600 ${size}px ${SERIF}`
      while (ctx.measureText(title).width > h - 150 && size > 22) ctx.font = `600 ${(size -= 2)}px ${SERIF}`
      ctx.fillText(title, 0, 0)
      ctx.restore()
    },
    [project.slug],
  )

  const coverTex = useCanvasTexture(
    300,
    420,
    (ctx, w, h) => {
      ctx.fillStyle = colour
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = GILT
      ctx.lineWidth = 3
      ctx.strokeRect(16, 16, w - 32, h - 32)
      ctx.lineWidth = 1
      ctx.strokeRect(24, 24, w - 48, h - 48)
      ctx.fillStyle = GILT
      ctx.textAlign = 'center'
      ctx.font = `500 15px ${SANS}`
      ctx.fillText(project.kicker.toUpperCase(), w / 2, 92)
      wrap(ctx, project.title, w / 2, 170, w - 70, 40, `600 36px ${SERIF}`)
      ctx.font = `italic 400 20px ${SERIF}`
      ctx.fillText(project.period, w / 2, h - 70)
    },
    [project.slug],
  )

  const pageTex = useCanvasTexture(
    300,
    420,
    (ctx, w, h) => {
      ctx.fillStyle = '#f4ead6'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#3b3a38'
      ctx.textAlign = 'left'
      ctx.font = `500 13px ${SANS}`
      ctx.fillText(`${project.index} · ${project.kicker}`.toUpperCase(), 26, 46)
      wrap(ctx, project.title, 26, 92, w - 52, 32, `600 30px ${SERIF}`, 'left')
      wrap(ctx, project.summary, 26, 170, w - 52, 21, `400 16px ${SERIF}`, 'left', 9)
    },
    [project.slug],
  )

  const spineMats = useMemo(() => {
    const base = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7 })
    const spineMat = new THREE.MeshStandardMaterial({ map: spine, roughness: 0.6 })
    return [base, base, base, base, spineMat, base]
  }, [colour, spine])
  const coverMats = useMemo(() => {
    const base = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7 })
    const front = new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.6 })
    const inside = materials().cream
    return [front, inside, base, base, base, base]
  }, [colour, coverTex])
  const pageMats = useMemo(() => {
    const p = materials().parchment
    return [new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.95 }), p, p, p, p, p]
  }, [pageTex])

  // Lift, turn and open, or put back.
  useEffect(() => {
    const g = group.current
    const c = cover.current
    if (!g || !c) return
    const quick = prefersReducedMotion()
    gsap.killTweensOf([g.position, g.rotation, c.rotation])
    if (active) {
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } })
      if (quick) {
        g.position.copy(present)
        g.rotation.set(-0.18, -Math.PI / 2 + 0.25, 0)
        c.rotation.y = -2.55
        return
      }
      tl.to(g.position, { z: home.z + 0.4, duration: 0.35, ease: 'power2.out' })
        .to(g.position, { x: present.x, y: present.y, z: present.z, duration: 0.8 })
        .to(g.rotation, { x: -0.18, y: -Math.PI / 2 + 0.25, duration: 0.8 }, '<')
        .to(c.rotation, { y: -2.55, duration: 0.7, ease: 'power3.out' }, '-=0.15')
      return () => {
        tl.kill()
      }
    }
    // Back onto the shelf.
    if (quick) {
      g.position.copy(home)
      g.rotation.set(0, 0, 0)
      c.rotation.y = 0
      return
    }
    const away = g.position.distanceTo(home) > 0.1
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } })
    tl.to(c.rotation, { y: 0, duration: away ? 0.45 : 0.2 })
      .to(g.position, { x: home.x, y: home.y, z: home.z + (away ? 0.4 : 0), duration: away ? 0.75 : 0.01 })
      .to(g.rotation, { x: 0, y: 0, duration: away ? 0.75 : 0.01 }, '<')
      .to(g.position, { z: home.z, duration: 0.3, ease: 'power2.in' })
    return () => {
      tl.kill()
    }
  }, [active, home, present])

  // A small nudge on hover while it is on the shelf.
  useEffect(() => {
    const g = group.current
    if (!g || active) return
    gsap.to(g.position, { z: home.z + (hovered ? 0.07 : 0), duration: 0.25, ease: 'power2.out' })
  }, [hovered, active, home])

  return (
    <group
      ref={group}
      name={`project_book_${project.slug}`}
      position={home}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        setHover({ id: `book:${project.slug}`, label: project.title, hint: project.kicker })
        setCursor(true)
      }}
      onPointerOut={() => {
        clearHover(`book:${project.slug}`)
        setCursor(false)
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6) return
        e.stopPropagation()
        setCursor(false)
        openBook(project.slug)
      }}
    >
      {/* page block (its +x face is the first page, seen once the cover opens) */}
      <mesh geometry={roundedBoxGeo(BOOK.t - 0.02, BOOK.h - 0.016, BOOK.d - 0.016, 0.003)} position={[0, 0, -0.006]} material={pageMats} castShadow />
      {/* back board */}
      <mesh geometry={roundedBoxGeo(0.009, BOOK.h, BOOK.d, 0.003)} position={[-BOOK.t / 2 + 0.0045, 0, 0]} castShadow>
        <meshStandardMaterial color={colour} roughness={0.7} />
      </mesh>
      {/* spine, facing out of the shelf */}
      <mesh position={[0, 0, BOOK.d / 2 - 0.006]} material={spineMats} castShadow>
        <boxGeometry args={[BOOK.t, BOOK.h, 0.012]} />
      </mesh>
      {/* front board, hinged at the spine */}
      <group ref={cover} position={[BOOK.t / 2 - 0.0045, 0, BOOK.d / 2]}>
        <mesh position={[0, 0, -BOOK.d / 2]} material={coverMats} castShadow>
          <boxGeometry args={[0.009, BOOK.h, BOOK.d]} />
        </mesh>
      </group>
    </group>
  )
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, font: string, align: CanvasTextAlign = 'center', maxLines = 4) {
  ctx.font = font
  ctx.textAlign = align
  const words = text.split(' ')
  let line = ''
  let lines = 0
  for (const word of words) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width > maxW && line) {
      if (lines === maxLines - 1) {
        ctx.fillText(`${line}…`, x, y)
        return
      }
      ctx.fillText(line, x, y)
      line = word
      y += lh
      lines++
    } else line = test
  }
  ctx.fillText(line, x, y)
}
