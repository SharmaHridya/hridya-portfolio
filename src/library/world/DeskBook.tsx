import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FACE } from '../characters/DeskHridya'
import { useLibrary } from '../store'
import { desk, type Quad } from './deskMarks'

// Follows the open book on the front desk, and where Hridya's head is, for the words that are set on and beside them.

// As the world build made it: two pages, each tipped up a little from the fold.
const BOOK = new THREE.Matrix4().compose(new THREE.Vector3(4.5, 1.05, 2.7), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.05, 0)), new THREE.Vector3(1, 1, 1))
const HALF = { x: 0.09, y: 0.0125, z: 0.135 }
const page = (side: 1 | -1) => {
  const m = new THREE.Matrix4().makeRotationZ(side * 0.06).setPosition(side * 0.095, 0.02, 0).premultiply(BOOK)
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([x, z]) => new THREE.Vector3(x * HALF.x, HALF.y, z * HALF.z).applyMatrix4(m))
}
const LEFT = page(-1)
const RIGHT = page(1)
const BESIDE = new THREE.Vector3(FACE.x + 0.21, 1.525, FACE.z)
const ABOVE = new THREE.Vector3(FACE.x, 1.6, FACE.z)
const v = new THREE.Vector3()

export function DeskBook() {
  useFrame(({ camera, size, clock }) => {
    if (useLibrary.getState().greeting !== 'talking') return
    const at = (p: THREE.Vector3): [number, number] => {
      v.copy(p).project(camera)
      return [(v.x * 0.5 + 0.5) * size.width, (0.5 - v.y * 0.5) * size.height]
    }
    desk.left = LEFT.flatMap(at) as Quad
    desk.right = RIGHT.flatMap(at) as Quad
    desk.beside = at(BESIDE)
    desk.above = at(ABOVE)
    desk.seen = clock.elapsedTime
  })
  return null
}
