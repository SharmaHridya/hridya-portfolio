import { useFrame, useLoader } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../store'
import { LIGHT } from './light'

// Small signs of life on the evening path: a leaf coming down now and then, smoke from the chimney, someone passing a window.

const BASE = '/models/library/evening/'
const rand = (a: number, b: number) => a + Math.random() * (b - a)

// ------------------------------------------------------------------------------------------------ falling leaves
const LEAVES = 11
const TINTS = ['#ffb066', '#ff9a55', '#ffd27a', '#d9804a']

function Leaves() {
  const sheet = useLoader(THREE.TextureLoader, BASE + 'leaves.webp')
  const ref = useRef<THREE.InstancedMesh>(null)
  const { geo, mat, all } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, 4, 4)
    const p = geo.attributes.position as THREE.BufferAttribute
    const uv = geo.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, 0.5 * p.getX(i) ** 2 + 0.35 * p.getY(i) ** 2) // a dry curl
      uv.setXY(i, 0.504 + uv.getX(i) * 0.242, 0.754 + (1 - uv.getY(i)) * 0.242) // the maple leaf's place on the sheet
    }
    const mat = new THREE.MeshBasicMaterial({ map: sheet, alphaTest: 0.45, side: THREE.DoubleSide })
    const all = Array.from({ length: LEAVES }, (_, i) => ({ born: i < 4 ? rand(-7, 0) : rand(0, 18), x: 0, z: 0, y0: 0, size: 0.2, speed: 0.6, sway: 0, wave: 0, spin: 0, drift: 0, fresh: true }))
    return { geo, mat, all }
  }, [sheet])
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock, camera }) => {
    const mesh = ref.current
    if (!mesh) return
    mesh.visible = camera.position.z > 5
    if (!mesh.visible) return
    const t = clock.elapsedTime
    all.forEach((l, i) => {
      if (l.fresh) {
        l.fresh = false
        const left = Math.random() < 0.5 // under one crown or the other
        l.x = left ? rand(-5.6, -1.4) : rand(2.2, 6.4)
        l.z = rand(11.5, 17)
        l.y0 = rand(4.4, 6)
        l.size = rand(0.13, 0.22)
        l.speed = rand(0.5, 0.75)
        l.sway = rand(0.25, 0.6)
        l.wave = rand(1.3, 2)
        l.spin = rand(0, 7)
        l.drift = rand(-0.16, 0.02)
        mesh.setColorAt(i, new THREE.Color(TINTS[i % TINTS.length]).multiplyScalar(rand(0.5, 0.8)))
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      const age = t - l.born
      const ground = (l.y0 + 0.25) / l.speed
      const a = Math.min(age, ground)
      const rest = Math.max(0, age - ground)
      const ph = a * l.wave + l.spin
      const settle = 1 - Math.min(1, rest * 3)
      // Leaves slip sideways, stall, and slip back; they tip into each slip.
      o.position.set(l.x + Math.sin(ph) * l.sway + l.drift * a, l.y0 - l.speed * a - 0.09 * Math.cos(ph * 2) * settle, l.z + Math.cos(ph * 0.7) * l.sway * 0.5)
      if (rest > 0) o.position.y = Math.max(-0.21, o.position.y)
      o.rotation.set(-Math.PI / 2 + Math.cos(ph) * 0.95 * settle, Math.sin(ph * 0.9) * 0.6 * settle, l.spin + a * 0.5)
      o.scale.setScalar(age < 0 ? 0 : l.size * Math.min(1, age * 2) * (1 - THREE.MathUtils.smoothstep(rest, 5, 7)))
      o.updateMatrix()
      mesh.setMatrixAt(i, o.matrix)
      if (rest > 7) {
        l.born = t + rand(1, 14)
        l.fresh = true
      }
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, mat, LEAVES]} frustumCulled={false} raycast={() => null} userData={{ noMirror: true }} />
}

// ------------------------------------------------------------------------------------------------ chimney smoke
const PUFFS = 22
const CHIMNEYS = [
  [-5.2, 11.2, 2.9, 0.6],
  [5.6, 11.2, 2.9, 1],
]

function Smoke() {
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    geo.index = quad.index
    geo.attributes.position = quad.attributes.position
    geo.attributes.uv = quad.attributes.uv
    const n = PUFFS * CHIMNEYS.length
    const from = new Float32Array(n * 4)
    const seed = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      from.set(CHIMNEYS[Math.floor(i / PUFFS)], i * 4)
      seed.set([(i % PUFFS) / PUFFS, Math.random()], i * 2)
    }
    geo.setAttribute('from', new THREE.InstancedBufferAttribute(from, 4))
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 2))
    geo.instanceCount = n
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 40 } },
      vertexShader: /* glsl */ `
        attribute vec4 from; attribute vec2 seed; uniform float uTime; varying vec2 vUv; varying float vA; varying float vS;
        void main() {
          float k = fract( uTime / 15.0 + seed.x ); // one puff's life
          float r = seed.y * 6.2832;
          vec3 c = from.xyz;
          c.y += 0.62 * sqrt( k ) - 1.15 * k * k; // cool evening air: it lifts, then lies down and drifts
          c.x -= 2.6 * k * k + 1.5 * k + sin( uTime * 0.35 + k * 5.0 ) * 0.28 * k;
          c.z += sin( r ) * 0.25 * k;
          float size = mix( 0.4, 1.9, pow( k, 0.8 ) ) * ( 0.8 + 0.4 * seed.y );
          float a = r + k * 1.4; vec2 p = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * position.xy * size;
          vec4 mv = viewMatrix * vec4( c, 1.0 ); mv.xy += p;
          vUv = uv * 2.0 - 1.0; vS = seed.y; vA = from.w * smoothstep( 0.0, 0.07, k ) * pow( 1.0 - k, 1.2 );
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vA; varying float vS;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        void main() {
          vec2 q = vUv * 2.1 + vS * 37.0; float c = n( q ) * 0.55 + n( q * 2.3 ) * 0.3 + n( q * 5.0 ) * 0.15;
          float d = 1.0 - smoothstep( 0.05, 0.92, length( vUv ) + ( c - 0.45 ) * 1.5 );
          gl_FragColor = vec4( mix( vec3( 0.34, 0.30, 0.46 ), vec3( 0.80, 0.68, 0.80 ), c ), d * vA * 0.5 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    return { geo, mat }
  }, [])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock, camera }) => {
    if (ref.current) ref.current.visible = camera.position.z > 9
    if (!prefersReducedMotion()) mat.uniforms.uTime.value = 40 + clock.elapsedTime
  })
  return <mesh ref={ref} geometry={geo} material={mat} frustumCulled={false} raycast={() => null} userData={{ noMirror: true }} renderOrder={3} />
}

// ------------------------------------------------------------------------------------------------ someone behind the glass
/** A reader's outline against the lamplight, walking to the right with a book. Drawn in a 128 x 256 box, 1.72 m tall. */
function outline(bun: boolean) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const g = c.getContext('2d')!
  g.scale(2, 2)
  g.filter = 'blur(1.6px)'
  g.fillStyle = '#fff'
  const p = new Path2D(
    // nape, crown, brow, nose, lips, chin, throat
    'M55 60 C49 51 45 41 47 30 C49 16 73 12 79 26 L80 33 L85 40 L80.5 42.5 L81.5 46 L79 48 L79.5 52 C77 56 72 56 69 56 L69 63 ' +
      // breast, waist, hem in front; then up the back
      'C80 66 87 76 88 92 C88 106 84 116 83 124 ' +
      (bun ? 'C90 160 98 210 102 256 L26 256 C32 210 38 160 43 126 ' : 'C86 160 88 210 90 256 L34 256 C35 210 36 160 39 126 ') +
      'C36 104 34 84 42 71 C46 66 52 64 55 60 Z',
  )
  g.fill(p)
  g.beginPath()
  if (bun) g.ellipse(45, 24, 9, 8, 0, 0, 7)
  else g.ellipse(58, 24, 15, 11, -0.3, 0, 7)
  g.fill()
  g.lineWidth = 11 // the arm, bent at the elbow
  g.lineCap = g.lineJoin = 'round'
  g.strokeStyle = '#fff'
  g.stroke(new Path2D('M58 76 C56 92 60 106 66 112 L98 100'))
  g.save()
  g.translate(104, 92)
  g.rotate(0.35)
  g.fillRect(-4, -14, 7, 28)
  g.restore()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.NoColorSpace
  return t
}

const WINDOWS = [-6.6, -3.9, 3.9, 6.6]

function Passer() {
  const ref = useRef<THREE.Mesh>(null)
  const looks = useMemo(() => [outline(true), outline(false)], [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { map: { value: looks[0] }, uFlicker: LIGHT.flicker, uA: { value: 1 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader:
          'varying vec2 vUv; uniform sampler2D map; uniform float uFlicker; uniform float uA; void main(){ float a = texture2D( map, vUv ).a; vec3 c = mix( vec3( 0.42, 0.17, 0.06 ), vec3( 0.05, 0.026, 0.018 ), smoothstep( 0.35, 1.0, a ) ); gl_FragColor = vec4( c * uFlicker, smoothstep( 0.05, 0.75, a ) * 0.985 * uA );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      }),
    [looks],
  )
  const walk = useRef({ start: 7, x: 3.9, dir: 1, stop: 0, at: 0 })
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__passer = walk.current
  useFrame(({ clock, camera }) => {
    const m = ref.current
    if (!m) return
    const w = walk.current
    const t = clock.elapsedTime - w.start
    // Across the room at an easy pace, sometimes pausing at the window with the book.
    const cross = 4.6
    const at = w.at * cross
    const k = t < at ? t : t < at + w.stop ? at : t - w.stop
    m.visible = t > 0 && k < cross && camera.position.z > 13
    if (k >= cross && t > 0) {
      w.start = clock.elapsedTime + rand(12, 26)
      w.x = WINDOWS[Math.floor(Math.random() * 4)]
      w.dir = Math.random() < 0.5 ? 1 : -1
      w.at = rand(0.4, 0.6)
      w.stop = Math.random() < 0.45 ? rand(1.8, 4) : 0
      mat.uniforms.map.value = looks[Math.random() < 0.5 ? 0 : 1]
      return
    }
    const moving = t < at || t > at + w.stop
    // They step out from beside the window and leave past its other side, so nobody pops into view.
    m.position.set(w.x + w.dir * (k / cross - 0.5) * 2.5, 0.86 + (moving ? Math.abs(Math.sin(k * 5.2)) * 0.018 : 0), 4.98)
    m.scale.x = w.dir
    mat.uniforms.uA.value = THREE.MathUtils.smoothstep(k, 0, 0.5) * (1 - THREE.MathUtils.smoothstep(k, cross - 0.5, cross)) * THREE.MathUtils.smoothstep(camera.position.z, 13, 17)
  })
  return (
    <mesh ref={ref} material={mat} visible={false} raycast={() => null} userData={{ noMirror: true }} renderOrder={0}>
      <planeGeometry args={[0.86, 1.72]} />
    </mesh>
  )
}

export function Life() {
  const still = useRef(prefersReducedMotion())
  return (
    <>
      <Smoke />
      {!still.current && <Leaves />}
      {!still.current && <Passer />}
    </>
  )
}
