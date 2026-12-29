import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FACE } from './deskSpot'
import { useLibrary } from '../store'
import { desk, type Quad } from './deskMarks'
import { BOOK_TURN, bookScale, bookSpot, PAGE, paperAt, TILT, TOP, WRITTEN } from './openBook'

// Follows the open book on the front desk, and where Hridya's head is, for the words that are set on and beside them.

const BESIDE = new THREE.Vector3(FACE.x + 0.21, 1.525, FACE.z)
const ABOVE = new THREE.Vector3(FACE.x, 1.6, FACE.z)
const v = new THREE.Vector3()
const book = new THREE.Matrix4()
const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(TILT, BOOK_TURN, 0, 'YXZ'))
let placed = 0

function place(scale: number) {
  if (placed === scale) return
  placed = scale
  const [x, y, z] = bookSpot(scale)
  book.compose(new THREE.Vector3(4.5 + x, TOP + y, 2.7 + z), turn, new THREE.Vector3(scale, scale, scale))
}
/** A place on a page (side -1 or 1), in the room. */
const on = (side: number, u: number, across: number, out: THREE.Vector3) => out.set(side * u * PAGE.w, paperAt(u), (across - 0.5) * PAGE.d).applyMatrix4(book)

/** The middle of one of the six lines, three to a page. */
export function lineAt(i: number, out = new THREE.Vector3()) {
  if (!placed) place(1.34)
  return on(i < 3 ? -1 : 1, 0.55, WRITTEN.v0 + ((WRITTEN.v1 - WRITTEN.v0) * ((i % 3) + 0.4)) / 3, out)
}

export function DeskBook() {
  useFrame(({ camera, size, clock }) => {
    if (useLibrary.getState().greeting !== 'talking') return
    place(bookScale(size.width / size.height))
    const seen = (p: THREE.Vector3): [number, number] => {
      p.project(camera)
      return [(p.x * 0.5 + 0.5) * size.width, (0.5 - p.y * 0.5) * size.height]
    }
    const page = (side: 1 | -1) => {
      const [left, right] = side < 0 ? [WRITTEN.u1, WRITTEN.u0] : [WRITTEN.u0, WRITTEN.u1]
      return ([[left, WRITTEN.v0], [right, WRITTEN.v0], [right, WRITTEN.v1], [left, WRITTEN.v1]] as const).flatMap(([u, w]) => seen(on(side, u, w, v))) as Quad
    }
    desk.left = page(-1)
    desk.right = page(1)
    desk.beside = seen(v.copy(BESIDE))
    desk.above = seen(v.copy(ABOVE))
    desk.seen = clock.elapsedTime
  })
  return null
}
