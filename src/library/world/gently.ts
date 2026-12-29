import * as THREE from 'three'

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

/** Handing a big model to the graphics card in one go freezes the page. This copies its pictures over one per frame and has
 *  its drawing programs built in the background, so it can be shown afterwards without a stutter. */
export async function gently(gl: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Object3D, root: THREE.Object3D, wanted: () => boolean) {
  const pictures = new Set<THREE.Texture>()
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material
    for (const material of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(material)) if (v instanceof THREE.Texture && v.image && !v.isRenderTargetTexture) pictures.add(v)
  })
  for (const t of pictures) {
    await frame()
    if (!wanted()) return
    gl.initTexture(t)
  }
  await frame()
  if (wanted()) await gl.compileAsync(root, camera, scene as THREE.Scene)
}
