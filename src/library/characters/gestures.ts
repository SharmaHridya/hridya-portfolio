import * as THREE from 'three'

// What Hridya does with herself between sentences: a sip of tea, a push at her glasses, a hand towards the line in the
// book that the visitor is looking at. Her recorded clips only carry the breathing and the waving. These are worked out
// on top of them, frame by frame: where each wrist should be and which way the palm faces, with the arm bent to suit.

type V3 = [number, number, number]
const V = (p: V3) => new THREE.Vector3(...p)

/** The things on the desk that she handles (world/DeskSet.tsx), placed from the middle of the desk's top. */
export const deskThings = {
  origin: new THREE.Vector3(4.5, 1.05, 2.7),
  saucer: new THREE.Vector3(-0.355, 0, -0.35),
  cupRest: new THREE.Vector3(-0.355, 0.0055, -0.35),
  /** Standing on its saucer, its handle is towards her, in line with her arm. */
  cupTurn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.39),
  cup: null as THREE.Object3D | null,
  held: false,
}

/** Where an arm should be. Positions and directions are in the room's axes: x to her left, z towards the visitor. */
type Arm = {
  /** How far to follow this rather than the clip, 0 to 1. */
  w: number
  /** Where the middle finger's tip goes, and how far that is from the wrist. */
  tip: V3
  long?: number
  fingers: V3
  palm: V3
  /** How bent the fingers are: all of them, and the first on its own. */
  curl?: number
  index?: number
  thumb?: number
  elbow?: V3
}
export type Pose = { R?: Arm; L?: Arm; nod?: number; turn?: number; tilt?: number; lean?: number; /** How much she looks at the visitor, 0 to 1. */ eyes?: number; sip?: Sip }
/** Her tea: how far her hand has gone to the cup, closed on its handle, lifted it to her face and tipped it, all 0 to 1. */
type Sip = { w: number; grip: number; up: number; drink: number; held: boolean }

const clamp = THREE.MathUtils.clamp
const ease = (x: number) => x * x * (3 - 2 * x)
/** Up between a and b, and down again between c and d. */
const over = (t: number, a: number, b: number, c: number, d: number) => ease(clamp((t - a) / (b - a), 0, 1)) * (1 - ease(clamp((t - c) / (d - c), 0, 1)))
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

export type Gesture = { seconds: number; pose: (t: number) => Pose }

const CUP = deskThings.origin.clone().add(deskThings.cupRest)
/** The middle of the cup's handle, and the near edge of its rim, from the middle of its foot (world/DeskSet.tsx). */
export const HANDLE = new THREE.Vector3(0, 0.031, -0.047)
const RIM = new THREE.Vector3(0, 0.053, -0.035)
/** Her lower lip, from her head's own bone. */
const LIP = new THREE.Vector3(0.003, 0.008, 0.108)

export const GESTURES = {
  /** This is the book, those are the pages: help yourself. */
  offer: {
    seconds: 3.4,
    pose(t) {
      const w = over(t, 0, 0.8, 2.5, 3.4)
      const open = Math.sin(clamp((t - 0.7) / 1.8, 0, 1) * Math.PI) * 0.05
      const arm = (s: 1 | -1): Arm => ({ w, tip: [4.5 + s * (0.25 + open), 1.25, 2.42], fingers: [s * (0.3 + open * 4), 0.1, 0.9], palm: [-s * 0.55, 0.8, 0.1], curl: 0.28, thumb: 0.1, elbow: [s * 0.7, -0.7, -0.2] })
      return { R: arm(-1), L: arm(1), lean: 0.1 * w, nod: 0.24 * over(t, 0.5, 1, 1.7, 2.4), eyes: 1 - 0.7 * over(t, 0.5, 1, 1.7, 2.4) }
    },
  },
  glasses: {
    seconds: 2.5,
    pose(t) {
      const w = over(t, 0, 0.75, 1.5, 2.5)
      const push = over(t, 0.8, 1.05, 1.15, 1.4)
      return { R: { w, tip: [4.42 + push * 0.004, 1.385 + push * 0.012, 2.175], long: 0.12, fingers: [0.42, 0.88, -0.1], palm: [0.55, -0.1, -0.83], curl: 0.75, index: 0.3, thumb: 0.4, elbow: [-0.6, -1, 0.3] }, nod: 0.1 * w - 0.09 * push, tilt: -0.05 * w }
    },
  },
  hair: {
    seconds: 2.9,
    pose(t) {
      const w = over(t, 0, 0.8, 2, 2.9)
      const k = ease(clamp((t - 0.8) / 1.1, 0, 1))
      return { L: { w, tip: mix([4.575, 1.43, 2.17], [4.605, 1.34, 2.04], k), long: 0.13, fingers: [-0.3, 0.92, -0.22], palm: [-0.85, 0, -0.5], curl: 0.4, elbow: [1, -0.5, -0.5] }, tilt: 0.12 * w, turn: -0.1 * w, eyes: 1 - 0.35 * w }
    },
  },
  sip: {
    seconds: 6.4,
    pose(t) {
      const w = over(t, 0, 0.9, 5.3, 6.4)
      const up = over(t, 1.2, 2.4, 3.9, 5)
      const drink = over(t, 2.4, 2.9, 3.4, 3.9)
      const look = over(t, 0.1, 0.7, 1.1, 1.8)
      return { sip: { w, up, drink, grip: over(t, 0.7, 1.1, 5.1, 5.6), held: t > 1.05 && t < 5.1 }, lean: 0.16 * w * (1 - up), nod: 0.16 * look + 0.06 * up - 0.16 * drink, turn: -0.22 * look, eyes: 1 - 0.7 * look - 0.5 * drink }
    },
  },
  /** Listening, chin on her knuckles. */
  chin: {
    seconds: 5.6,
    pose(t) {
      const w = over(t, 0, 1, 4.6, 5.6)
      return { L: { w, tip: [4.525, 1.262, 2.185], long: 0.075, fingers: [-0.72, 0.5, -0.1], palm: [0.1, -0.35, -0.9], curl: 1.25, thumb: 0.6, elbow: [0.25, -1, 0.8] }, tilt: 0.13 * w, lean: 0.09 * w, nod: 0.04 * w + 0.05 * Math.sin(t * 2.1) * w }
    },
  },
  shrug: {
    seconds: 2.5,
    pose(t) {
      const w = over(t, 0, 0.6, 1.5, 2.5)
      const arm = (s: 1 | -1): Arm => ({ w, tip: [4.5 + s * 0.36, 1.2 + 0.02 * Math.sin(t * 3), 2.34], fingers: [s * 0.7, 0.32, 0.62], palm: [-s * 0.2, 0.95, -0.1], curl: 0.3, thumb: 0, elbow: [s * 0.5, -1, 0.1] })
      return { R: arm(-1), L: arm(1), tilt: 0.14 * w, nod: -0.05 * w }
    },
  },
  /** Someone behind her has dropped a book. */
  look: {
    seconds: 3,
    pose(t) {
      const w = over(t, 0, 0.7, 1.7, 2.6)
      return { turn: -0.85 * w, tilt: -0.05 * w, nod: -0.02 * w, eyes: 1 - w }
    },
  },
  nod: { seconds: 1.1, pose: (t) => ({ nod: 0.15 * Math.max(0, Math.sin((t / 1.1) * Math.PI * 2)) + 0.07 * Math.max(0, -Math.sin((t / 1.1) * Math.PI * 2)) }) },
} satisfies Record<string, Gesture>
export type GestureName = keyof typeof GESTURES

/** A hand towards a line in the book: the left page with her right, the right page with her left. */
export function pointAt(line: THREE.Vector3, w: number): Pose {
  const s = line.x < 4.5 ? -1 : 1
  const from = V([4.5 + s * 0.17, 1.2, 2.1])
  const d = line.clone().setY(line.y + 0.05).sub(from).normalize()
  const tip = line.clone().setY(line.y + 0.075).addScaledVector(d, -0.02)
  const arm: Arm = { w, tip: tip.toArray() as V3, long: 0.16, fingers: d.toArray() as V3, palm: [-s * 0.35, -0.94, 0], curl: 1.15, index: 0.08, thumb: 0.7, elbow: [s * 0.8, -0.6, -0.3] }
  return { [s < 0 ? 'R' : 'L']: arm, lean: 0.15 * w, nod: 0.1 * w, turn: s * 0.12 * w, eyes: 1 - 0.45 * w }
}

/** Where the handle lies on that finger, from its middle joint. */
const PAD = new THREE.Vector3(0.009, 0.011, -0.002)
/** How far her first finger bends round the cup's handle. */
const INDEX = 0.75
const FINGERS = ['f0', 'f1', 'f2', 'f3', 'f4'] as const

/** Her skeleton, and the working out. */
export function createRig(scene: THREE.Object3D) {
  const bone = (n: string) => scene.getObjectByName(n) as THREE.Bone
  const rest = new Map<string, THREE.Quaternion>()
  scene.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh
    if (!mesh.isSkinnedMesh) return
    const world = new Map(mesh.skeleton.bones.map((b, i) => [b.name, new THREE.Quaternion().setFromRotationMatrix(mesh.skeleton.boneInverses[i].clone().invert())]))
    for (const b of mesh.skeleton.bones) {
      const up = b.parent && world.get(b.parent.name)
      if (up) rest.set(b.name, up.clone().invert().multiply(world.get(b.name)!))
    }
  })
  const arms = (['L', 'R'] as const).map((s) => ({
    side: s,
    upper: bone(`upperArm_${s}`),
    fore: bone(`foreArm_${s}`),
    hand: bone(`hand_${s}`),
    fingers: FINGERS.flatMap((f, i) => ['a', 'b'].map((p) => ({ bone: bone(f.replace(/(\d)/, `$1${p}`) + `_${s}`), finger: i, end: p === 'b' }))),
  }))
  const [spine, chest, head] = [bone('spine'), bone('chest'), bone('head')]
  const moved = [spine, chest, head, ...arms.flatMap((a) => [a.upper, a.fore, a.hand, ...a.fingers.map((f) => f.bone)])]

  const [S, E, H, G, d, pole, x, y, z] = Array.from({ length: 9 }, () => new THREE.Vector3())
  const [q, q2, was, want] = Array.from({ length: 4 }, () => new THREE.Quaternion())
  const m = new THREE.Matrix4()
  const X = new THREE.Vector3(1, 0, 0)
  const Z = new THREE.Vector3(0, 0, 1)

  /** Turns a bone by a rotation given in the room's axes. */
  const turn = (b: THREE.Object3D, by: THREE.Quaternion) => {
    b.parent!.getWorldQuaternion(q2)
    b.quaternion.premultiply(q2.clone().invert().multiply(by).multiply(q2))
    b.updateWorldMatrix(false, true)
  }

  function reach(a: (typeof arms)[number], arm: Arm) {
    const w = clamp(arm.w, 0, 1)
    if (w < 0.001) return
    a.upper.getWorldPosition(S)
    a.fore.getWorldPosition(E)
    a.hand.getWorldPosition(H)
    a.hand.getWorldQuaternion(was)
    const [upper, fore] = [S.distanceTo(E), E.distanceTo(H)]
    y.set(...arm.fingers).normalize()
    // From the clip's own wrist to this one, and never further than her arm is long.
    G.set(...arm.tip).addScaledVector(y, -(arm.long ?? 0.14))
    G.lerpVectors(H, G, w)
    d.subVectors(G, S)
    const far = clamp(d.length(), Math.abs(upper - fore) + 0.01, (upper + fore) * 0.998)
    d.normalize()
    G.copy(S).addScaledVector(d, far)
    // The elbow swings from where it was towards where this gesture wants it.
    pole.subVectors(E, S).normalize()
    if (arm.elbow) pole.lerp(x.set(...arm.elbow).normalize(), w)
    pole.addScaledVector(d, -pole.dot(d)).normalize()
    const cos = clamp((upper * upper + far * far - fore * fore) / (2 * upper * far), -1, 1)
    const elbow = z.copy(S).addScaledVector(d, cos * upper).addScaledVector(pole, Math.sqrt(1 - cos * cos) * upper).clone()
    turn(a.upper, q.setFromUnitVectors(x.subVectors(E, S).normalize(), z.subVectors(elbow, S).normalize()))
    a.fore.getWorldPosition(E)
    a.hand.getWorldPosition(H)
    turn(a.fore, q.setFromUnitVectors(x.subVectors(H, E).normalize(), z.subVectors(G, E).normalize()))
    // The hand: fingers along y, the back of it along z.
    z.set(...arm.palm).negate()
    z.addScaledVector(y, -z.dot(y)).normalize()
    x.crossVectors(y, z)
    want.setFromRotationMatrix(m.makeBasis(x, y, z))
    a.fore.getWorldQuaternion(q)
    was.slerp(want, w)
    a.hand.quaternion.copy(q.invert().multiply(was))
    for (const f of a.fingers) {
      const bend = f.finger === 4 ? (arm.thumb ?? 0.3) : f.finger === 0 ? (arm.index ?? arm.curl ?? 0.3) : (arm.curl ?? 0.3) * (1 + f.finger * 0.06)
      const straight = rest.get(f.bone.name)
      if (!straight) continue
      if (f.finger === 4) q.setFromAxisAngle(Z, (a.side === 'L' ? 1 : -1) * bend * 0.5)
      else q.setFromAxisAngle(X, -bend)
      f.bone.quaternion.slerp(q2.copy(straight).multiply(q), w)
    }
    a.hand.updateWorldMatrix(false, true)
  }

  const Y = new THREE.Vector3(0, 1, 0)
  const cupAt = new THREE.Vector3()
  const cupTurn = new THREE.Quaternion()
  const [slip, lip, pinch, v] = Array.from({ length: 4 }, () => new THREE.Vector3())
  const [facing, tip, spin] = Array.from({ length: 3 }, () => new THREE.Quaternion())
  const right = arms[1]
  const [first, second] = right.fingers.filter((f) => f.finger === 0).map((f) => f.bone)
  let holding = false

  /** Her right hand to the cup's handle, and with it to her lips: her first finger goes through it, her thumb rests on top. */
  function sip({ w, grip, up, drink }: Sip) {
    // Where the cup should be: on its saucer, then before her face, then with its rim at her lip.
    head.updateWorldMatrix(true, false)
    lip.copy(LIP).applyMatrix4(head.matrixWorld)
    v.set(0, 0, 1).transformDirection(head.matrixWorld)
    facing.setFromAxisAngle(Y, Math.atan2(v.x, v.z))
    tip.setFromAxisAngle(X, -0.5 * drink).premultiply(facing)
    lip.sub(v.copy(RIM).applyQuaternion(tip)).add(v.set(0, -0.03, 0.05).multiplyScalar(1 - drink).applyQuaternion(facing))
    cupAt.copy(CUP).lerp(lip, up)
    cupAt.y += Math.sin(up * Math.PI) * 0.02
    const fingers = mix([-0.35, -0.4, 0.85], [0.78, 0.5 + drink * 0.1, 0.32], up)
    const palm = mix([0.92, 0, 0.38], [0.38, 0.05, -0.92], up)
    // Its handle turns with her hand.
    cupTurn.setFromAxisAngle(Y, Math.atan2(fingers[0], fingers[2])).premultiply(facing.invert()).premultiply(tip)
    // Back from the handle to her wrist.
    y.set(...fingers).normalize()
    z.set(...palm).negate()
    z.addScaledVector(y, -z.dot(y)).normalize()
    x.crossVectors(y, z)
    want.setFromRotationMatrix(m.makeBasis(x, y, z))
    pinch.copy(second.position).applyQuaternion(q.copy(rest.get(first.name)!).multiply(q2.setFromAxisAngle(X, -INDEX))).add(first.position).add(PAD)
    v.copy(HANDLE).applyQuaternion(cupTurn).add(cupAt).sub(d.copy(pinch).applyQuaternion(want))
    const curl = 0.35 + grip * 0.95
    reach(right, { w, tip: v.toArray() as V3, long: 0, fingers, palm, curl, index: 0.2 + grip * (INDEX - 0.2), thumb: 0.1 + grip * 0.5, elbow: mix([-0.6, -0.1, -0.8], [-0.7, -1, 0.1], up) })
  }

  return {
    moved,
    head,
    /** Before the arms: her back, which carries them. */
    lean(by: number) {
      if (Math.abs(by) < 0.001) return
      for (const b of [spine, chest]) turn(b, q.setFromAxisAngle(X, by / 2))
    },
    arms(pose: Pose) {
      for (const a of arms) {
        const arm = pose[a.side]
        if (arm) reach(a, arm)
      }
      if (pose.sip) sip(pose.sip)
    },
    /** The cup goes where her hand goes for as long as she has hold of it, and back to its saucer after. */
    carry(held: boolean, dt: number) {
      const cup = deskThings.cup
      if (!cup?.parent) return
      cup.parent.updateWorldMatrix(true, false)
      if (held) {
        // Hung from her finger, wherever that has got to; anything it was off by when she took it is made up at once.
        right.hand.updateWorldMatrix(true, false)
        v.copy(pinch).applyMatrix4(right.hand.matrixWorld).sub(d.copy(HANDLE).applyQuaternion(cupTurn))
        cup.parent.worldToLocal(v)
        if (!holding) slip.subVectors(cup.position, v)
        slip.multiplyScalar(Math.exp(-9 * dt))
        cup.position.addVectors(v, slip)
        cup.quaternion.slerp(spin.copy(cup.parent.getWorldQuaternion(q).invert()).multiply(cupTurn), 1 - Math.exp(-20 * dt))
      } else {
        const k = 1 - Math.exp(-14 * dt)
        cup.position.lerp(deskThings.cupRest, k)
        cup.quaternion.slerp(deskThings.cupTurn, k)
      }
      holding = deskThings.held = held
    },
  }
}
