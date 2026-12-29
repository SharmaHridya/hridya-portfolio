import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { preloadModel, useModel } from './model'
import { colourBooks } from './clothColours'
import { atDusk, BOOK_LIGHT } from './dusk'
import { bound, markSpines } from './spines'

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

/** One texture covers both the chandelier's brass and its cloth shades: the cloth is the part without colour. */
function glowingShades(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
      float most = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
      float cloth = 1.0 - smoothstep(0.16, 0.36, (most - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(most, 0.001));
      totalEmissiveRadiance += cloth * vec3(1.0, 0.50, 0.20) * 0.85;
      diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.72, 0.5), cloth);`,
    )
  }
  material.customProgramCacheKey = () => 'glowing-shades'
}

/** Turns a set of things round where it stands. */
function turnRound(things: THREE.Object3D[]) {
  const box = new THREE.Box3()
  for (const o of things) {
    o.updateWorldMatrix(true, false)
    box.expandByObject(o)
  }
  const c = box.getCenter(new THREE.Vector3())
  const round = new THREE.Matrix4().makeTranslation(c.x, 0, c.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z))
  for (const o of things) o.parent!.matrixWorld.clone().invert().multiply(round).multiply(o.matrixWorld).decompose(o.position, o.quaternion, o.scale)
}

export function World({ onReady }: { onReady?: (scene: THREE.Object3D) => void }) {
  const gltf = useModel(WORLD_URL)
  const manifest = useManifest()
  const groups = Object.keys(manifest.lightmaps)
  const maps = useLoader(THREE.TextureLoader, groups.map((g) => BASE + manifest.lightmaps[g].file))

  const scene = useMemo(() => {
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
    const books = bound(new THREE.MeshBasicMaterial({ vertexColors: true, color: BOOK_LIGHT.clone().multiplyScalar(manifest.books.scale) }))
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const src = mesh.material as THREE.MeshStandardMaterial
      if (src.name === 'books_baked') {
        const group = byGroup[o.userData.lm as string]
        if (mesh.geometry.attributes.color || !group) {
          if (mesh.geometry.attributes.color) markSpines(mesh)
          mesh.material = books
          return
        }
        // Loose stacks have a lightmap instead of baked colours: light them like the rest of the furniture.
        colourBooks(mesh.geometry, o.name.includes('notes'))
        const lm = group.clone()
        lm.channel = mesh.geometry.attributes.uv1 ? 1 : 0
        lm.needsUpdate = true
        const stack = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, lightMap: lm, lightMapIntensity: manifest.lightmaps[o.userData.lm as string].scale * Math.PI, envMapIntensity: 0.22 })
        atDusk(stack, 'inside')
        mesh.material = stack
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
        // The lanterns were exported all but transparent; their glass is lit from inside by the flame.
        if (src.name === 'Lantern_01_brass') {
          src.opacity = 1
          src.transparent = false
          src.alphaTest = 0
          src.depthWrite = true
          src.color.set('#6b5138')
        }
        if (src.name === 'Lantern_01_glass') {
          src.alphaTest = 0
          src.transparent = true
          src.opacity = 0.45
          src.depthWrite = false
          src.emissive.set('#ff8a34').multiplyScalar(0.5)
        }
        // The chandeliers are lit: warm light through their shades.
        if (src.name === 'basecolor_classic_chandelier_1') glowingShades(src)
        // As for the baked materials below: the exported occlusion is near black and would swallow all of their light.
        src.aoMap = null
        if (src.name === 'lawn' || src.name === 'boxwood') {
          src.color.setRGB(1.25, 1.5, 1.05)
          src.envMapIntensity = 0.3
          atDusk(src, 'garden')
        }
        src.needsUpdate = true
        return
      }
      // The name over the door, gilded and catching the lamplight.
      if (mesh.name.startsWith('sign0')) {
        mesh.material = new THREE.MeshStandardMaterial({ color: '#e9b765', metalness: 0.35, roughness: 0.35, emissive: '#c9782c', emissiveIntensity: 0.55 })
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
        const pane = src.name === 'ext_glass'
        if (pane) m.opacity = 0.94
        atDusk(m, g.startsWith('ext_') ? 'outside' : 'inside', pane)
        if (src.name === 'inner_glow') m.emissive.set('#ff8a3a')
        if (src.name === 'lampshade') m.emissiveIntensity = 0.95
        cache.set(key, m)
      }
      mesh.material = m
    })
    // The chess chairs were exported with their backs to the table, and the board at an angle: turn them to face the game.
    gltf.scene.getObjectByName('chess_chair_a')?.rotation.set(0, Math.PI, 0)
    gltf.scene.getObjectByName('chess_chair_b')?.rotation.set(0, 0, 0)
    gltf.scene.getObjectByName('chess')?.rotation.set(0, 0, 0)
    // The reference set on the front desk showed the visitor its pages: turn it so its spines do.
    gltf.scene.updateMatrixWorld(true)
    const reference: THREE.Mesh[] = []
    const at = new THREE.Vector3()
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh || !(mesh.material as THREE.Material).name.startsWith('book_encyclopedia')) return
      new THREE.Box3().setFromObject(mesh).getCenter(at)
      if (at.x > 5 && at.x < 5.8 && at.z > 2.5 && at.z < 2.9) reference.push(mesh)
    })
    if (reference.length && !gltf.scene.userData.turned) turnRound(reference)
    gltf.scene.userData.turned = true
    // The writing desk was built with its back to its chair. What stood on it, and the frames on the wall above, have
    // given way to better: see WritingSet.tsx and WallPictures.tsx.
    gltf.scene.getObjectByName('writing_desk')?.rotation.set(0, Math.PI, 0)
    for (const name of REPLACED) {
      const o = gltf.scene.getObjectByName(name)
      if (o) o.visible = false
    }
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
    onReady?.(gltf.scene)
    return gltf.scene
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, manifest, maps])

  return <primitive object={scene} />
}

const REPLACED = ['wdesk_gallery', 'wdesk_cubby0', 'wdesk_cubby1', 'wdesk_cubby2', 'wdesk_cubby3', 'wdesk_journal', 'inkwell', 'pen', 'ach_frame_0', 'ach_frame_1', 'ach_frame_2', 'ach_frame_3']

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

preloadModel(WORLD_URL)
