import { useAnimations } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion, useLibrary } from '../store'
import { preloadModel, useModel } from '../world/model'
import { inLine, prepare } from '../world/prepare'
import { roomLight } from '../world/roomLight'

// The library's regulars. The Researcher (white) and the Reader (black) play each other at the chess table; the Elder reads at
// the long table, the Student browses the shelves and the Lounger has tea on the sofa. All glance up when the visitor comes near.
// The chess clips are the same 24 s game (Nf3, Nc6, Ng1, Nb8) read off one clock, so the turns always line up.
// Each rig carries a `piece` bone; the real knight on the board follows it.

type Regular = {
  url: string
  clip: string
  pos: [number, number, number] // seat centre on the floor
  yaw: number // 0 faces the entrance (+Z)
  near: number // metres at which they notice the visitor
  notice: number // how far they turn toward the visitor, 0..1
  piece?: string // the knight they move, by its node name in world.glb
  light?: [number, number, number] // where the room's light is sampled, when a lamp stands right in front of them
}

const REGULARS: Regular[] = [
  { url: '/models/characters/reader.glb', clip: 'chess', pos: [-5.3, 0, 3.1], yaw: Math.PI, near: 1.9, notice: 0.6, piece: 'piece_knight_black_02001' },
  { url: '/models/characters/researcher.glb', clip: 'chess', pos: [-5.3, 0, 1.3], yaw: 0, near: 1.9, notice: 0.4, piece: 'piece_knight_white_02001' },
]

/** They come in once the room itself is ready, one at a time, so the first view never waits for them. */
const NEWCOMERS: Regular[] = [
  { url: '/models/characters/elder.glb', clip: 'read', pos: [0.77, 0, 0.5], yaw: -1.6, near: 2.3, notice: 0.75, light: [0.7, 1.4, 1.5] },
  { url: '/models/characters/student.glb', clip: 'browse', pos: [4.04, 0, -4.14], yaw: -Math.PI / 2, near: 2.1, notice: 0.75, light: [1.2, 1.6, -0.8] },
  { url: '/models/characters/lounger.glb', clip: 'lounge', pos: [-4.2, 0, -4.2], yaw: 0, near: 2.4, notice: 0.75 },
]

function Npc({ url, clip, pos, yaw, near, notice, piece, light, onReady }: Regular & { onReady?: () => void }) {
  const { scene, animations } = useModel(url)
  const { gl, scene: world, camera } = useThree()
  const root = useRef<THREE.Group>(null)
  const { actions, mixer } = useAnimations(animations, root)
  const weight = useRef(0)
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

  // Lit by the room itself: one picture of it, taken where they sit. They are there once it is ready.
  useLayoutEffect(() => {
    root.current!.visible = false
  }, [])
  useEffect(() => {
    let rt: THREE.WebGLCubeRenderTarget | null = null
    const off = inLine(async (on) => {
      rt = await roomLight(gl, world, light ?? [pos[0] + Math.sin(yaw) * 0.5, 1.25, pos[2] + Math.cos(yaw) * 0.5], 128, root.current, on)
      if (!rt || !root.current) return
      const at = new THREE.Vector3(pos[0], 0.85, pos[2])
      scene.updateWorldMatrix(true, true)
      const texture = rt.texture
      scene.traverse((o) => {
        const mesh = o as THREE.SkinnedMesh
        if (!mesh.isMesh) return
        mesh.castShadow = false
        mesh.raycast = () => {}
        // The seated pose sits outside the standing bounds: a roomy ball around where they are does better.
        mesh.boundingSphere = new THREE.Sphere(at.clone(), 1.35).applyMatrix4(mesh.matrixWorld.clone().invert())
        const m = mesh.material as THREE.MeshStandardMaterial
        m.envMap = texture
        m.envMapIntensity = 2.2
        m.needsUpdate = true
      })
      await prepare(gl, world, root.current, on)
      if (!on()) return
      root.current.visible = true
      onReady?.()
    })
    return () => {
      off()
      rt?.dispose()
    }
  }, [gl, world, scene, pos, yaw, light, onReady])

  useEffect(() => {
    const a = actions[clip]
    if (!a) return
    a.reset().play()
    a.paused = true // time is set from the shared clock below
    return () => void a.stop()
  }, [actions, clip])

  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), want: new THREE.Quaternion(), e: new THREE.Euler() }), [])
  useFrame(({ clock }, dt) => {
    if (!onStage()) return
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

/** Nobody moves while the visitor cannot see them. */
const onStage = () => useLibrary.getState().entry !== 'outside'

export function Regulars({ onReady, onSettled }: { onReady: () => void; onSettled: () => void }) {
  // Each arrival costs a moment's work, so never while the visitor is walking in.
  const calm = useLibrary((s) => s.navReady && s.entry !== 'entering')
  const [arrived, setArrived] = useState(0)
  useEffect(() => NEWCOMERS.forEach((r) => preloadModel(r.url)), [])
  useEffect(() => {
    if (!calm || arrived >= NEWCOMERS.length) return
    setArrived(arrived + 1)
  }, [calm, arrived])
  return (
    <>
      {REGULARS.map((r, i) => (
        <Npc key={r.url} {...r} onReady={i === REGULARS.length - 1 ? onReady : undefined} />
      ))}
      {NEWCOMERS.slice(0, arrived).map((r, i) => (
        <Suspense key={r.url} fallback={null}>
          <Npc {...r} onReady={i === NEWCOMERS.length - 1 ? onSettled : undefined} />
        </Suspense>
      ))}
    </>
  )
}

export const preloadRegulars = () => REGULARS.forEach((r) => preloadModel(r.url))
