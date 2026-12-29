import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { hear, listen, rehearse } from './sound'

/** The visitor's ears: tells the sound where the camera is. */
export function Ears() {
  useEffect(listen, [])
  // The sounds are worked out ahead, one per idle moment, so that the first press has nothing to wait for.
  const arrived = useLibrary((s) => s.arrived)
  useEffect(() => {
    if (!arrived) return
    let t = 0
    const next = () => rehearse() && (t = window.setTimeout(next, 60))
    t = window.setTimeout(next, 400)
    return () => window.clearTimeout(t)
  }, [arrived])
  const f = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, clock }) => {
    camera.getWorldDirection(f)
    hear(camera.position.x, camera.position.y, camera.position.z, f.x, f.z, clock.elapsedTime)
  })
  return null
}
