import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { preloadModel, useModel } from './model'
import { prefersReducedMotion, useLibrary } from '../store'
import { DOORS, WALK } from '../camera/walk'
import { LIGHT } from './light'

// The ginger cat on the top step (living-library-art/scripts/eve_cat.py). The model brings a small skeleton; everything it
// does is decided here: it watches whoever is on the path, glances away now and then, blinks, flicks an ear, moves its tail.

const URL = '/models/library/evening/cat.glb'
const SPOT = new THREE.Vector3(1.42, 0.003, 6.78)
const REST = Math.atan2(-0.827, 0.562) // which way the head faces in the model (0 = straight down the path)
const TAIL = 7

const UP = new THREE.Vector3(0, 1, 0)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** A bone that can be turned about directions given in the cat's own space, whatever its parents' rest poses are. */
class Joint {
  private rest: THREE.Quaternion
  private world: THREE.Quaternion
  private back: THREE.Quaternion
  private d = new THREE.Quaternion()
  bone: THREE.Object3D
  constructor(bone: THREE.Object3D, frame: THREE.Quaternion) {
    this.bone = bone
    this.rest = bone.quaternion.clone()
    this.world = frame.clone().invert().multiply(bone.getWorldQuaternion(new THREE.Quaternion()))
    this.back = this.world.clone().invert()
  }
  turn(q: THREE.Quaternion) {
    this.bone.quaternion.copy(this.rest).multiply(this.d.copy(this.back).multiply(q).multiply(this.world))
  }
}

function coat(height: number) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFlicker: LIGHT.flicker, uSky: LIGHT.sky, uLamp: LIGHT.lamp, uSpill: LIGHT.spill, uGrain: { value: 0.54 / height } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vN; varying vec3 vHair; varying vec2 vKind;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;\nvN = inverseTransformDirection( transformedNormal, viewMatrix );\nvHair = position;\nvKind = uv;')
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uFlicker; uniform float uSky; uniform float uLamp; uniform float uSpill; uniform float uGrain;
varying vec3 vAt; varying vec3 vN; varying vec3 vHair; varying vec2 vKind;
float h3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.x + p.y ) * p.z ); }
float n3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( h3( i ), h3( i + vec3( 1, 0, 0 ) ), f.x ), mix( h3( i + vec3( 0, 1, 0 ) ), h3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( h3( i + vec3( 0, 0, 1 ) ), h3( i + vec3( 1, 0, 1 ) ), f.x ), mix( h3( i + vec3( 0, 1, 1 ) ), h3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
vec3 glow( vec3 n, vec3 from, float power, float wrap ) { // same strengths as the baked lamps
  vec3 l = from - vAt; float d2 = dot( l, l ); float f = max( 0.0, ( dot( n, l / sqrt( d2 ) ) + wrap ) / ( 1.0 + wrap ) );
  return vec3( 1.12, 0.564, 0.196 ) * power * f / ( 39.5 * ( d2 + 0.05 ) );
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        vec3 n = normalize( vN ) * ( gl_FrontFacing ? 1.0 : -1.0 ), v = normalize( cameraPosition - vAt );
        float ao = vKind.x; bool eye = vKind.y > 0.25 && vKind.y < 0.75;
        vec3 sky = mix( vec3( 0.19, 0.15, 0.13 ), vec3( 0.42, 0.38, 0.50 ), n.y * 0.5 + 0.5 ) * ( 0.55 + 0.45 * n.z );
        vec3 lamp = ( glow( n, vec3( 1.72, 2.05, 6.69 ), 57.0, 0.4 ) + glow( n, vec3( 0.0, 1.2, 6.8 ), 45.0 + 40.0 * uSpill, 0.3 ) + glow( n, vec3( 2.07, 0.44, 12.6 ), 30.0, 0.3 ) ) * uLamp * uFlicker;
        vec3 lit = ( sky * uSky + min( lamp, vec3( 1.5 ) ) ) * 1.12 * mix( vec3( 0.42, 0.29, 0.21 ), vec3( 1.0 ), ao ); // shade in fur stays warm
        if ( eye ) {
          outgoingLight *= lit * 0.7 + 0.10;
          vec3 h = normalize( v + normalize( vec3( 1.72, 2.05, 6.69 ) + vec3( -0.9, 0.2, 2.6 ) - vAt ) );
          outgoingLight += vec3( 1.0, 0.85, 0.62 ) * smoothstep( 0.978, 0.992, dot( n, h ) ) * 1.2;
        } else {
          vec3 p = vHair * uGrain;
          float hair = n3( p * vec3( 620.0, 150.0, 620.0 ) ) * 0.6 + n3( p * vec3( 1300.0, 330.0, 1300.0 ) ) * 0.4;
          outgoingLight *= lit * ( 0.72 + 0.56 * hair );
          float rim = pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 3.0 ); // light caught in the fur's edge
          outgoingLight += ( diffuseColor.rgb * 0.5 + 0.06 ) * lit * rim * ( 0.4 + 0.9 * hair );
        }
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'cat'
  return m
}

export function Cat() {
  const gltf = useModel(URL)
  const entry = useLibrary((s) => s.entry)
  const still = useRef(prefersReducedMotion())
  const group = useRef<THREE.Group>(null)

  const rig = useMemo(() => {
    const root = gltf.scene
    root.position.set(0, 0, 0)
    root.updateMatrixWorld(true)
    const frame = new THREE.Quaternion()
    const box = new THREE.Box3()
    root.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh
      if (!mesh.isMesh) return
      mesh.geometry.computeBoundingBox()
      box.copy(mesh.geometry.boundingBox!)
      mesh.material = coat(box.max.y - box.min.y)
      mesh.frustumCulled = false
      mesh.raycast = () => {}
    })
    const paw = (n: string) => {
      // Paws are lifted rather than turned: `up` is straight up, as the bone's parent sees it.
      const bone = root.getObjectByName(n)!
      return { bone, rest: bone.position.clone(), up: UP.clone().applyQuaternion(bone.parent!.getWorldQuaternion(new THREE.Quaternion()).invert()) }
    }
    const joint = (n: string) => new Joint(root.getObjectByName(n)!, frame)
    return {
      root,
      body: joint('root'),
      paws: [paw('paw_l'), paw('paw_r')],
      chest: joint('chest'),
      neck: joint('neck'),
      head: joint('head'),
      ears: [joint('ear_l'), joint('ear_r')],
      lids: [joint('lid_l'), joint('lid_r')],
      tail: Array.from({ length: TAIL }, (_, i) => joint('tail' + i)),
    }
  }, [gltf])

  const shadow = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -6,
        polygonOffsetUnits: -6,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: 'varying vec2 vUv; void main(){ float d = 1.0 - smoothstep( 0.25, 1.0, length( vUv ) ); gl_FragColor = vec4( 0.03, 0.02, 0.02, 0.72 * d ); }',
      }),
    [],
  )

  const mood = useRef({ yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0, glance: 4, until: 0, away: false, blink: 2.5, blinkT: -1, blinkLen: 0.17, ear: [3, 5], earT: [-1, -1], alert: 0, groom: 24, washing: 0, flick: -9, was: 'outside' as string })
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__catMood = mood.current
  const q = useMemo(() => ({ a: new THREE.Quaternion(), b: new THREE.Quaternion(), side: new THREE.Vector3(), v: new THREE.Vector3() }), [])

  useFrame(({ clock, camera }, step) => {
    const g = group.current
    if (!g) return
    g.visible = camera.position.z > 5.2
    if (!g.visible) return
    const t = clock.elapsedTime
    const dt = Math.min(step, 0.1)
    const m = mood.current
    // Where is the visitor? Measured from the cat's head, relative to where the head points at rest.
    const to = q.v.set(camera.position.x - SPOT.x, camera.position.y - SPOT.y - 0.36, camera.position.z - SPOT.z)
    const visitorYaw = Math.atan2(to.x, to.z) - REST
    const visitorPitch = Math.atan2(to.y, Math.hypot(to.x, to.z))
    if (m.was !== entry) {
      m.was = entry
      if (entry === 'entering') {
        // Someone is coming: look up, ears forward, a flick of the tail.
        m.away = false
        m.glance = t + 60
        m.alert = 1
        m.washing = 0
        m.flick = t
        m.blink = t + 1.6
      }
    }
    if (still.current) {
      m.yaw = visitorYaw
      m.pitch = visitorPitch
    } else {
      if (t > m.glance && !m.away) {
        // A leaf, a sound in the hedge: something else for a moment.
        m.away = true
        m.until = t + rand(1.6, 4)
        m.wantYaw = rand(-0.25, 1.35)
        m.wantPitch = rand(-0.3, 0.22)
      } else if (m.away && t > m.until) {
        m.away = false
        m.glance = t + rand(5, 13)
      }
      // Now and then, with nobody close, it washes its chest for a few seconds.
      if (!m.washing && t > m.groom && camera.position.z > 11 && entry === 'outside') m.washing = t + rand(4, 6.5)
      if (m.washing && t > m.washing) {
        m.washing = 0
        m.groom = t + rand(35, 70)
        m.away = false
        m.glance = t + rand(5, 13)
      }
      const quick = 1 - Math.exp(-dt * (entry === 'entering' ? 6.5 : m.away ? 3.2 : 4.5))
      m.yaw += ((m.washing ? 0.12 : m.away ? m.wantYaw : visitorYaw) - m.yaw) * quick
      m.pitch += ((m.washing ? -1.15 : m.away ? m.wantPitch : visitorPitch) - m.pitch) * quick
      m.alert *= Math.exp(-dt * 0.35)
    }
    // As the doors open it shuffles aside: two small steps, one paw and then the other, turning to make room.
    const u = THREE.MathUtils.clamp((WALK.t - DOORS[0] - 0.05) / 0.95, 0, 1)
    const aside = still.current ? (WALK.t > 0 ? 1 : 0) : 0.5 * (THREE.MathUtils.smoothstep(u, 0.02, 0.46) + THREE.MathUtils.smoothstep(u, 0.54, 0.98))
    const hop = (a: number, b: number) => (u > a && u < b ? Math.sin(((u - a) / (b - a)) * Math.PI) : 0)
    const [h1, h2] = still.current ? [0, 0] : [hop(0, 0.48), hop(0.52, 1)]
    g.position.set(SPOT.x + 0.075 * aside, SPOT.y, SPOT.z - 0.03 * aside)
    rig.paws.forEach((p, i) => p.bone.position.copy(p.rest).addScaledVector(p.up, 0.026 * (i ? h1 : h2)))
    const turned = 0.2 * aside
    q.a.setFromAxisAngle(UP, turned)
    q.b.setFromAxisAngle(q.v.set(0, 0, 1), -0.05 * (h1 - h2))
    rig.body.turn(q.b.multiply(q.a))
    rig.tail[0].turn(q.a.setFromAxisAngle(UP, -turned * 0.9))
    const yaw = THREE.MathUtils.clamp(m.yaw - turned, -0.6, 1.6)
    const pitch = THREE.MathUtils.clamp(m.pitch, -1.15, 0.6) + (m.pitch < -0.9 ? 0.13 * Math.sin(t * 9) : 0)
    const face = REST + yaw
    q.side.set(Math.cos(face), 0, -Math.sin(face)) // the axis through its ears
    const pose = (j: Joint, share: number, nod: number, tilt = 0) => {
      q.a.setFromAxisAngle(UP, yaw * share)
      q.b.setFromAxisAngle(q.side, -pitch * nod)
      q.b.multiply(q.a)
      if (tilt) q.b.premultiply(q.a.setFromAxisAngle(q.v.set(Math.sin(face), 0, Math.cos(face)), tilt))
      j.turn(q.b)
    }
    pose(rig.chest, 0.14, 0.05)
    pose(rig.neck, 0.36, 0.35)
    pose(rig.head, 0.5, 0.6, still.current ? 0 : 0.045 * Math.sin(t * 0.37))
    if (still.current) return
    const breath = 1 + 0.011 * Math.sin(t * 2.1)
    rig.chest.bone.scale.set(breath, 1, breath)

    // Eyelids: quick blinks, and sometimes the slow one cats keep for people they like.
    if (t > m.blink && m.blinkT < 0) {
      m.blinkT = t
      m.blinkLen = Math.random() < 0.22 && !m.away && m.alert < 0.3 ? 1.3 : 0.17
    }
    let shut = 0
    if (m.blinkT >= 0) {
      const k = (t - m.blinkT) / m.blinkLen
      if (k >= 1) {
        m.blinkT = -1
        m.blink = t + rand(2.2, 6.5)
      } else shut = m.blinkLen > 1 ? THREE.MathUtils.smoothstep(k, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(k, 0.62, 1)) : Math.sin(k * Math.PI)
    }
    // The lids lift a touch when someone comes, and half close while it washes.
    const ease = 0.03 * (1 - m.alert) + (m.pitch < -0.7 ? 0.6 : 0)
    // Lids and ears are turned in the head's rest space; the head carries them round.
    q.side.set(Math.cos(REST), 0, -Math.sin(REST))
    q.a.setFromAxisAngle(q.side, ease + shut * (1.42 - ease))
    rig.lids.forEach((l) => l.turn(q.a))
    rig.ears.forEach((e, i) => {
      if (t > m.ear[i]) {
        m.earT[i] = t
        m.ear[i] = t + rand(4, 12)
      }
      const k = (t - m.earT[i]) / 0.32
      const flick = m.earT[i] >= 0 && k < 1 ? Math.sin(k * Math.PI * 2) * (1 - k) * 0.34 : 0
      const s = i ? 1 : -1
      e.turn(q.a.setFromAxisAngle(UP, s * (flick - 0.14 * m.alert) + (m.away ? 0.12 * m.wantYaw : 0)))
    })

    // The tail: still where it lies on the step, slow and thoughtful at the end that hangs over it.
    const swell = 0.55 + 0.45 * Math.sin(t * 0.23 + 1)
    const since = t - m.flick
    const flick = since < 1.6 ? Math.sin(since * 9) * Math.exp(-since * 2.2) * 0.45 : 0
    rig.tail.forEach((j, i) => {
      const k = Math.max(0, i - 3) / (TAIL - 4)
      if (k === 0) return
      const a = (Math.sin(t * 1.15 - i * 0.75) * 0.26 * swell + flick) * k
      q.a.setFromAxisAngle(q.v.set(0, 0, 1), a)
      q.b.setFromAxisAngle(q.v.set(1, 0, 0), -Math.max(0, Math.sin(t * 0.8 - i * 0.6)) * 0.16 * swell * k)
      j.turn(q.a.multiply(q.b))
    })
    if (since > 1.6 && Math.random() < dt * 0.05) m.flick = t
  })

  return (
    <group ref={group} position={SPOT}>
      <primitive object={rig.root} />
      <mesh material={shadow} rotation-x={-Math.PI / 2} position={[0.05, 0.012, -0.02]} renderOrder={1}>
        <planeGeometry args={[0.62, 0.42]} />
      </mesh>
    </group>
  )
}

preloadModel(URL)
