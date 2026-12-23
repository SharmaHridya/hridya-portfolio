import { useGLTF } from '@react-three/drei'
import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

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

export function World({ onReady }: { onReady?: (scene: THREE.Object3D) => void }) {
  const gltf = useGLTF(WORLD_URL)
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
    // The chess chairs were exported with their backs to the table, and the board at an angle: turn them to face the game.
    gltf.scene.getObjectByName('chess_chair_a')?.rotation.set(0, Math.PI, 0)
    gltf.scene.getObjectByName('chess_chair_b')?.rotation.set(0, 0, 0)
    gltf.scene.getObjectByName('chess')?.rotation.set(0, 0, 0)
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

useGLTF.preload(WORLD_URL)
