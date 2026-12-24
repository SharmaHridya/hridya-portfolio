import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { hear, listen } from './sound'

/** The visitor's ears: tells the sound where the camera is. */
export function Ears() {
  useEffect(listen, [])
  const f = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ camera, clock }) => {
    camera.getWorldDirection(f)
    hear(camera.position.x, camera.position.y, camera.position.z, f.x, f.z, clock.elapsedTime)
  })
  return null
}
