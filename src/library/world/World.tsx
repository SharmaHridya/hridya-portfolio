import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { NEAR_CEILING, NEAR_DOOR } from './Evening'
import { preloadModel, useModel } from './model'
import { portraitLight } from './portrait'
import { BitmapLoader, inLine, prepare } from './prepare'
import { asInside, roomLight } from './roomLight'

// The Blender-built library (exterior + reading room) with its baked lighting. Static meshes carry a second UV set and a
// `lm` group in their glTF extras; each group has one lightmap, encoded sRGB as value / scale (see art pipeline gltf.py).

export const WORLD_URL = '/models/library/world.glb'
const BASE = '/models/library/'

export type Manifest = {
  books: { scale: number }
  lightmaps: Record<string, { file: string; scale: number }>
}

function useManifest(): Manifest {
  return useLoader(THREE.FileLoader, BASE + 'manifest.json', (l) => l.setResponseType('json')) as unknown as Manifest
}

/** Pieces of the reading room's front wall that stand where the evening windows' own little rooms are. */
const DOOR_STRIP = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 2.6), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 2.6)]

/** The doors swing back into a square recess (see eve_build.py), so the outer half of the reading room's wall steps aside for it. */
function recessed(src: THREE.Material) {
  const m = src.clone()
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
      .replace('void main() {', 'void main() {\nif ( vRoom.z > 5.19 && abs( vRoom.x ) < 1.05 && vRoom.y < 3.28 ) discard;')
  }
  m.customProgramCacheKey = () => 'recessed'
  return m
}

/** How strongly the props without baked light take on the room's own. */
const PROPS_LIT = 1.8

function outsideOnly(root: THREE.Object3D) {
  const box = new THREE.Box3()
  const c = new THREE.Vector3()
  const gone: THREE.Object3D[] = [] // the earlier daytime exterior
  const wall: THREE.Object3D[] = []
  const ceiling: THREE.Object3D[] = []
  root.updateMatrixWorld(true)
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const lm = (mesh.userData.lm ?? mesh.parent?.userData.lm ?? '') as string
    box.setFromObject(mesh).getCenter(c)
    let door = false
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent) if (p.name === 'door_l' || p.name === 'door_r') door = true
    if (lm.startsWith('ext') || door || c.z > 5.6) gone.push(mesh)
    else if (/^(ceiling|beam|cor_)/.test(mesh.name) || /^(ceiling|beam|cor_)/.test(mesh.parent?.name ?? '')) ceiling.push(mesh)
    else if (/^wall_front/.test(mesh.name) || /^wall_front/.test(mesh.parent?.name ?? '')) {
      mesh.material = recessed(mesh.material as THREE.Material)
      wall.push(mesh)
    } else if (box.max.z > 3.05 && (box.min.x > 2 || box.max.x < -2 || (c.z > 4.6 && box.max.x - box.min.x > 5))) wall.push(mesh)
  })
  gone.forEach((o) => o.removeFromParent())
  // From outside, only the strip of ceiling seen through the doorway may show; the rest would cut across the windows.
  const strip = new Map<THREE.Material, THREE.Material>()
  ceiling.forEach((o) => {
    const mesh = o as THREE.Mesh
    const src = mesh.material as THREE.Material
    if (!strip.has(src)) {
      const m = src.clone()
      m.clippingPlanes = DOOR_STRIP
      strip.set(src, m)
    }
    mesh.material = strip.get(src)!
  })
  return { wall, ceiling }
}

export function World({ onReady }: { onReady: () => void }) {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const seen = useRef(-1)
  const manifest = useManifest()
  const groups = Object.keys(manifest.lightmaps)
  const maps = useLoader(BitmapLoader, groups.map((g) => BASE + manifest.lightmaps[g].file))

  const stacks = useLoader(THREE.FileLoader, BASE + 'stacks.bin', (l) => l.setResponseType('arraybuffer')) as unknown as ArrayBuffer
  const gltf = useModel(WORLD_URL) // last, though it was asked for first: the small files need not wait for it

  const { scene, props } = useMemo(() => {
    const byGroup: Record<string, THREE.Texture> = {}
    groups.forEach((g, i) => {
      const t = maps[i]
      t.flipY = false
      t.channel = 1
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      t.needsUpdate = true
      byGroup[g] = t
    })
    const cache = new Map<string, THREE.Material>()
    const props = new Set<THREE.MeshStandardMaterial>() // plants, tea things, chandeliers: nothing baked, so lit by reflections alone
    const at = new THREE.Vector3()
    gltf.scene.updateMatrixWorld(true)
    const books = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setScalar(manifest.books.scale) })
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.MeshStandardMaterial
      if (src.name === 'books_baked') {
        mesh.material = books
        return
      }
      if (src.alphaMap || src.transparent || (src.map && src.name.match(/leaves|leaf|fern|calathea|anthurium|plant/i))) {
        src.alphaTest = 0.5
        src.transparent = src.opacity < 1
      }
      // Lightmap UVs are the second set, or the only set when the material samples no other texture (the exporter
      // drops unused UV maps and renumbers).
      const geo = mesh.geometry.attributes
      const channel = geo.uv1 ? 1 : 0
      const g = o.userData.lm as string | undefined
      if (!g || !byGroup[g] || (!geo.uv1 && (!geo.uv || src.map || src.normalMap))) {
        src.envMapIntensity = 0.9
        if (src.isMeshStandardMaterial && mesh.getWorldPosition(at).z < 5.6) props.add(src)
        return
      }
      const key = src.uuid + g + channel
      let m = cache.get(key) as THREE.MeshStandardMaterial | undefined
      if (!m) {
        m = src.clone()
        m.aoMap = null
        let lm = byGroup[g]
        if (lm.channel !== channel) {
          lm = lm.clone()
          lm.channel = channel
          lm.needsUpdate = true
        }
        m.lightMap = lm
        m.lightMapIntensity = manifest.lightmaps[g].scale * Math.PI
        m.envMapIntensity = 0.22
        cache.set(key, m)
      }
      mesh.material = m
    })
    // Three small piles lost their baked colours when the room was compressed; these are the originals, as square roots.
    let read = 0
    const bytes = new Uint8Array(stacks)
    for (const name of ['rec_stack', 'stack_a', 'stack_b']) {
      const geo = (gltf.scene.getObjectByName(name) as THREE.Mesh | undefined)?.geometry
      if (!geo) continue
      const n = geo.attributes.position.count * 3
      geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(bytes.subarray(read, read + n), (v) => (v / 255) ** 2), 3))
      read += n
    }
    // The chess chairs were exported with their backs to the table, and the board at an angle: turn them to face the game.
    gltf.scene.getObjectByName('chess_chair_a')?.rotation.set(0, Math.PI, 0)
    gltf.scene.getObjectByName('chess_chair_b')?.rotation.set(0, 0, 0)
    gltf.scene.getObjectByName('chess')?.rotation.set(0, 0, 0)
    // Everything on and around Hridya's desk catches the light that is on her.
    const lit = new Set<THREE.Material>()
    const box = new THREE.Box3()
    gltf.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!m?.isMeshStandardMaterial || lit.has(m)) return
      box.setFromObject(o).getCenter(at)
      if (at.x < 3.2 || at.x > 6.2 || at.z < 1.8 || at.z > 3.9 || at.y < 0.4 || at.y > 1.9) return
      lit.add(m)
      portraitLight(m)
    })
    // A few moves into a quiet king's-pawn game. World x/z of each piece; the regulars move the knights from here.
    gltf.scene.updateMatrixWorld(true)
    for (const [name, x, z] of OPENING) {
      const piece = gltf.scene.getObjectByName(name)
      if (!piece?.parent) continue
      const at = piece.getWorldPosition(new THREE.Vector3())
      piece.position.copy(piece.parent.worldToLocal(at.set(x, at.y, z)))
    }
    gltf.scene.updateMatrixWorld(true)
    if (import.meta.env.DEV) (window as unknown as { __world: THREE.Object3D }).__world = gltf.scene
    return { scene: gltf.scene, props }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, manifest, maps, stacks])

  const { wall, ceiling } = useMemo(() => outsideOnly(scene), [scene])
  useLayoutEffect(
    () =>
      asInside(() => {
        const all = [...wall, ...ceiling]
        const seen = all.map((o) => o.visible)
        const strip = DOOR_STRIP.map((p) => p.constant)
        all.forEach((o) => (o.visible = true))
        DOOR_STRIP.forEach((p) => (p.constant = 1000))
        return () => {
          all.forEach((o, i) => (o.visible = seen[i]))
          DOOR_STRIP.forEach((p, i) => (p.constant = strip[i]))
        }
      }),
    [wall, ceiling],
  )
  const whole = useThree((s) => s.scene)
  useEffect(() => {
    gl.localClippingEnabled = true // before the programs are built: the ceiling's take the clipping into account
    let light: THREE.WebGLCubeRenderTarget | null = null
    const off = inLine(async (on) => {
      await prepare(gl, whole, scene, on)
      if (!on()) return
      light = await roomLight(gl, whole, [-0.6, 1.7, 0.6], 128, null, on)
      if (!light) return
      for (const m of props) {
        m.envMap = light.texture
        m.envMapIntensity = PROPS_LIT
        m.needsUpdate = true
      }
      const lit = new THREE.Group() // only a list: the pieces stay where they are
      scene.traverse((o) => props.has((o as THREE.Mesh).material as THREE.MeshStandardMaterial) && lit.children.push(o))
      await prepare(gl, whole, lit, on)
      if (on()) onReady()
    })
    return () => {
      off()
      light?.dispose()
    }
  }, [gl, whole, scene, props, onReady])
  // From the path they would show in the windows; they are back in place before the doorway comes near.
  useFrame(() => {
    // From the steps the upstairs windows are out of view, and the doorway shows the ceiling's full width.
    DOOR_STRIP.forEach((p) => (p.constant = camera.position.z < 9.5 ? 1000 : 2.6))
    const near = (camera.position.z < NEAR_DOOR ? 2 : 0) + (camera.position.z < NEAR_CEILING ? 1 : 0)
    if (near === seen.current) return
    seen.current = near
    wall.forEach((o) => (o.visible = near >= 2))
    ceiling.forEach((o) => (o.visible = near >= 1))
  }, -1)

  return <primitive object={scene} />
}

const OPENING: [string, number, number][] = [
  ['piece_king_white001', -5.329, 1.998], // the export had kings and queens on each other's squares
  ['piece_queen_white001', -5.271, 1.998],
  ['piece_king_black001', -5.329, 2.402],
  ['piece_queen_black001', -5.271, 2.402],
  ['piece_pawn_white_05001', -5.329, 2.171], // e4
  ['piece_pawn_black_04001', -5.329, 2.228], // e5
  ['piece_pawn_white_04001', -5.271, 2.113], // d3
  ['piece_pawn_black_05001', -5.271, 2.286], // d6
]

export const preloadWorld = () => preloadModel(WORLD_URL)
