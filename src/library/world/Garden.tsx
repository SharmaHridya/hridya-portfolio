import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../store'
import { hazeUniforms } from './haze'
import { LIGHT } from './light'
import { preloadModel, useModel } from './model'
import { cobbles, Reflection } from './Path'

// The evening garden (living-library-art/scripts/eve_garden.py). Every vertex already carries its light: dusk sky plus the
// lanterns' glow. Here it only gets the shared leaf sheet, a breeze, the lanterns' flicker and the haze between the trees.

const BASE = '/models/library/evening/'
const GLB = BASE + 'garden.glb'
const SHEETS = ['leaves.webp', 'bark.webp', 'rock.webp'].map((f) => BASE + f)
const SCALE = 1.6 // light is stored as value / SCALE

const TIME = { value: 0 }

function plant(map: THREE.Texture | null, leafy: boolean) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: leafy ? THREE.DoubleSide : THREE.FrontSide })
  if (leafy) {
    m.alphaTest = 0.42
    m.alphaToCoverage = true
  }
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = TIME
    s.uniforms.uFlicker = LIGHT.flicker
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 uv1;\nuniform float uTime;\nvarying vec3 vWorld;\nvarying float vLamp;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLamp = uv1.y;
        vec3 at = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
        float gust = 0.6 + 0.4 * sin( uTime * 0.31 + at.x * 0.13 );
        vec3 sway = vec3( sin( uTime * 1.1 + at.x * 1.7 + at.z * 0.9 ) + 0.4 * sin( uTime * 2.7 + at.z * 4.1 ), 0.35 * sin( uTime * 1.6 + at.x * 2.9 ), 0.6 * sin( uTime * 0.9 + at.z * 1.9 ) );
        at += sway * uv1.x * gust;
        vWorld = at;`,
      )
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4( at, 1.0 );\ngl_Position = projectionMatrix * mvPosition;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uFlicker;\nvarying vec3 vWorld;\nvarying float vLamp;\n${hazeUniforms(s)}`)
      .replace('#include <opaque_fragment>', `outgoingLight = haze( outgoingLight * ${SCALE.toFixed(2)} * mix( 1.0, uFlicker, vLamp ), vWorld );\n#include <opaque_fragment>`)
    if (leafy) // sharpen the leaf edges as the sheet shrinks with distance
      s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a = clamp( ( diffuseColor.a - alphaTest ) / max( fwidth( diffuseColor.a ), 0.0001 ) + 0.5, 0.0, 1.0 );\nif ( diffuseColor.a < 0.02 ) discard;')
  }
  m.customProgramCacheKey = () => `garden${leafy}${!!map}`
  return m
}

export function Garden() {
  const gltf = useModel(GLB)
  const [leaves, bark, rock] = useLoader(THREE.TextureLoader, SHEETS)
  const scene = useMemo(() => {
    for (const t of [leaves, bark]) {
      t.flipY = false
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 4
      t.needsUpdate = true
    }
    rock.flipY = false
    rock.wrapS = rock.wrapT = THREE.RepeatWrapping
    rock.anisotropy = 8
    rock.needsUpdate = true
    leaves.wrapS = leaves.wrapT = THREE.ClampToEdgeWrapping
    bark.wrapS = bark.wrapT = THREE.RepeatWrapping
    const mats: Record<string, THREE.Material> = { leaves: plant(leaves, true), wood: plant(bark, false), solid: plant(null, false), cobbles: cobbles(rock) }
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const name = (mesh.material as THREE.Material).name
      if (mats[name]) mesh.material = mats[name]
      mesh.raycast = () => {}
      mesh.frustumCulled = false
      mesh.renderOrder = -5 // before the building: the hedges and flowers are quick to draw and cover much of its costlier stone
    })
    gltf.scene.userData.noMirror = true
    return gltf.scene
  }, [gltf, leaves, bark, rock])
  const still = useRef(prefersReducedMotion())
  useFrame(({ clock, camera }) => {
    scene.visible = camera.position.z > 5
    if (!still.current) TIME.value = clock.elapsedTime
  })
  return (
    <>
      <primitive object={scene} />
      <Reflection />
    </>
  )
}

preloadModel(GLB)
useLoader.preload(THREE.TextureLoader, SHEETS)
