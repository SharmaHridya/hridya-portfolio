import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { Cat } from './Cat'
import { Garden } from './Garden'
import { hazeUniforms } from './haze'
import { Life } from './Life'
import { WALK } from '../camera/walk'
import { LIGHT, SPILL } from './light'
import { preloadModel, useModel } from './model'
import { BitmapLoader, inLine, prepare } from './prepare'
import { asInside } from './roomLight'

// The library from the garden path, at dusk (living-library-art/scripts/eve_*.py). Two baked light layers, sky and lamps,
// are mixed here, so the lanterns can flicker and the balance of warm and cool can be set without baking again.

const BASE = '/models/library/evening/'
const GLB = BASE + 'exterior.glb'
type Manifest = { lightmaps: Record<string, { file: string; scale: number }>; roof: number; books: number }

/** Tone-mapping exposure outdoors. */
export const EXPOSURE = 1
/** Beyond this z the windows show their own little rooms; nearer, they are out of view and the real reading room takes over. */
export const NEAR_DOOR = 7.6
/** By this z the upstairs windows have left the frame, so the reading room's ceiling can return. */
export const NEAR_CEILING = 14

const INDIRECT = /* glsl */ `
#if defined( RE_IndirectDiffuse )
  vec3 skyLight = BAKED_SKY * uSky;
  vec3 lampLight = BAKED_LAMP * vec3( 1.12, 0.94, 0.70 ) * uLamp * uFlicker;
  // In the recess behind the doors: softer than the full glow of the lamps, and never as black as under the closed leaves.
  vec3 up = inverseTransformDirection( geometryNormal, viewMatrix );
  float recess = RECESS > 0.5 && vEve.z > 4.9 && abs( vEve.x ) < 1.06 && vEve.y < 3.4 ? 1.0 - smoothstep( 6.0, 6.36, vEve.z ) : 0.0;
  float let_in = 0.16 + 0.42 * uSpill * smoothstep( 0.5, 0.9, up.y );
  lampLight = mix( lampLight, max( min( dot( lampLight, vec3( 0.42, 0.42, 0.16 ) ), 0.9 ), let_in ) * vec3( 1.10, 0.92, 0.70 ), recess * 0.85 );
  irradiance += ( skyLight + lampLight + doorSpill( vEve, up ) * uFlicker ) * PI;
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  // Reflections fade where the baked sky says the surface is tucked away.
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * clamp( dot( skyLight, vec3( 0.333 ) ) * 3.0, 0.0, 1.0 );
#endif
`

type Baked = { haze?: boolean; recess?: boolean; sky?: THREE.Texture; skyScale: number; lamp?: THREE.Texture; lampScale: number; grime?: THREE.Texture }

function bake(src: THREE.MeshStandardMaterial, b: Baked) {
  const m = src.clone()
  if (b.sky) {
    // The exporter numbers UV sets by use, so plain materials carry the light map on their first set; the throw-away
    // occlusion texture says which.
    m.lightMap = b.sky.clone()
    m.lightMap.channel = src.aoMap?.channel ?? 1
  }
  m.aoMap = null
  m.onBeforeCompile = (s) => {
    s.uniforms.uSky = LIGHT.sky
    s.uniforms.uLamp = LIGHT.lamp
    s.uniforms.uFlicker = LIGHT.flicker
    s.uniforms.uSpill = LIGHT.spill
    if (b.lamp) s.uniforms.lampMap = { value: b.lamp }
    if (b.grime) s.uniforms.grimeMap = { value: b.grime }
    const sky = b.sky ? `texture2D( lightMap, vLightMapUv ).rgb * ${b.skyScale.toFixed(4)}` : `vec3( ${b.skyScale.toFixed(4)} )`
    const lamp = b.lamp ? `texture2D( lampMap, vLightMapUv ).rgb * ${b.lampScale.toFixed(4)}` : 'vec3( 0.0 )'
    // World metres: the model's own coordinates are packed into a small range to save space.
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEve;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEve = ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEve;\nuniform float uSky; uniform float uLamp; uniform float uFlicker;\n${SPILL}\n${b.lamp ? 'uniform sampler2D lampMap;' : ''}${b.grime ? 'uniform sampler2D grimeMap;' : ''}`)
      .replace('#include <lights_fragment_maps>', INDIRECT.replace('BAKED_SKY', `( ${sky} )`).replace('BAKED_LAMP', `( ${lamp} )`).replace('RECESS', b.recess ? '1.0' : '0.0'))
    if (b.haze) {
      // The lawn runs back into the same haze as the trees.
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHaze;').replace('#include <project_vertex>', '#include <project_vertex>\nvHaze = ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vHaze;\n${hazeUniforms(s)}`)
        .replace('#include <opaque_fragment>', 'outgoingLight = haze( outgoingLight, vHaze );\n#include <opaque_fragment>')
    }
    if (b.grime)
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D( grimeMap, vec2( ( vEve.x + 9.2 ) / 18.4, ( vEve.y + 0.3 ) / 9.4 ) ).rgb;')
  }
  m.customProgramCacheKey = () => `eve${b.haze ? 'h' : ''}${b.recess ? 'r' : ''}${b.sky ? 1 : 0}${b.lamp ? 1 : 0}${b.grime ? 1 : 0}${b.skyScale.toFixed(4)}${b.lampScale.toFixed(4)}`
  return m
}

const isDoor = (o: THREE.Object3D | null): boolean => !!o && (o.name === 'door_l' || o.name === 'door_r' || isDoor(o.parent))

type Props = { onDoors?: (left: THREE.Object3D, right: THREE.Object3D) => void; onReady: () => void }

export function Evening({ onDoors, onReady }: Props) {
  const gl = useThree((s) => s.gl)
  const world = useThree((s) => s.scene)
  const all = useRef<THREE.Group>(null)
  const man = useLoader(THREE.FileLoader, BASE + 'manifest.json', (l) => l.setResponseType('json')) as unknown as Manifest
  const names = ['facade_sky', 'facade_lamp', 'rooms_all', 'ground_sky', 'ground_lamp']
  const baked = useLoader(BitmapLoader, names.map((n) => BASE + man.lightmaps[n].file))
  const grime = useLoader(THREE.TextureLoader, BASE + 'grime.webp')
  const gltf = useModel(GLB) // last, though it was asked for first: the small files need not wait for it

  const { scene, rooms } = useMemo(() => {
    const t: Record<string, THREE.Texture> = {}
    ;[...names, 'grime'].forEach((n, i) => {
      const x = n === 'grime' ? grime : baked[i]
      x.flipY = n === 'grime'
      x.channel = n === 'grime' ? 0 : n === 'rooms_all' ? 0 : 1
      x.colorSpace = THREE.SRGBColorSpace
      x.anisotropy = 8
      x.needsUpdate = true
      t[n] = x
    })
    const scale = (n: string) => man.lightmaps[n].scale
    const rooms: THREE.Object3D[] = []
    const cache = new Map<string, THREE.Material>()
    const unlit = (map: THREE.Texture | null, s: number) => {
      const m = new THREE.MeshBasicMaterial({ map, vertexColors: !map })
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uRooms = LIGHT.rooms
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uRooms;')
          .replace('#include <opaque_fragment>', `outgoingLight *= uRooms * ${s.toFixed(4)};\n#include <opaque_fragment>`)
      }
      m.customProgramCacheKey = () => 'eveRoom' + s.toFixed(4) + !!map
      return m
    }
    const roomMat = unlit(t.rooms_all, scale('rooms_all'))
    const bookMat = unlit(null, man.books)
    gltf.scene.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      if (!isDoor(mesh)) mesh.raycast = () => {} // only the doors can be clicked
      const src = mesh.material as THREE.MeshStandardMaterial
      let g = '' // extras sit on the mesh, or on its parent when it was split by material
      for (let p: THREE.Object3D | null = mesh; p && !g; p = p.parent) g = (p.userData.g as string) ?? ''
      if (g === 'rooms' || g === 'roombooks') {
        const uv = mesh.geometry.attributes.uv1
        if (g === 'rooms' && uv) mesh.geometry.setAttribute('uv', uv)
        mesh.material = g === 'rooms' ? roomMat : bookMat
        rooms.push(mesh)
        return
      }
      const key = src.uuid + g
      let m = cache.get(key)
      if (!m) {
        if (g === 'roof') m = bake(src, { skyScale: man.roof, lampScale: 0 })
        else if (g === 'facade' || g === 'ground')
          m = bake(src, {
            sky: t[g + '_sky'],
            skyScale: scale(g + '_sky'),
            lamp: t[g + '_lamp'],
            lampScale: scale(g + '_lamp'),
            haze: g === 'ground',
            recess: /^e_(plaster|stone)/.test(src.name),
            grime: src.name === 'e_plaster' ? t.grime : undefined,
          })
        else if (g === 'glass') {
          // Panes: nothing but the sky they reflect.
          m = new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.6, depthWrite: false })
        } else m = src
        m.name = src.name
        if (/^e_(door|walnut)$/.test(src.name)) (m as THREE.MeshStandardMaterial).color.setRGB(0.95, 1.22, 0.92) // browner, less red
        // Baked light has no highlights to give a metal, so gilt and brass keep some body colour of their own.
        if (/gold|brass/.test(src.name)) (m as THREE.MeshStandardMaterial).metalness = 0.35
        cache.set(key, m)
      }
      mesh.material = m
    })
    const l = gltf.scene.getObjectByName('door_l')
    const r = gltf.scene.getObjectByName('door_r')
    if (l && r) onDoors?.(l, r)
    if (import.meta.env.DEV) (window as unknown as { __eve: THREE.Object3D }).__eve = gltf.scene
    return { scene: gltf.scene, rooms }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, man, baked, grime])


  // Nothing is shown until all of it can be drawn without a hitch. The sketch is up meanwhile.
  useLayoutEffect(() => {
    all.current!.visible = false
  }, [])
  useEffect(
    () =>
      inLine(async (on) => {
        await prepare(gl, world, all.current!, on, baked)
        if (!on()) return
        all.current!.visible = true
        onReady()
      }),
    [gl, world, baked, scene, onReady],
  )

  const still = useRef(prefersReducedMotion())
  const veil = useRef<THREE.Mesh>(null)
  const warm = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.ZeroFactor,
        blendDst: THREE.SrcColorFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
      }),
    [],
  )
  useLayoutEffect(
    () =>
      asInside(() => {
        const away = veil.current ? [...rooms, veil.current] : rooms
        const seen = away.map((o) => o.visible)
        away.forEach((o) => (o.visible = false))
        return () => away.forEach((o, i) => (o.visible = seen[i]))
      }),
    [rooms],
  )
  useFrame(({ clock, camera }) => {
    const z = camera.position.z
    LIGHT.spill.value = WALK.open
    // The shallow rooms behind the windows only exist for someone out on the path.
    rooms.forEach((r) => (r.visible = z > NEAR_DOOR))
    // The reading room is lit for daytime; from outside it is seen by lamplight, fading as the visitor steps up.
    const k = THREE.MathUtils.smoothstep(z, 6.4, 12)
    warm.color.setRGB(1 - 0.5 * k, 1 - 0.72 * k, 1 - 0.88 * k)
    if (veil.current) veil.current.visible = k > 0
    if (still.current) return
    const t = clock.elapsedTime
    LIGHT.flicker.value = 1 + 0.035 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + 0.02 * Math.sin(t * 17.7 + 1.3)
  })

  return (
    <group ref={all}>
      <primitive object={scene} />
      <mesh ref={veil} material={warm} position={[0, 1.7, 5.15]} renderOrder={5} raycast={() => null}>
        <planeGeometry args={[2.3, 3.8]} />
      </mesh>
      <Doorway />
      <Garden />
      <Cat />
      <Life />
      <Sky />
    </group>
  )
}

/** The view through the doors, as a small picture of the real thing. The reading room itself is only drawn once the visitor sets off. */
function Doorway() {
  const ref = useRef<THREE.Mesh>(null)
  const map = useLoader(THREE.TextureLoader, BASE + 'doorway.webp')
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { a: { value: 1 }, map: { value: map } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        // Stored as square roots of the light, before the film look.
        fragmentShader: `varying vec2 u; uniform float a; uniform sampler2D map;
void main(){
  vec3 c = texture2D( map, u ).rgb;
  gl_FragColor = vec4( c * c, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      }),
    [map],
  )
  useFrame((_, dt) => {
    if (!ref.current?.visible || useLibrary.getState().entry === 'outside') return
    mat.uniforms.a.value -= Math.min(dt, 0.1) / 0.6
    if (mat.uniforms.a.value <= 0) ref.current.visible = false
  })
  return (
    <mesh ref={ref} material={mat} position={[0, 1.7, 5.17]} renderOrder={6} raycast={() => null}>
      <planeGeometry args={[2.3, 3.8]} />
    </mesh>
  )
}

/** The painted dusk sky, drawn last so it only fills what the library and the garden leave open. Its colours are pushed back through the ACES curve, so they reach the screen as painted. */
function Sky() {
  const map = useLoader(THREE.TextureLoader, BASE + 'sky.webp')
  const mat = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    map.minFilter = THREE.LinearFilter
    map.generateMipmaps = false
    map.needsUpdate = true
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { map: { value: map }, drift: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 ); gl_Position = p.xyww; }`,
      fragmentShader: `
        varying vec3 vDir; uniform sampler2D map; uniform float drift;
        const mat3 INV_OUT = mat3( 0.6430382, 0.0592687, 0.0059619, 0.3111868, 0.9314365, 0.0639290, 0.0457755, 0.0092949, 0.9301184 );
        const mat3 INV_IN = mat3( 1.7647410, -0.1470279, -0.0363368, -0.6757777, 1.1602515, -0.1624364, -0.0889633, -0.0132237, 1.1987733 );
        vec3 unAces( vec3 c ) {
          c = clamp( INV_OUT * c, 0.0, 0.98 );
          vec3 A = 1.0 - 0.983729 * c, B = 0.0245786 - 0.4329510 * c, C = -0.000090537 - 0.238081 * c;
          return max( INV_IN * ( ( -B + sqrt( max( B * B - 4.0 * A * C, 0.0 ) ) ) / ( 2.0 * A ) ), 0.0 ) * 0.6;
        }
        uniform float uExposure;
        void main(){
          vec3 d = normalize( vDir );
          vec2 uv = vec2( atan( d.z, d.x ) * 0.15915494 + 0.5 + drift, asin( clamp( d.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 );
          gl_FragColor = vec4( unAces( texture2D( map, uv ).rgb ) / EXPOSURE, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`.replace('uniform float uExposure;', '').replace('EXPOSURE', EXPOSURE.toFixed(3)),
    })
  }, [map])
  useFrame(({ clock }) => {
    if (!prefersReducedMotion()) mat.uniforms.drift.value = clock.elapsedTime * 0.00014
  })
  return (
    <mesh material={mat} userData={{ noMirror: true }} renderOrder={10} frustumCulled={false} raycast={() => null}>
      <sphereGeometry args={[1, 48, 32]} />
    </mesh>
  )
}

preloadModel(GLB)
useLoader.preload(THREE.TextureLoader, BASE + 'sky.webp')
useLoader.preload(THREE.TextureLoader, BASE + 'doorway.webp')
