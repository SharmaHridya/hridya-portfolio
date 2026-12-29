import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'

/** For turning bones by hand on top of a playing animation. The mixer only writes a bone when its animated value has
 *  changed, so on a held pose yesterday's adjustment would still be there and the next would pile on top of it: a head
 *  that suddenly drops to the chest. This puts the bones back to their animated pose before each frame's animation runs.
 *  Call the returned function after the animation and before adjusting them. */
export function usePosedBones(bones: (THREE.Object3D | null)[]) {
  const kept = useMemo(() => bones.flatMap((bone) => (bone ? [{ bone, pose: new THREE.Quaternion(), turned: false }] : [])), [bones])
  useFrame(() => {
    for (const k of kept) {
      if (k.turned) k.bone.quaternion.copy(k.pose)
      k.turned = false
    }
  }, -1) // ahead of the animation mixers
  return () => {
    for (const k of kept) {
      k.pose.copy(k.bone.quaternion)
      k.turned = true
    }
  }
}
