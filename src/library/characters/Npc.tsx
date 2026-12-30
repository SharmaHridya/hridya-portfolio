import { useAnimations } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { preloadModel, useModel } from '../world/model'
import { prefersReducedMotion, roomInView } from '../store'
import { gently } from '../world/gently'
import { SMALL } from '../small'
import { roomProbe } from '../world/roomProbe'
import { usePosedBones } from './usePosedBones'

// The library's regulars. The Researcher (white) and the Reader (black) play each other at the chess table; the Elder
// reads at the long table, the Student browses the shelves and the Lounger has tea on the sofa.
// Both chess clips are the same 24 s game (Nf3, Nc6, Ng1, Nb8) read off one clock, so the turns always line up.
// Each rig carries a `piece` bone; the real knight on the board follows it. They glance up when the visitor comes close.

type Regular = {
  url: string
  clip: string
  pos: [number, number, number] // seat centre on the floor
  yaw: number // 0 faces the entrance (+Z)
  near: number // metres at which they notice the visitor
  notice: number // how far they turn toward the visitor, 0..1
  piece?: string // the knight they move, by its node name in world.glb
  /** Turns up once everything else is in place, so the opening never waits for them. */
  later?: boolean
}

const REGULARS: Regular[] = [
  { url: '/models/characters/reader.glb', clip: 'chess', pos: [-5.3, 0, 3.1], yaw: Math.PI, near: 1.9, notice: 0.6, piece: 'piece_knight_black_02001' },
  { url: '/models/characters/researcher.glb', clip: 'chess', pos: [-5.3, 0, 1.3], yaw: 0, near: 1.9, notice: 0.4, piece: 'piece_knight_white_02001' },
  { url: '/models/characters/elder.glb', clip: 'read', pos: [0.77, 0, 0.5], yaw: -1.6, near: 2.3, notice: 0.75, later: true },
  { url: '/models/characters/student.glb', clip: 'browse', pos: [4.04, 0, -4.14], yaw: -Math.PI / 2, near: 2.1, notice: 0.75, later: true },
  { url: '/models/characters/lounger.glb', clip: 'lounge', pos: [-4.82, 0, -4.2], yaw: 0, near: 2.4, notice: 0.75, later: true },
]

function Npc({ url, clip, pos, yaw, near, notice, piece, later }: Regular) {
  const { scene, animations } = useModel(url)
  const { gl, scene: world, camera } = useThree()
  const root = useRef<THREE.Group>(null)
  const { actions, mixer } = useAnimations(animations, root)
  const weight = useRef(0)
  const here = useRef(!later)
  const still = useMemo(prefersReducedMotion, [])
  const hold = useMemo(() => scene.getObjectByName('piece') ?? null, [scene])
  const knight = useRef<THREE.Object3D | null>(null)
  const head = useMemo(() => scene.getObjectByName('head') ?? null, [scene])
  // Eyes, lids and brows go back to their modelled (open, level) position while looking at the visitor.
  const face = useMemo(
    () =>
      ['eye_L', 'eye_R', 'lid_L', 'lid_R'].flatMap((n) => {
        const bone = scene.getObjectByName(n)
        return bone ? [{ bone, rest: bone.quaternion.clone() }] : []
      }),
    [scene],
  )

  const keepPose = usePosedBones(useMemo(() => [head, ...face.map((f) => f.bone)], [head, face]))

  // Lit by the room itself: one cube capture where they sit.
  useEffect(() => {
    const dress = (light: THREE.Texture) =>
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh
        if (!mesh.isMesh) return
        mesh.castShadow = false
        mesh.raycast = () => {}
        mesh.frustumCulled = false // the seated pose sits outside the standing bounds
        const m = mesh.material as THREE.MeshStandardMaterial
        m.envMap = light
        m.envMapIntensity = 2.2
        m.needsUpdate = true
      })
    if (later) {
      dress(roomProbe(gl, world))
      let wanted = true
      void gently(gl, camera, world, scene, () => wanted).then(() => wanted && (here.current = true))
      return () => void (wanted = false)
    }
    const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const cam = new THREE.CubeCamera(0.05, 60, rt)
    cam.position.set(pos[0] + Math.sin(yaw) * 0.5, 1.25, pos[2] + Math.cos(yaw) * 0.5)
    if (root.current) root.current.visible = false
    cam.update(gl, world)
    if (root.current) root.current.visible = true
    dress(rt.texture)
    return () => rt.dispose()
  }, [gl, camera, world, scene, pos, yaw, later])

  useEffect(() => {
    const a = actions[clip]
    if (!a) return
    a.reset().play()
    a.paused = true // time is set from the shared clock below
    return () => void a.stop()
  }, [actions, clip])

  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), want: new THREE.Quaternion(), e: new THREE.Euler() }), [])
  useFrame(({ clock }, dt) => {
    if (root.current && !(root.current.visible = here.current && roomInView(camera.position.z))) return
    const a = actions[clip]
    if (a) {
      a.time = still ? 0 : clock.elapsedTime % a.getClip().duration
      mixer.update(0)
    }
    if (piece) knight.current ??= world.getObjectByName(piece) ?? null
    if (hold && knight.current?.parent) {
      hold.getWorldPosition(tmp.p)
      knight.current.position.copy(knight.current.parent.worldToLocal(tmp.p))
    }
    if (!head) return
    head.getWorldPosition(tmp.p)
    const dx = camera.position.x - tmp.p.x
    const dz = camera.position.z - tmp.p.z
    const dy = camera.position.y - tmp.p.y - 0.08
    const flat = Math.hypot(dx, dz)
    let turn = Math.atan2(dx, dz) - yaw
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const sees = flat < near && Math.abs(turn) < 1.75 // not when the visitor is behind them
    weight.current = THREE.MathUtils.damp(weight.current, sees ? notice : 0, 2.4, dt)
    const w = weight.current
    if (w < 0.01) return
    keepPose()
    tmp.want.setFromEuler(tmp.e.set(THREE.MathUtils.clamp(-Math.atan2(dy, flat), -0.4, 0.3), yaw + THREE.MathUtils.clamp(turn, -0.95, 0.95), 0, 'YXZ'))
    head.getWorldQuaternion(tmp.q).slerp(tmp.want, w)
    head.parent!.getWorldQuaternion(tmp.pq)
    head.quaternion.copy(tmp.pq.invert().multiply(tmp.q))
    for (const f of face) f.bone.quaternion.slerp(f.rest, w)
  })

  return (
    <group ref={root} position={pos} rotation={[0, yaw, 0]}>
      <primitive object={scene} />
    </group>
  )
}

/** `later`: those who come in once the library itself is up. */
export function Regulars({ later = false }: { later?: boolean }) {
  return (
    <>
      {REGULARS.map((r) => ({ ...r, later: SMALL || r.later })).filter((r) => !!r.later === later).map((r) => (
        <Suspense key={r.url} fallback={null}>
          <Npc {...r} />
        </Suspense>
      ))}
    </>
  )
}

if (!SMALL) REGULARS.forEach((r) => !r.later && preloadModel(r.url))
