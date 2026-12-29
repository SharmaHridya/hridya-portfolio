import * as THREE from 'three'

// The room as it is seen from the front desk, captured once. The reading room's light is baked into its walls, so
// anything that is added at the desk (Hridya, the things around her) is lit by this picture of it instead.

const taken = new WeakMap<THREE.Object3D, THREE.Texture>()

/** `hide` is left out of the picture. */
export function roomProbe(gl: THREE.WebGLRenderer, world: THREE.Object3D, hide: (THREE.Object3D | null)[] = []) {
  const kept = taken.get(world)
  if (kept) return kept
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
  const cam = new THREE.CubeCamera(0.05, 60, rt)
  cam.position.set(4.5, 1.35, 2.9)
  const shown = hide.map((o) => o?.visible)
  hide.forEach((o) => o && (o.visible = false))
  cam.update(gl, world as THREE.Scene)
  hide.forEach((o, i) => o && (o.visible = !!shown[i]))
  taken.set(world, rt.texture)
  return rt.texture
}
