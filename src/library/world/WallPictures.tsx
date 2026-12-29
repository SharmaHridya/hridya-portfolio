import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { speaking, type SpeakingEntry } from '../../data/speaking'
import { SANS, SERIF, useCanvasTexture } from './primitives'
import { LAYOUT } from './worldLayout'

// The four frames on the achievement wall, hung with the four entries in data/speaking.ts: the photo or film still where
// there is one, otherwise the entry set in type.

const INK = '#2c2a26'
const FRAME_FOR: Record<string, string> = { debate: 'ach_frame_0_pic', mun: 'ach_frame_1_pic', '180dc': 'ach_frame_2_pic', pitch: 'ach_frame_3_pic' }

export function WallPictures() {
  return (
    <group name="wall_pictures">
      {speaking.map((s) => {
        const frame = LAYOUT.pictures.find((p) => p.name === FRAME_FOR[s.id])
        if (!frame) return null
        const src = s.media?.type === 'image' ? s.media.src : s.media?.poster
        return (
          <group key={s.id} position={[frame.centre[0], frame.centre[1], frame.centre[2] - 0.006]} rotation={[0, Math.PI, 0]}>
            {src ? <Photo src={src} size={frame.size} /> : <Print entry={s} size={frame.size} />}
          </group>
        )
      })}
    </group>
  )
}

const Plane = ({ map, size }: { map: THREE.Texture; size: [number, number] }) => (
  <mesh>
    <planeGeometry args={size} />
    <meshBasicMaterial map={map} color="#d8cfc0" />
  </mesh>
)

/** Fills the frame, cropping the longer side, like `object-fit: cover`. */
function Photo({ src, size }: { src: string; size: [number, number] }) {
  const map = useTexture(src, (t) => {
    const image = t.image as { width: number; height: number }
    const want = size[0] / size[1]
    const have = image.width / image.height
    t.repeat.set(Math.min(1, want / have), Math.min(1, have / want))
    t.offset.set((1 - t.repeat.x) / 2, (1 - t.repeat.y) / 2)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    t.needsUpdate = true
  })
  return <Plane map={map} size={size} />
}

function Print({ entry, size }: { entry: SpeakingEntry; size: [number, number] }) {
  const map = useCanvasTexture(
    560,
    Math.round((560 * size[1]) / size[0]),
    (ctx, w, h) => {
      ctx.fillStyle = '#f4ead6'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#b9693f'
      ctx.fillRect(48, 56, 56, 6)
      ctx.font = `500 22px ${SANS}`
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(entry.kind, 48, 112)
      ctx.fillStyle = INK
      ctx.font = `600 66px ${SERIF}`
      let y = 210
      let line = ''
      for (const word of entry.title.split(' ')) {
        const next = line ? `${line} ${word}` : word
        if (line && ctx.measureText(next).width > w - 96) {
          ctx.fillText(line, 48, y)
          y += 68
          line = word
        } else line = next
      }
      ctx.fillText(line, 48, y)
      ctx.fillStyle = '#6b6457'
      ctx.font = `400 24px ${SANS}`
      ctx.fillText(entry.org, 48, h - 56)
    },
    [entry.id],
  )
  return <Plane map={map} size={size} />
}
