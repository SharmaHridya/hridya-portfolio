import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { runtime } from '../characters/Characters'
import { hridyaRuntime } from '../characters/Hridya'
import { prefersReducedMotion, useLibrary } from '../store'
import { CAMERA, zoneById } from '../world/layout'

// One camera, four behaviours:
//   overview  – the slow establishing orbit behind the welcome card
//   follow    – the elevated three-quarter view that trails the visitor (orbit and zoom stay free)
//   focus     – a close-up on an object while its content is open
//   tween     – GSAP moving between any two of the above
// Commands arrive from the store; the rig keeps the visitor's last follow offset so closing a panel returns
// you to the framing you had.

type Mode = 'overview' | 'follow' | 'focus' | 'tween'

const LOOK_HEIGHT = 0.9

export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const command = useLibrary((s) => s.camera)
  const intro = useLibrary((s) => s.intro)
  const mode = useRef<Mode>('overview')
  const followOffset = useRef(new THREE.Vector3(...CAMERA.followOffset))
  const tween = useRef<gsap.core.Tween | null>(null)

  // Establishing shot.
  useEffect(() => {
    camera.position.set(...CAMERA.overview.position)
    controls.current?.target.set(...CAMERA.overview.target)
    camera.lookAt(...CAMERA.overview.target)
  }, [camera])

  const playerFocus = () => {
    const p = runtime.player?.position
    return p ? new THREE.Vector3(p.x, LOOK_HEIGHT, p.z) : new THREE.Vector3(4.5, LOOK_HEIGHT, 4.5)
  }

  /** Moves camera and target together. `end` is re-evaluated each frame so a moving visitor stays framed. */
  const flyTo = (end: () => { position: THREE.Vector3; target: THREE.Vector3 }, duration: number, after: Mode) => {
    const c = controls.current
    if (!c) return
    tween.current?.kill()
    const fromPos = camera.position.clone()
    const fromTarget = c.target.clone()
    mode.current = 'tween'
    c.enabled = false
    c.autoRotate = false
    const quick = prefersReducedMotion() || duration === 0
    const apply = (k: number) => {
      const e = end()
      camera.position.lerpVectors(fromPos, e.position, k)
      c.target.lerpVectors(fromTarget, e.target, k)
    }
    if (quick) {
      apply(1)
      mode.current = after
      c.enabled = true
      return
    }
    const proxy = { k: 0 }
    tween.current = gsap.to(proxy, {
      k: 1,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => apply(proxy.k),
      onComplete: () => {
        mode.current = after
        c.enabled = true
      },
    })
  }

  useEffect(() => {
    const c = controls.current
    if (!c) return
    switch (command.kind) {
      case 'overview':
        mode.current = 'overview'
        break
      case 'explore':
      case 'reset':
        followOffset.current.set(...CAMERA.followOffset)
        flyTo(() => {
          const t = playerFocus()
          return { position: t.clone().add(followOffset.current), target: t }
        }, command.kind === 'explore' ? 1.8 : 1.1, 'follow')
        break
      case 'follow':
        flyTo(() => {
          const t = playerFocus()
          return { position: t.clone().add(followOffset.current), target: t }
        }, 1.1, 'follow')
        break
      case 'greet': {
        // A close two-shot over the visitor's shoulder, so Hridya's face and wave are in view.
        const h = hridyaRuntime.walker?.position
        const p = runtime.player?.position
        if (!h || !p) break
        if (mode.current === 'follow') followOffset.current.copy(camera.position).sub(c.target)
        const mid = new THREE.Vector3().addVectors(h, p).multiplyScalar(0.5)
        const dir = new THREE.Vector3().subVectors(h, p).setY(0).normalize()
        // Of the two sides, sit on the one nearer the default camera so the room stays behind her.
        let side = new THREE.Vector3(-dir.z, 0, dir.x)
        if (side.x + side.z < 0) side = side.negate()
        const target = mid.clone().add(dir.clone().multiplyScalar(0.25)).setY(1.15)
        const position = mid.clone().add(side.multiplyScalar(1.9)).add(dir.clone().multiplyScalar(-1.9)).setY(2.05)
        flyTo(() => ({ position, target }), 1.4, 'focus')
        break
      }
      case 'focus': {
        if (!command.zone) break
        if (mode.current === 'follow') followOffset.current.copy(camera.position).sub(c.target)
        const v = zoneById(command.zone).view
        const position = new THREE.Vector3(...v.position)
        const target = new THREE.Vector3(...v.target)
        flyTo(() => ({ position, target }), 1.3, 'focus')
        break
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command.nonce])

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    c.autoRotate = mode.current === 'overview' && intro && !prefersReducedMotion()
    if (mode.current === 'follow' && runtime.player) {
      const desired = playerFocus()
      const k = 1 - Math.exp(-4 * Math.min(dt, 0.1))
      const next = c.target.clone().lerp(desired, k)
      const delta = next.clone().sub(c.target)
      camera.position.add(delta)
      c.target.copy(next)
    }
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={2}
      maxDistance={CAMERA.maxDistance}
      minPolarAngle={0.25}
      maxPolarAngle={1.45}
      autoRotateSpeed={0.35}
      rotateSpeed={0.6}
      zoomSpeed={0.8}
    />
  )
}
