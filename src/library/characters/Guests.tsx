import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { prefersReducedMotion, roomInView } from '../store'
import { mendClips } from './clips'
import { HRIDYA_URL } from './DeskHridya'

// Other people with an evening to spend here: one reading in an armchair, one at the long table, one putting books
// back, and one strolling along the shelves. They are the two regulars' models in other clothes, moving with the
// librarian's animations, which fit because all three share a skeleton.

type Look = {
  model: 'reader' | 'researcher'
  /** Clothes: turned round the colour wheel (radians), then saturation and lightness. */
  clothes: [number, number, number]
  skin: string
  hair: string
  extras: ('glasses' | 'scarf')[]
  colour?: string
}
type Guest = Look & {
  id: string
  clip: 'read' | 'sit' | 'shelve' | 'walk'
  pos: [number, number, number]
  yaw: number
  /** Seconds into the clip to begin, so nobody moves in step. */
  from: number
  book?: string
}

const GUESTS: Guest[] = [
  { id: 'lounge', model: 'reader', clip: 'read', pos: [-5.4, 0, -2.1], yaw: 2.3, from: 0, clothes: [-0.66, 0.85, 0.72], skin: '#ffffff', hair: '#8a4b2c', extras: ['glasses'], book: '#7d2f33' },
  { id: 'table', model: 'researcher', clip: 'read', pos: [0.74, 0, -0.6], yaw: -1.56, from: 2.1, clothes: [-1.9, 0.9, 0.85], skin: '#c99878', hair: '#1c1512', extras: ['glasses'], book: '#2f4a63' },
  { id: 'shelves', model: 'reader', clip: 'shelve', pos: [3.6, 0, -3.8], yaw: Math.PI, from: 1.2, clothes: [2.75, 0.75, 0.9], skin: '#b98867', hair: '#241812', extras: ['scarf'], colour: '#c98a3c' },
  { id: 'stroller', model: 'researcher', clip: 'walk', pos: [2.3, 0, -0.4], yaw: Math.PI, from: 0, clothes: [-3.2, 0.9, 1.25], skin: '#f3d9c8', hair: '#b9aea6', extras: ['glasses', 'scarf'], colour: '#5a2e3a' },
]

const URLS = { reader: '/models/characters/reader.glb', researcher: '/models/characters/researcher.glb' }

/** The librarian's clips, turned to fit another body's resting pose and hip height. */
function refit(clip: THREE.AnimationClip, from: THREE.Object3D, to: THREE.Object3D) {
  const tracks: THREE.KeyframeTrack[] = []
  const q = new THREE.Quaternion()
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf('.')
    const [bone, prop] = [track.name.slice(0, dot), track.name.slice(dot + 1)]
    const [a, b] = [from.getObjectByName(bone), to.getObjectByName(bone)]
    if (!a || !b) continue
    if (prop === 'quaternion') {
      const fix = b.quaternion.clone().multiply(a.quaternion.clone().invert())
      const t = track.clone()
      const v = (t.values = Float32Array.from(track.values))
      for (let i = 0; i < v.length; i += 4) q.fromArray(v, i).premultiply(fix).toArray(v, i)
      tracks.push(t)
    } else if (prop === 'position' && bone === 'hips') {
      const k = b.position.y / a.position.y
      const t = track.clone()
      t.values = Float32Array.from(track.values, (n) => n * k)
      tracks.push(t)
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks)
}

const HUE = /* glsl */ `
  {
    vec3 c = diffuseColor.rgb;
    float grey = dot(c, vec3(0.299, 0.587, 0.114));
    const vec3 k = vec3(0.57735);
    vec3 turned = c * cos(uDye.x) + cross(k, c) * sin(uDye.x) + k * dot(k, c) * (1.0 - cos(uDye.x));
    diffuseColor.rgb = max(mix(vec3(grey), turned, uDye.y) * uDye.z, 0.0);
  }
`

function dress(root: THREE.Object3D, look: Look) {
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh
    if (!mesh.isMesh) return
    mesh.frustumCulled = false
    mesh.castShadow = false
    mesh.raycast = () => {}
    const m = (mesh.material as THREE.MeshStandardMaterial).clone()
    if (m.name === 'npc_body') {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uDye = { value: new THREE.Vector3(...look.clothes) }
        shader.fragmentShader = `uniform vec3 uDye;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>\n${HUE}`)
      }
      m.customProgramCacheKey = () => 'npc-dyed'
    } else if (m.name === 'npc_hair' || m.name === 'npc_brows') m.color.set(look.hair).multiplyScalar(m.map ? 2.2 : 1)
    else if (m.name === 'npc_skin' || m.name === 'npc_hands' || m.name === 'npc_lids') m.color.multiply(new THREE.Color(look.skin))
    mesh.material = m
  })
}

/** Small things worn on the head and neck, in the head bone's own space (eyes at y 0.11-0.13, z 0.12; face to z 0.16). */
function wear(root: THREE.Object3D, look: Look) {
  const head = root.getObjectByName('head')
  const neck = root.getObjectByName('neck')
  if (!head || !neck) return
  const eye = root.getObjectByName('eye_L')!.position
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number], turn: [number, number, number] = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(g, m)
    mesh.position.set(...at)
    mesh.rotation.set(...turn)
    mesh.raycast = () => {}
    parent.add(mesh)
    return mesh
  }
  if (look.extras.includes('glasses')) {
    const wire = new THREE.MeshStandardMaterial({ color: '#3a2418', metalness: 0.3, roughness: 0.35 })
    for (const s of [-1, 1]) {
      add(head, new THREE.TorusGeometry(0.033, 0.0034, 8, 28), wire, [s * eye.x, eye.y - 0.002, eye.z + 0.056])
      add(head, new THREE.CylinderGeometry(0.0026, 0.0026, 0.13, 6), wire, [s * (eye.x + 0.045), eye.y + 0.006, eye.z - 0.008], [Math.PI / 2, 0, s * -0.1])
    }
    add(head, new THREE.CylinderGeometry(0.003, 0.003, eye.x * 2 - 0.066, 6), wire, [0, eye.y + 0.006, eye.z + 0.058], [0, 0, Math.PI / 2])
  }
  const wool = new THREE.MeshStandardMaterial({ color: look.colour ?? '#8f3f45', roughness: 0.95 })
  if (look.extras.includes('scarf')) {
    add(neck, new THREE.TorusGeometry(0.072, 0.03, 12, 32), wool, [0, 0.0, 0.006], [Math.PI / 2 + 0.12, 0, 0])
    add(neck, new THREE.CapsuleGeometry(0.026, 0.13, 6, 12), wool, [0.045, -0.1, 0.095], [0.12, 0, 0.08]).scale.set(1.2, 1, 0.55)
  }
}

function openBook(cover: string) {
  const g = new THREE.Group()
  const board = new THREE.MeshStandardMaterial({ color: cover, roughness: 0.7 })
  const paper = new THREE.MeshStandardMaterial({ color: '#e9dcc3', roughness: 0.9 })
  for (const s of [-1, 1]) {
    const half = new THREE.Group()
    half.rotation.y = s * 0.2
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.195, 0.004), board)
    back.position.set(s * 0.0675, 0, 0)
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.126, 0.182, 0.011), paper)
    pages.position.set(s * 0.064, 0, 0.0075)
    half.add(back, pages)
    g.add(half)
  }
  g.traverse((o) => (o.raycast = () => {}))
  return g
}

// Where the stroller goes: a loop of the east side of the room, stopping to look at the shelves.
const ROUND: { at: [number, number]; stop?: number; face?: number }[] = [
  { at: [2.2, -0.3] },
  { at: [2.1, -3.2], stop: 7, face: Math.PI },
  { at: [2.9, -2.6] },
  { at: [5.4, -2.5] },
  { at: [5.7, -1.2], stop: 9, face: Math.PI / 2 },
  { at: [4.6, 0.3], stop: 3, face: -1.2 },
]
const PACE = 0.62

function Guest({ guest, env }: { guest: Guest; env: THREE.Texture }) {
  const source = useGLTF(URLS[guest.model]).scene
  const librarian = useGLTF(HRIDYA_URL)
  const root = useRef<THREE.Group>(null)
  const still = useMemo(prefersReducedMotion, [])
  const g = useMemo(() => {
    const body = clone(source)
    const mixer = new THREE.AnimationMixer(body)
    const act = (name: string) => {
      const clip = mendClips(librarian.animations).find((a) => a.name === name)
      return clip ? mixer.clipAction(refit(clip, librarian.scene, body)) : null
    }
    const main = act(guest.clip)
    const pause = guest.clip === 'walk' ? act('idle') : null
    dress(body, guest)
    wear(body, guest)
    const book = guest.book ? openBook(guest.book) : null
    return { body, mixer, main, pause, book, hands: [body.getObjectByName('hand_L'), body.getObjectByName('hand_R')] }
  }, [source, librarian, guest])

  useEffect(() => {
    g.body.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!m) return
      m.envMap = env
      m.envMapIntensity = 2.0
      m.needsUpdate = true
    })
  }, [g, env])

  useEffect(() => {
    g.main?.reset().play()
    g.mixer.setTime(guest.from)
    if (g.pause) g.pause.reset().play().setEffectiveWeight(0)
    // Without motion the stroller is found standing at a shelf, not caught in mid-step.
    if (g.pause && g.main && still && root.current) {
      g.main.setEffectiveWeight(0)
      g.pause.setEffectiveWeight(1)
      root.current.position.set(ROUND[1].at[0], 0, ROUND[1].at[1])
      root.current.rotation.y = ROUND[1].face ?? 0
    }
    return () => void g.mixer.stopAllAction()
  }, [g, guest, still])

  const round = useRef({ next: 1, wait: 0, walk: 0, yaw: guest.yaw })
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3() }), [])
  useFrame(({ camera }, dt) => {
    const at = root.current
    if (!at) return
    at.visible = roomInView(camera.position.z)
    if (!at.visible) return
    dt = Math.min(dt, 0.05)
    if (g.pause && g.main && !still) {
      const r = round.current
      const stop = ROUND[r.next]
      const dx = stop.at[0] - at.position.x
      const dz = stop.at[1] - at.position.z
      const left = Math.hypot(dx, dz)
      // They give way to the visitor rather than walking through them.
      const cx = camera.position.x - at.position.x
      const cz = camera.position.z - at.position.z
      const near = Math.hypot(cx, cz)
      const blocked = near < 1.3 && cx * dx + cz * dz > 0
      let face = Math.atan2(dx, dz)
      if (r.wait > 0) {
        r.wait -= dt
        face = ROUND[(r.next + ROUND.length - 1) % ROUND.length].face ?? face
      }
      const going = r.wait <= 0 && !blocked
      let turn = face - r.yaw
      turn = Math.atan2(Math.sin(turn), Math.cos(turn))
      r.yaw += turn * (1 - Math.exp(-dt * 3.2))
      r.walk = THREE.MathUtils.damp(r.walk, going ? 1 : 0, 5, dt)
      const step = PACE * r.walk * Math.max(0, Math.cos(turn)) * dt
      at.position.x += Math.sin(r.yaw) * step
      at.position.z += Math.cos(r.yaw) * step
      at.rotation.y = r.yaw
      if (going && left < 0.22) {
        r.wait = stop.stop ?? 0
        r.next = (r.next + 1) % ROUND.length
      }
      g.main.setEffectiveWeight(r.walk)
      g.pause.setEffectiveWeight(1 - r.walk)
      g.mixer.update(dt)
    } else g.mixer.update(still ? 0 : dt)
    // The book rests between the hands.
    if (g.book && g.hands[0] && g.hands[1]) {
      at.updateMatrixWorld(true)
      at.worldToLocal(g.hands[0].getWorldPosition(tmp.a))
      at.worldToLocal(g.hands[1].getWorldPosition(tmp.b))
      g.book.position.addVectors(tmp.a, tmp.b).multiplyScalar(0.5)
    }
  })

  return (
    <group ref={root} name={`guest_${guest.id}`} position={guest.pos} rotation={[0, guest.yaw, 0]}>
      <primitive object={g.body} />
      {g.book && <primitive object={g.book} />}
    </group>
  )
}

export function Guests() {
  const { gl, scene } = useThree()
  // Everyone here shares one capture of the room to be lit by, taken from the middle of it.
  const target = useMemo(() => new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), [])
  useEffect(() => {
    const cam = new THREE.CubeCamera(0.05, 60, target)
    cam.position.set(1.6, 1.5, -1.6)
    cam.update(gl, scene)
    return () => target.dispose()
  }, [gl, scene, target])
  return (
    <>
      {GUESTS.map((g) => (
        <Guest key={g.id} guest={g} env={target.texture} />
      ))}
    </>
  )
}
