import { useMemo } from 'react'
import * as THREE from 'three'
import { speaking } from '../../data/speaking'
import { usePrint } from './bookPages'
import { roundedBoxGeo } from './primitives'
import { LAYOUT } from './worldLayout'

// Four plain prints on the achievement wall, one for each entry in data/speaking.ts: a colour, a shape and a word. They
// hang exactly where the world build had its picture frames, which are taken down (see World.tsx).

type Ctx = CanvasRenderingContext2D
const TITLE = '"Fraunces Variable", "EB Garamond Variable", Georgia, serif'
const CREAM = '#f4e6c8'
const PX = 1000 // to a metre
const BORDER = 0.108 // the old frames' width, all round the picture

type Print = { frame: string; word: string; ground: string; ink?: string; draw: (g: Ctx, w: number, h: number) => void }

const disc = (g: Ctx, x: number, y: number, r: number, from = 0, to = Math.PI * 2) => {
  g.beginPath()
  g.arc(x, y, r, from, to)
}

const PRINTS: Record<string, Print> = {
  // Two sides, and the ground between them.
  debate: {
    frame: 'ach_frame_0_pic',
    word: 'Debate',
    ground: '#2f5143',
    draw(g, w, h) {
      const [r, y] = [w * 0.25, h * 0.38]
      const bubble = (x: number, s: 1 | -1, colour: string) => {
        g.fillStyle = colour
        disc(g, x, y, r)
        g.fill()
        g.beginPath()
        g.moveTo(x - s * r * 0.86, y + r * 0.42)
        g.lineTo(x - s * r * 0.98, y + r * 1.32)
        g.lineTo(x - s * r * 0.1, y + r * 0.9)
        g.fill()
      }
      bubble(w * 0.385, 1, CREAM)
      bubble(w * 0.615, -1, '#d2694a')
      g.save()
      disc(g, w * 0.385, y, r)
      g.clip()
      g.fillStyle = '#e5b25a'
      disc(g, w * 0.615, y, r)
      g.fill()
      g.restore()
    },
  },
  // The world, in a wreath.
  mun: {
    frame: 'ach_frame_1_pic',
    word: 'Model UN',
    ground: '#2d4668',
    draw(g, w, h) {
      const [x, y, r] = [w / 2, h * 0.4, h * 0.22]
      g.strokeStyle = CREAM
      g.lineWidth = 9
      disc(g, x, y, r)
      g.stroke()
      g.lineWidth = 6
      for (const k of [0.45, 0]) {
        g.beginPath()
        g.ellipse(x, y, Math.max(0.01, r * k), r, 0, 0, Math.PI * 2)
        g.stroke()
      }
      for (const k of [-0.5, 0, 0.5]) {
        const half = r * Math.sqrt(1 - k * k)
        g.beginPath()
        g.moveTo(x - half, y + k * r)
        g.lineTo(x + half, y + k * r)
        g.stroke()
      }
      g.fillStyle = '#e5b25a'
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const a = Math.PI / 2 + s * (0.42 + i * 0.32)
          for (const out of [1.27, 1.5]) {
            g.save()
            g.translate(x + Math.cos(a) * r * out, y + Math.sin(a) * r * out)
            g.rotate(a + s * (Math.PI / 2 + (out > 1.4 ? -0.5 : 0.5)))
            g.beginPath()
            g.ellipse(0, 0, r * 0.17, r * 0.065, 0, 0, Math.PI * 2)
            g.fill()
            g.restore()
          }
        }
    },
  },
  // Half a turn.
  '180dc': {
    frame: 'ach_frame_2_pic',
    word: '180° Consulting',
    ground: '#d9a548',
    ink: '#5a211b',
    draw(g, w, h) {
      const [x, y] = [w / 2, h * 0.5]
      const rings = ['#7c2f28', CREAM, '#2f5143', '#d9a548']
      rings.forEach((colour, i) => {
        g.fillStyle = colour
        disc(g, x, y, w * (0.35 - i * 0.085), Math.PI, 0)
        g.fill()
      })
      g.fillStyle = '#7c2f28'
      g.fillRect(w * 0.12, y + 12, w * 0.76, 9)
      disc(g, x, y - w * 0.02, w * 0.045)
      g.fill()
    },
  },
  // An idea going up, and a screen to show it on.
  pitch: {
    frame: 'ach_frame_3_pic',
    word: 'Pitch',
    ground: '#a94a33',
    draw(g, w, h) {
      const base = h * 0.66
      ;[0.16, 0.27, 0.4, 0.52].forEach((k, i) => {
        g.fillStyle = i === 3 ? '#e5b25a' : CREAM
        g.fillRect(w * (0.27 + i * 0.12), base - h * k, w * 0.095, h * k)
      })
      g.fillStyle = CREAM
      g.fillRect(w * 0.22, base + 12, w * 0.56, 8)
    },
  },
}

export function WallPictures() {
  return (
    <group name="wall_pictures">
      {speaking.map((s) => PRINTS[s.id] && <Hung key={s.id} print={PRINTS[s.id]} />)}
    </group>
  )
}

function Hung({ print }: { print: Print }) {
  const at = LAYOUT.pictures.find((p) => p.name === print.frame)!
  const [w, h] = [at.size[0] + BORDER * 2, at.size[1] + BORDER * 2]
  const map = usePrint(Math.round(w * PX), Math.round(h * PX), true, (g, pw, ph) => {
    g.fillStyle = print.ground
    g.fillRect(0, 0, pw, ph)
    print.draw(g, pw, ph)
    g.fillStyle = print.ink ?? CREAM
    g.textAlign = 'center'
    g.font = `600 ${Math.min(76, pw * 0.105)}px ${TITLE}`
    g.fillText(print.word, pw / 2, ph * 0.87)
    // The grain of the paper.
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,240,210,0.05)' : 'rgba(30,14,6,0.05)'
      g.fillRect(Math.random() * pw, Math.random() * ph, 2 + Math.random() * 3, 2)
    }
  })
  const edge = useMemo(() => roundedBoxGeo(w, h, 0.022, 0.004), [w, h])
  return (
    <group position={[at.centre[0], at.centre[1], 4.968]} rotation={[0, Math.PI, 0]}>
      <mesh geometry={edge} raycast={() => null}>
        <meshBasicMaterial color="#4a2a1a" />
      </mesh>
      {/* Lit as the wall is, from its lamps. */}
      <mesh position-z={0.0116} raycast={() => null}>
        <planeGeometry args={[w - 0.018, h - 0.018]} />
        <meshBasicMaterial map={map} color={new THREE.Color('#e6cbb0')} />
      </mesh>
    </group>
  )
}
