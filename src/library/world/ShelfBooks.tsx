import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { projects } from '../../data/projects'
import { useLibrary } from '../store'
import { CaseBook, shelve, type Shelved } from './CaseBook'
import { LAYOUT } from './worldLayout'

// The five case studies, standing in the slot the world build leaves free on the project bookcase. Bound in pale cloth
// among all that dark leather, under a small picture light, they are the brightest thing on the wall.

const SLOT = LAYOUT.projectSlot
const FRONT = SLOT.pos[2] + SLOT.size[2] / 2
const GAP = 0.011
// A shelf of books is never quite even.
const BINDINGS = [
  { t: 0.108, h: 0.302, d: 0.236, colour: '#d99a4e' },
  { t: 0.098, h: 0.312, d: 0.24, colour: '#cfc3ab' },
  { t: 0.118, h: 0.296, d: 0.234, colour: '#cd7f58' },
  { t: 0.1, h: 0.308, d: 0.238, colour: '#a9b48a' },
  { t: 0.112, h: 0.3, d: 0.236, colour: '#e0bd6a' },
]
const WIDTH = BINDINGS.reduce((n, b) => n + b.t + GAP, -GAP)
const SHELVED: Shelved[] = BINDINGS.map((b, i) => {
  const x = SLOT.pos[0] - WIDTH / 2 + BINDINGS.slice(0, i).reduce((n, c) => n + c.t + GAP, 0) + b.t / 2
  return { ...b, at: new THREE.Vector3(x, SLOT.pos[1] + b.h / 2 + 0.004, FRONT + 0.005) }
})
shelve(projects.map((p) => p.slug))
const LIGHT_AT = new THREE.Object3D()
LIGHT_AT.position.set(SLOT.pos[0], 1.4, FRONT)

export function ShelfBooks() {
  // While a book is held up the picture light goes down behind it, and a reading lamp comes on over the visitor's shoulder.
  const lamp = useRef<THREE.PointLight>(null)
  const picture = useRef<THREE.SpotLight>(null)
  useFrame(({ camera }, dt) => {
    const held = useLibrary.getState().book
    if (lamp.current) {
      lamp.current.intensity = THREE.MathUtils.damp(lamp.current.intensity, held ? 0.95 : 0, 4, dt)
      lamp.current.position.copy(camera.position).y += 0.28
    }
    if (picture.current) picture.current.intensity = THREE.MathUtils.damp(picture.current.intensity, held ? 2.2 : 9, 4, dt)
  })
  return (
    <group name="shelf_books">
      {projects.map((p, i) => (
        <CaseBook key={p.slug} project={p} index={i} shelved={SHELVED[i % SHELVED.length]} />
      ))}
      <spotLight ref={picture} position={[SLOT.pos[0], 2.5, FRONT + 1.35]} target={LIGHT_AT} color="#ffdca8" intensity={9} distance={3.4} angle={0.42} penumbra={1} decay={1.5} />
      <primitive object={LIGHT_AT} />
      <pointLight ref={lamp} color="#ffe2b6" intensity={0} distance={2.8} decay={1.3} />
    </group>
  )
}
