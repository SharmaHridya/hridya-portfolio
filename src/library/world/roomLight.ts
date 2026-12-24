import * as THREE from 'three'
import { breathe } from './prepare'

// Everyone in the reading room is lit by the room itself: one picture taken all around them, used as their reflections.
// The world loads with the visitor out on the path, when the ceiling is away and the lamps may still be off, so the
// room is put as it looks from inside for the instant of the picture.

/** How strongly the dusk is reflected indoors. */
export const ROOM_REFLECTIONS = 0.45

type Undo = () => void
const pieces = new Set<() => Undo>()

/** World pieces that look different from the path register how to be "as seen from inside", returning how to go back. */
export function asInside(arrange: () => Undo) {
  pieces.add(arrange)
  return () => void pieces.delete(arrange)
}

/** One side of the picture per frame, so nothing stutters. Null if it was called off. */
export async function roomLight(gl: THREE.WebGLRenderer, scene: THREE.Scene, at: THREE.Vector3Tuple, size: number, hide: THREE.Object3D | null, on: () => boolean) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam = new THREE.CubeCamera(0.05, 60, rt)
  cam.position.set(...at)
  cam.coordinateSystem = gl.coordinateSystem
  cam.updateCoordinateSystem()
  cam.updateMatrixWorld()
  for (let side = 0; side < 6; side++) {
    await breathe(true)
    if (!on()) {
      rt.dispose()
      return null
    }
    const undo = [...pieces].map((arrange) => arrange())
    const reflections = scene.environmentIntensity
    const shown = hide?.visible
    const before = gl.getRenderTarget()
    scene.environmentIntensity = ROOM_REFLECTIONS
    if (hide) hide.visible = false
    rt.texture.mipmapsAutoUpdate = side === 5
    gl.setRenderTarget(rt, side)
    gl.render(scene, cam.children[side] as THREE.Camera)
    gl.setRenderTarget(before)
    if (hide) hide.visible = shown!
    scene.environmentIntensity = reflections
    undo.forEach((u) => u())
  }
  rt.texture.needsPMREMUpdate = true
  return rt
}
