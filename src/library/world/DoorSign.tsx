import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { profile } from '../../data/profile'
import { SERIF } from './primitives'

/** The library's name on the board over the door, gilded and catching the lamplight. */
const [W, H] = [1024, 128]
const FONT = `600 84px ${SERIF}`

export function DoorSign() {
  const [texture, letter] = useMemo(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H })
    const g = canvas.getContext('2d')!
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    const draw = () => {
      g.clearRect(0, 0, W, H)
      g.font = FONT
      g.letterSpacing = '10px'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#e8a75a'
      g.fillText(profile.library.toUpperCase(), W / 2 + 5, H / 2 + 4)
      t.needsUpdate = true
    }
    return [t, draw]
  }, [])
  useEffect(() => {
    letter()
    void document.fonts.load(FONT).then(letter)
  }, [letter])
  return (
    <mesh position={[0, 3.9, 6.512]} raycast={() => null}>
      <planeGeometry args={[2.72, 0.34]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </mesh>
  )
}
