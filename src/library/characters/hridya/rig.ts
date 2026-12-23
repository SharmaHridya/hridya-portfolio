import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { LoadedCharacter } from '../useCharacterModel'

// An interim rig for Hridya's Meshy base mesh (public/models/characters/hridya-base.glb).
//
// The Meshy "generate" export is a bare T-posed mesh: positions only, no UVs, materials, skeleton or clips.
// Until a textured, rigged export arrives (drop it in as librarian.glb and it takes over automatically), this
// module turns the bare mesh into a working character at load time:
//   1. vertex colours painted by body region to match the approved reference (green cardigan, cream top,
//      charcoal trousers, brown loafers, long dark hair),
//   2. a 17-bone humanoid skeleton placed from measured landmarks, with smooth automatic skin weights,
//   3. glasses, eyes and a smile on the head bone, which blink and brighten when she talks,
//   4. Idle, Walk, Wave, Talk and Sit clips authored in code.
// The landmark numbers below are in the mesh's own units (feet at y = -0.952, head at 0.947, facing +Z) and
// only apply to this mesh.

const FEET = -0.9517
const MESH_HEIGHT = 1.899
export const HRIDYA_HEIGHT = 1.6
const S = HRIDYA_HEIGHT / MESH_HEIGHT

/** Mesh units → metres, feet on the floor. */
const toM = (x: number, y: number, z: number) => new THREE.Vector3(x * S, (y - FEET) * S, z * S)

const JOINTS = {
  hips: [0, -0.1, 0],
  spine: [0, 0.12, -0.01],
  chest: [0, 0.32, -0.01],
  neck: [0, 0.53, -0.01],
  head: [0, 0.61, 0.0],
  upperArm_L: [0.19, 0.47, -0.01],
  foreArm_L: [0.46, 0.47, -0.01],
  hand_L: [0.7, 0.47, -0.01],
  upperArm_R: [-0.19, 0.47, -0.01],
  foreArm_R: [-0.46, 0.47, -0.01],
  hand_R: [-0.7, 0.47, -0.01],
  thigh_L: [0.11, -0.16, 0],
  shin_L: [0.12, -0.52, 0],
  foot_L: [0.12, -0.85, -0.02],
  thigh_R: [-0.11, -0.16, 0],
  shin_R: [-0.12, -0.52, 0],
  foot_R: [-0.12, -0.85, -0.02],
} as const

type BoneName = keyof typeof JOINTS
const PARENT: Record<BoneName, BoneName | null> = {
  hips: null,
  spine: 'hips',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  upperArm_L: 'chest',
  foreArm_L: 'upperArm_L',
  hand_L: 'foreArm_L',
  upperArm_R: 'chest',
  foreArm_R: 'upperArm_R',
  hand_R: 'foreArm_R',
  thigh_L: 'hips',
  shin_L: 'thigh_L',
  foot_L: 'shin_L',
  thigh_R: 'hips',
  shin_R: 'thigh_R',
  foot_R: 'shin_R',
}
const BONES = Object.keys(JOINTS) as BoneName[]
const IDX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>

const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------------------------------------------
// Colours, sampled from the approved reference.

const C = {
  cardigan: new THREE.Color('#3f5534'),
  ribbing: new THREE.Color('#34472b'),
  cream: new THREE.Color('#e9dcc0'),
  trousers: new THREE.Color('#3a3836'),
  shoes: new THREE.Color('#5b3a29'),
  skin: new THREE.Color('#c99677'),
  hair: new THREE.Color('#1f1713'),
  lip: new THREE.Color('#a8605a'),
  frame: new THREE.Color('#4a2c20'),
}

function paint(x: number, y: number, z: number, out: THREE.Color) {
  const ax = Math.abs(x)
  // Shoes and trousers.
  if (y < -0.85) return out.copy(C.shoes)
  if (y < -0.1 && ax < 0.3) return out.copy(C.trousers)
  // Head (measured from the mesh's front depth map): face from the chin (~0.60) to a hairline at ~0.80 that dips
  // towards the temples; the sculpted glasses ring the eyes at y 0.70–0.765 and stand proud of the face (z > 0.17);
  // the mouth crease sits at y ~0.656. Everything else above the neck is hair.
  if (y > 0.6) {
    const face = z > 0.085 && ax < 0.105 && y < 0.8 - 0.6 * Math.max(0, ax - 0.04)
    if (!face) return out.copy(C.hair)
    const nose = ax < 0.026 && y < 0.735
    if (z > 0.172 && y > 0.7 && y < 0.766 && !nose) return out.copy(C.frame)
    if (y > 0.645 && y < 0.668 && Math.abs(x + 0.008) < 0.03 && z > 0.135) return out.copy(C.lip)
    return out.copy(C.skin)
  }
  if (y > 0.53 && ax < 0.09 && z > -0.03) return out.copy(C.skin)
  if (y > 0.53 && ax < 0.16 && z <= -0.03) return out.copy(C.hair)
  // Arms: hands are skin, then a ribbed cuff, then the cardigan sleeve.
  if (ax > 0.24 && y > 0.33) {
    if (ax > 0.7) return out.copy(C.skin)
    if (ax > 0.655) return out.copy(C.ribbing)
    return out.copy(C.cardigan)
  }
  // Long hair falling down the back.
  if (z < -0.1 && y > 0.22 && ax < 0.2) return out.copy(C.hair)
  // Cream top showing between the cardigan fronts, with its crew neck.
  if (z > 0.06 && y > -0.02 && ax < 0.045 + Math.max(0, y - 0.1) * 0.12) return out.copy(C.cream)
  if (z > 0.04 && y > 0.48 && ax < 0.1) return out.copy(C.cream)
  // Ribbed hem and button band.
  if (y < -0.02) return out.copy(C.ribbing)
  return out.copy(C.cardigan)
}

// ---------------------------------------------------------------------------------------------------------------
// Skin weights: region gates, then smooth blends between neighbouring bones.

function weightsFor(x: number, y: number) {
  const ax = Math.abs(x)
  const side = x >= 0 ? 'L' : 'R'
  const w: Partial<Record<BoneName, number>> = {}
  const add = (b: BoneName, v: number) => v > 1e-4 && (w[b] = (w[b] ?? 0) + v)

  const arm = ss(0.17, 0.27, ax) * ss(0.3, 0.37, y) * (1 - ss(0.57, 0.62, y))
  const leg = (1 - ss(-0.27, -0.12, y)) * (1 - arm)
  const torso = Math.max(0, 1 - arm - leg)

  if (arm > 0) {
    const fore = ss(0.42, 0.5, ax)
    const hand = ss(0.66, 0.72, ax)
    add(`upperArm_${side}` as BoneName, arm * (1 - fore))
    add(`foreArm_${side}` as BoneName, arm * (fore - hand))
    add(`hand_${side}` as BoneName, arm * hand)
  }
  if (leg > 0) {
    const knee = 1 - ss(-0.56, -0.46, y)
    const ankle = 1 - ss(-0.88, -0.82, y)
    // Near the middle (above the crotch) both legs share.
    const l = ss(-0.04, 0.04, x)
    for (const [s, k] of [
      ['L', l],
      ['R', 1 - l],
    ] as const) {
      if (k <= 0) continue
      add(`thigh_${s}` as BoneName, leg * k * (1 - knee))
      add(`shin_${s}` as BoneName, leg * k * (knee - ankle))
      add(`foot_${s}` as BoneName, leg * k * ankle)
    }
  }
  if (torso > 0) {
    const head = ss(0.58, 0.64, y)
    const neck = ss(0.5, 0.56, y) - head
    const chest = ss(0.2, 0.3, y) - ss(0.5, 0.56, y)
    const spine = ss(-0.06, 0.06, y) - ss(0.2, 0.3, y)
    add('head', torso * head)
    add('neck', torso * neck)
    add('chest', torso * chest)
    add('spine', torso * spine)
    add('hips', torso * (1 - ss(-0.06, 0.06, y)))
  }
  // Keep the four strongest influences.
  const top = (Object.entries(w) as [BoneName, number][]).sort((a, b) => b[1] - a[1]).slice(0, 4)
  const sum = top.reduce((s, [, v]) => s + v, 0) || 1
  return top.map(([b, v]) => [IDX[b], v / sum] as const)
}

// ---------------------------------------------------------------------------------------------------------------

export function buildHridya(gltf: GLTF): LoadedCharacter {
  let src: THREE.Mesh | null = null
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o) => {
    if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh
  })
  if (!src) throw new Error('No mesh in the Hridya base GLB')
  const mesh = src as THREE.Mesh
  const geo = mesh.geometry.clone()
  geo.applyMatrix4(mesh.matrixWorld)
  for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k)

  const pos = geo.attributes.position as THREE.BufferAttribute
  const n = pos.count
  const colors = new Float32Array(n * 3)
  const skinIndex = new Uint16Array(n * 4)
  const skinWeight = new Float32Array(n * 4)
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    paint(x, y, z, c)
    colors[i * 3] = c.r
    colors[i * 3 + 1] = c.g
    colors[i * 3 + 2] = c.b
    weightsFor(x, y).forEach(([b, v], k) => {
      skinIndex[i * 4 + k] = b
      skinWeight[i * 4 + k] = v
    })
    const m = toM(x, y, z)
    pos.setXYZ(i, m.x, m.y, m.z)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()

  // Skeleton, from world-space joint positions to parent-relative offsets.
  const bones: THREE.Bone[] = BONES.map((name) => {
    const b = new THREE.Bone()
    b.name = name
    return b
  })
  BONES.forEach((name, i) => {
    const p = PARENT[name]
    const world = toM(...(JOINTS[name] as unknown as [number, number, number]))
    if (p) {
      const pw = toM(...(JOINTS[p] as unknown as [number, number, number]))
      bones[i].position.copy(world.sub(pw))
      bones[IDX[p]].add(bones[i])
    } else bones[i].position.copy(world)
  })

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })
  const skinned = new THREE.SkinnedMesh(geo, material)
  skinned.name = 'hridya_body'
  skinned.add(bones[0])
  skinned.bind(new THREE.Skeleton(bones))
  skinned.frustumCulled = false
  skinned.castShadow = false
  skinned.receiveShadow = true

  const face = buildFace(bones[IDX.head])
  const root = new THREE.Group()
  root.name = 'hridya'
  root.add(skinned)

  let blink = 2 + Math.random() * 2
  let smile = 0
  return {
    scene: root,
    clips: buildClips(bones[0].position.clone()),
    scale: 1,
    update: (dt, state) => {
      // Blink every few seconds; smile wider while waving or talking.
      blink -= dt
      const closing = blink < 0.12
      face.eyes.scale.y = closing ? 0.15 : 1
      if (blink < 0) blink = 2.5 + Math.random() * 3
      const target = state === 'wave' || state === 'interact' ? 1 : 0.35
      smile += (target - smile) * (1 - Math.exp(-6 * dt))
      face.mouth.scale.set(0.85 + smile * 0.3, 0.6 + smile * 0.7, 1)
    },
  }
}

/** Glasses, eyes and a smile, parented to the head bone. */
function buildFace(head: THREE.Bone) {
  const headWorld = toM(...(JOINTS.head as unknown as [number, number, number]))
  const local = (x: number, y: number, z: number) => toM(x, y, z).sub(headWorld)
  const frame = new THREE.MeshStandardMaterial({ color: '#4a2c20', roughness: 0.4, metalness: 0.1 })
  const dark = new THREE.MeshStandardMaterial({ color: '#2a1b14', roughness: 0.5 })
  const lip = new THREE.MeshStandardMaterial({ color: '#8f4a44', roughness: 0.6 })

  const eyes = new THREE.Group()
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 12, 10), dark)
    e.position.copy(local(sx * 0.056, 0.735, 0.133))
    e.scale.set(1, 1.2, 0.6)
    eyes.add(e)
  }
  head.add(eyes)

  const glasses = new THREE.Group()
  const ring = new THREE.TorusGeometry(0.031, 0.0042, 8, 28)
  for (const sx of [-1, 1]) {
    const r = new THREE.Mesh(ring, frame)
    r.position.copy(local(sx * 0.052, 0.733, 0.184))
    r.scale.set(1.15, 0.92, 1)
    glasses.add(r)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.14), frame)
    arm.position.copy(local(sx * 0.093, 0.752, 0.118))
    glasses.add(arm)
  }
  const bridge = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0035, 6, 12, Math.PI), frame)
  bridge.position.copy(local(0, 0.742, 0.19))
  glasses.add(bridge)
  head.add(glasses)

  const mouth = new THREE.Group()
  mouth.position.copy(local(-0.008, 0.659, 0.166))
  const arc = Math.PI * 0.62
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0032, 6, 16, arc), lip)
  smile.rotation.z = -Math.PI / 2 - arc / 2
  mouth.add(smile)
  head.add(mouth)
  return { eyes, mouth }
}

// ---------------------------------------------------------------------------------------------------------------
// Clips. Poses are Euler XYZ offsets from the T-pose, per bone. Arms point along ±X at rest, so "down" is a Z
// rotation and "swing forward/back" is an X rotation applied after it.

type Pose = Partial<Record<BoneName, [number, number, number]>>
type Key = { t: number; pose: Pose; hipsY?: number; hipsZ?: number }

const DOWN = 1.28
const REST: Pose = {
  upperArm_L: [0, 0, -DOWN],
  upperArm_R: [0, 0, DOWN],
  foreArm_L: [0, -0.18, 0],
  foreArm_R: [0, 0.18, 0],
}
const withRest = (p: Pose): Pose => ({ ...REST, ...p })

function clip(name: string, duration: number, keys: Key[], hipsRest: THREE.Vector3) {
  const tracks: THREE.KeyframeTrack[] = []
  const names = new Set<BoneName>()
  keys.forEach((k) => Object.keys(k.pose).forEach((b) => names.add(b as BoneName)))
  const times = keys.map((k) => k.t * duration)
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (const b of names) {
    const values: number[] = []
    let last: [number, number, number] = [0, 0, 0]
    for (const k of keys) {
      const r = k.pose[b] ?? last
      last = r
      q.setFromEuler(e.set(r[0], r[1], r[2], 'XYZ'))
      values.push(q.x, q.y, q.z, q.w)
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(`${b}.quaternion`, times, values))
  }
  tracks.push(
    new THREE.VectorKeyframeTrack(
      'hips.position',
      times,
      keys.flatMap((k) => [hipsRest.x, hipsRest.y + (k.hipsY ?? 0), hipsRest.z + (k.hipsZ ?? 0)]),
    ),
  )
  return new THREE.AnimationClip(name, duration, tracks)
}

function buildClips(hipsRest: THREE.Vector3) {
  const idle = clip(
    'Idle',
    4,
    [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const b = Math.sin(t * Math.PI * 2)
      return {
        t,
        hipsY: b * 0.004,
        pose: withRest({
          chest: [b * 0.02, 0, 0],
          head: [-b * 0.015, Math.sin(t * Math.PI * 2) * 0.06, Math.cos(t * Math.PI * 2) * 0.02],
          hips: [0, 0, Math.cos(t * Math.PI * 2) * 0.015],
          upperArm_L: [b * 0.03, 0, -DOWN + b * 0.02],
          upperArm_R: [-b * 0.03, 0, DOWN - b * 0.02],
        }),
      }
    }),
    hipsRest,
  )

  const walkKeys: Key[] = []
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const a = t * Math.PI * 2
    const swing = Math.cos(a) // +1: left leg forward
    const kneeL = Math.max(0, Math.sin(a - Math.PI)) * 0.75 + 0.08 // bends while the left leg swings forward
    const kneeR = Math.max(0, Math.sin(a)) * 0.75 + 0.08
    walkKeys.push({
      t,
      hipsY: Math.abs(Math.sin(a)) * 0.022 - 0.01,
      pose: withRest({
        hips: [0, swing * 0.07, 0],
        spine: [0.04, -swing * 0.05, 0],
        chest: [0, -swing * 0.05, 0],
        head: [-0.03, swing * 0.04, 0],
        thigh_L: [-swing * 0.42, 0, 0],
        thigh_R: [swing * 0.42, 0, 0],
        shin_L: [kneeL, 0, 0],
        shin_R: [kneeR, 0, 0],
        foot_L: [swing * 0.15, 0, 0],
        foot_R: [-swing * 0.15, 0, 0],
        upperArm_L: [swing * 0.38, 0, -DOWN - 0.04],
        upperArm_R: [-swing * 0.38, 0, DOWN + 0.04],
        foreArm_L: [0, -0.3, 0],
        foreArm_R: [0, 0.3, 0],
      }),
    })
  }
  const walk = clip('Walk', 1.05, walkKeys, hipsRest)

  const waveKeys: Key[] = []
  for (let i = 0; i <= 8; i++) {
    const t = i / 8
    const flick = Math.sin(t * Math.PI * 4) // two waves per loop
    waveKeys.push({
      t,
      pose: withRest({
        chest: [0, 0.05, 0.03],
        head: [0.04, 0.05, 0.07],
        upperArm_R: [0, 0.45, -0.45],
        foreArm_R: [0, 0.1, -1.35 + flick * 0.32],
        hand_R: [0, 0, flick * 0.15],
        upperArm_L: [0, 0, -DOWN + 0.03],
      }),
    })
  }
  const wave = clip('Wave', 1.6, waveKeys, hipsRest)

  const talkKeys: Key[] = []
  for (let i = 0; i <= 6; i++) {
    const t = i / 6
    const a = t * Math.PI * 2
    talkKeys.push({
      t,
      pose: withRest({
        head: [Math.sin(a * 2) * 0.05, Math.sin(a) * 0.08, 0.03],
        chest: [Math.sin(a) * 0.02, 0, 0],
        upperArm_R: [-0.25, 0, DOWN - 0.15],
        foreArm_R: [0, 0.75 + Math.sin(a * 1.5) * 0.25, 0],
        upperArm_L: [-0.15, 0, -DOWN + 0.1],
        foreArm_L: [0, -0.55 - Math.sin(a + 1) * 0.15, 0],
      }),
    })
  }
  const talk = clip('Talk', 3, talkKeys, hipsRest)

  const sitPose = withRest({
    thigh_L: [-1.5, 0, 0.04],
    thigh_R: [-1.5, 0, -0.04],
    shin_L: [1.5, 0, 0],
    shin_R: [1.5, 0, 0],
    spine: [0.05, 0, 0],
    upperArm_L: [-0.45, 0, -DOWN + 0.05],
    upperArm_R: [-0.45, 0, DOWN - 0.05],
    foreArm_L: [0, -0.9, 0],
    foreArm_R: [0, 0.9, 0],
  })
  const sit = clip(
    'Sit',
    4,
    [
      { t: 0, pose: sitPose, hipsY: -0.25, hipsZ: -0.06 },
      { t: 0.5, pose: { ...sitPose, head: [0.04, 0.08, 0] }, hipsY: -0.248, hipsZ: -0.06 },
      { t: 1, pose: sitPose, hipsY: -0.25, hipsZ: -0.06 },
    ],
    hipsRest,
  )
  return [idle, walk, wave, talk, sit]
}
