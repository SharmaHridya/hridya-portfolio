import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { AnimationMap, AnimationSlot, CharacterState } from './config'

// Loads a character GLB if one exists at its URL. Missing files are expected during development, so a file is
// only accepted when it really is a binary glTF (the dev server and Vercel both answer unknown paths with the
// HTML app shell, which would otherwise look like a successful download).

const loader = new GLTFLoader()
const draco = new DRACOLoader()
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/')
loader.setDRACOLoader(draco)
loader.setMeshoptDecoder(MeshoptDecoder)

const cache = new Map<string, Promise<GLTF | null>>()

function probe(url: string): Promise<GLTF | null> {
  let p = cache.get(url)
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(url)
        if (!res.ok) return null
        const buf = await res.arrayBuffer()
        const magic = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(4, buf.byteLength)))
        if (magic !== 'glTF') return null
        const base = url.slice(0, url.lastIndexOf('/') + 1)
        return await loader.parseAsync(buf, base)
      } catch (err) {
        console.warn(`[library] ${url} could not be loaded; using the placeholder.`, err)
        return null
      }
    })()
    cache.set(url, p)
  }
  return p
}

export type LoadedCharacter = {
  scene: THREE.Object3D
  clips: THREE.AnimationClip[]
  scale: number
  /** Optional per-frame hook (blinking, expressions) for procedurally rigged characters. */
  update?: (dt: number, state: CharacterState) => void
}

export type ProceduralRig = (gltf: GLTF) => LoadedCharacter

const isRigged = (gltf: GLTF) => {
  let skinned = false
  gltf.scene.traverse((o) => (skinned ||= (o as THREE.SkinnedMesh).isSkinnedMesh === true))
  return skinned && gltf.animations.length > 0
}

/**
 * Returns the cloned, scaled model, `null` while loading, or `false` when the placeholder should be used.
 * With `base` + `rig`, an unrigged base mesh is turned into a character in code whenever the main file is
 * missing or arrives without a skeleton and clips.
 */
export function useCharacterModel(url: string, height: number, fixedScale?: number, base?: string, rig?: ProceduralRig) {
  const [model, setModel] = useState<LoadedCharacter | null | false>(null)
  useEffect(() => {
    let alive = true
    ;(async () => {
      const main = await probe(url)
      if (!alive) return
      if (rig && (!main || !isRigged(main))) {
        const src = main ?? (base ? await probe(base) : null)
        if (!alive) return
        if (src) {
          try {
            return setModel(rig(src))
          } catch (err) {
            console.warn('[library] procedural rig failed; using the placeholder.', err)
          }
        }
        return setModel(false)
      }
      return main
    })().then((gltf) => {
      if (!alive || !gltf) {
        if (alive && gltf === null) setModel(false)
        return
      }
      const scene = cloneSkinned(gltf.scene)
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = false
          o.receiveShadow = true
          o.frustumCulled = false
        }
      })
      let scale = fixedScale ?? 1
      if (fixedScale === undefined) {
        const box = new THREE.Box3().setFromObject(scene)
        const h = box.max.y - box.min.y
        scale = h > 0.01 ? height / h : 1
      }
      setModel({ scene, clips: gltf.animations, scale })
    })
    return () => {
      alive = false
    }
  }, [url, height, fixedScale, base, rig])
  return model
}

/** Finds the clip for a slot: exact name first, then case-insensitive, then "contains". */
export function resolveClip(clips: THREE.AnimationClip[], names: string[] | undefined) {
  if (!names?.length || !clips.length) return null
  for (const n of names) {
    const c = clips.find((c) => c.name === n)
    if (c) return c
  }
  for (const n of names) {
    const c = clips.find((c) => c.name.toLowerCase() === n.toLowerCase())
    if (c) return c
  }
  for (const n of names) {
    const c = clips.find((c) => c.name.toLowerCase().includes(n.toLowerCase()))
    if (c) return c
  }
  return null
}

/** State → clip, with sensible fallbacks when a rig ships fewer clips than the state machine has states. */
export function clipForState(clips: THREE.AnimationClip[], map: AnimationMap, state: CharacterState) {
  const order: Record<CharacterState, AnimationSlot[]> = {
    idle: ['idle'],
    walk: ['walk'],
    return: ['return', 'walk'],
    sit: ['sit', 'idle'],
    interact: ['interact', 'idle'],
    wave: ['wave', 'interact', 'idle'],
  }
  for (const slot of order[state]) {
    const c = resolveClip(clips, map[slot])
    if (c) return c
  }
  return clips[0] ?? null
}
