import * as THREE from 'three'
import { useLibrary } from '../store'

// Handing a big model to the graphics card in one go freezes the page: pictures have to be copied over and drawing programs
// built. Here the same work is done a few milliseconds at a time, out of sight, so a thing is only shown once it is ready.

const SLICE = 5 // ms of work per frame
const BACKSTAGE = 7 // a layer no camera on stage looks at

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
let since = 0

/** Lets the page draw a frame whenever this one has had its share of work. Nothing is prepared during the walk in. */
export async function breathe(whole = false) {
  if (!whole && performance.now() - since < SLICE) return
  do await frame()
  while (useLibrary.getState().entry === 'entering')
  since = performance.now()
}

let line: Promise<unknown> = Promise.resolve()

/** Runs jobs one after another. The returned function calls the job off; jobs ask `on()` whether they are still wanted. */
export function inLine(job: (on: () => boolean) => Promise<void>) {
  let wanted = true
  line = line.then(() => (wanted ? job(() => wanted) : undefined)).catch((e) => console.error('[library] preparing failed', e))
  return () => void (wanted = false)
}

/** The same kind of surface the effects draw on, so the programs built for it are the ones used later. */
let bench: THREE.WebGLRenderTarget | null = null
const eye = new THREE.PerspectiveCamera()
eye.layers.set(BACKSTAGE)

const isDrawn = (o: THREE.Object3D): o is THREE.Mesh => (o as THREE.Mesh).isMesh === true
const materialsOf = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material : [m.material])

/** Copies `root`'s pictures, builds its programs and draws each piece once where nobody sees it. */
export async function prepare(gl: THREE.WebGLRenderer, scene: THREE.Scene, root: THREE.Object3D, on: () => boolean, extra: THREE.Texture[] = []) {
  bench ??= new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 })
  const pieces: THREE.Mesh[] = []
  const pictures = new Set<THREE.Texture>(extra)
  const kinds = new Map<string, THREE.Mesh>()
  root.updateWorldMatrix(true, true)
  root.traverse((o) => {
    if (!isDrawn(o)) return
    pieces.push(o)
    for (const m of materialsOf(o)) {
      for (const v of Object.values(m)) if ((v as THREE.Texture | null)?.isTexture && !(v as THREE.CubeTexture).isRenderTargetTexture) pictures.add(v as THREE.Texture)
      const g = o.geometry
      const kind = [m.uuid, (o as THREE.SkinnedMesh).isSkinnedMesh, (o as THREE.InstancedMesh).isInstancedMesh, g.attributes.color?.itemSize, !!g.attributes.tangent].join()
      if (!kinds.has(kind)) kinds.set(kind, o)
    }
  })

  /** Runs `f` with the bench as the surface, and everything put back afterwards. */
  const atBench = (f: () => void) => {
    const before = gl.getRenderTarget()
    gl.setRenderTarget(bench)
    try {
      f()
    } finally {
      gl.setRenderTarget(before)
    }
  }

  const built: Promise<unknown>[] = []
  for (const o of kinds.values()) {
    await breathe()
    if (!on()) return
    atBench(() => built.push(gl.compileAsync(o, eye, scene)))
  }
  for (const t of pictures) {
    const { width = 0 } = (t.image ?? {}) as { width?: number }
    if (!width) continue
    await breathe(width >= 2048) // the largest get a frame of their own
    if (!on()) return
    gl.initTexture(t)
  }
  await Promise.all(built)

  for (let i = 0; i < pieces.length; ) {
    await breathe(true)
    if (!on()) return
    do {
      const some = pieces.slice(i, (i += 16))
      show(some, () => atBench(() => gl.render(scene, eye)))
    } while (i < pieces.length && performance.now() - since < SLICE)
  }
}

/** Makes only `some` pieces visible while `draw` runs. */
function show(some: THREE.Mesh[], draw: () => void) {
  const hidden = new Set<THREE.Object3D>()
  const culled = some.map((o) => o.frustumCulled)
  for (const o of some) {
    o.layers.enable(BACKSTAGE)
    o.frustumCulled = false
    for (let p: THREE.Object3D | null = o; p; p = p.parent)
      if (!p.visible) {
        hidden.add(p)
        p.visible = true
      }
  }
  try {
    draw()
  } finally {
    some.forEach((o, i) => {
      o.layers.disable(BACKSTAGE)
      o.frustumCulled = culled[i]
    })
    hidden.forEach((o) => (o.visible = false))
  }
}

/** Pictures unpacked away from the page itself; a plain image would be unpacked in the middle of a frame. For unflipped maps only. */
export class BitmapLoader extends THREE.Loader<THREE.Texture> {
  load(url: string, onLoad: (t: THREE.Texture) => void, _p?: unknown, onError?: (e: unknown) => void) {
    this.manager.itemStart(url)
    const done = (t: THREE.Texture) => {
      t.flipY = false
      t.needsUpdate = true
      onLoad(t)
      this.manager.itemEnd(url)
    }
    fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${url}: ${r.status}`))))
      .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
      .then((img) => done(new THREE.Texture(img)))
      .catch(() =>
        new THREE.TextureLoader().load(url, done, undefined, (e) => {
          onError?.(e)
          this.manager.itemError(url)
          this.manager.itemEnd(url)
        }),
      )
  }
}
