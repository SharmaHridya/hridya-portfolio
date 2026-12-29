import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { usePrint } from './bookPages'
import { HAND } from './primitives'

// The nine scraps of paper pinned over the study desk: reminders, a doodle or two, nothing anyone needs to know.

type Ctx = CanvasRenderingContext2D
const INK = '#2f3a55'
const RED = '#a5392b'

/** As the world build pinned them: y, z, how far each hangs askew, and how tall it is (they are all 0.2 wide). */
const NOTES = [
  [2.025, -6.001, 0.0218, 0.2],
  [1.993, -6.407, 0.059, 0.15],
  [1.987, -6.72, 0.0418, 0.2],
  [1.712, -6.012, -0.029, 0.15],
  [1.737, -6.4, 0.054, 0.2],
  [1.724, -6.726, -0.0934, 0.15],
  [1.472, -5.996, -0.0868, 0.2],
  [1.45, -6.417, 0.0006, 0.15],
  [1.455, -6.8, 0.013, 0.2],
] as const
const CELL = 400

const words = (g: Ctx, lines: string[], y: number, px: number, lead = px * 0.86) => {
  g.font = `700 ${px}px ${HAND}`
  lines.forEach((l, i) => g.fillText(l, CELL / 2, y + i * lead))
}
const line = (g: Ctx, d: string, colour = INK, width = 7) => {
  g.strokeStyle = colour
  g.lineWidth = width
  g.stroke(new Path2D(d))
}

/** Each is drawn from the top left of its paper; the pin is at 200, 80 on a tall one and 200, 30 on a wide one. */
const SCRIBBLES: ((g: Ctx) => void)[] = [
  (g) => {
    words(g, ['it works.', 'don’t', 'touch it.'], 170, 88)
    line(g, 'M95 352Q200 338 312 350', RED)
  },
  (g) => words(g, ['drink water', '(not coffee)'], 130, 78),
  (g) => {
    // noughts and crosses, abandoned
    line(g, 'M150 130L146 350M250 128L254 352M70 205L332 200M72 280L330 284')
    line(g, 'M85 145L125 185M125 145L85 185M180 222L222 262M222 222L180 262', RED)
    line(g, 'M320 165a22 22 0 1 0-44 0a22 22 0 1 0 44 0M130 318a22 22 0 1 0-44 0a22 22 0 1 0 44 0')
  },
  (g) => {
    words(g, ['missing ; on', 'line 47'], 130, 82)
    line(g, 'M118 236Q200 250 286 232', RED)
  },
  (g) => {
    // a cat, asleep on the job
    line(g, 'M80 300C70 210 120 170 200 172S330 215 322 300C318 345 90 345 80 300Z')
    line(g, 'M112 200L104 142 152 178M250 178L300 142 292 202')
    line(g, 'M135 252q16 14 32 0M232 252q16 14 32 0M192 278l8 8 8-8M200 286v10')
    g.fillStyle = INK
    words(g, ['z z z'], 128, 56)
  },
  (g) => words(g, ['ask why', '(twice)'], 135, 92),
  (g) => {
    // downhill, one step at a time
    line(g, 'M55 130C100 330 170 345 215 335S310 250 350 130')
    line(g, 'M82 205l30 58M118 272l38 42M164 318l34 14', RED)
    g.fillStyle = INK
    words(g, ['you are here'], 385, 54)
  },
  (g) => words(g, ['TODO:', 'finish TODO'], 130, 80),
  (g) => {
    // a knight
    line(g, 'M130 345H280M146 345C146 290 190 270 186 230L140 246 122 220 176 152 182 122 210 146C270 160 282 240 262 345')
    line(g, 'M190 180h2', INK, 12)
    g.fillStyle = RED
    words(g, ['your move'], 392, 52)
  },
]
const TINTS = ['#f6ecd2', '#f3e3b4', '#f1ead9', '#efe6d3', '#f6ecd2', '#f3e3b4', '#f1ead9', '#f6ecd2', '#efe6d3']

function print(g: Ctx) {
  g.textAlign = 'center'
  g.textBaseline = 'alphabetic'
  g.lineCap = g.lineJoin = 'round'
  SCRIBBLES.forEach((scribble, i) => {
    g.save()
    g.translate((i % 3) * CELL, Math.floor(i / 3) * CELL)
    g.beginPath()
    g.rect(0, 0, CELL, CELL)
    g.clip()
    g.fillStyle = TINTS[i]
    g.fillRect(0, 0, CELL, CELL)
    g.fillStyle = INK
    scribble(g)
    g.restore()
  })
}

export function CorkNotes() {
  const map = usePrint(CELL * 3, CELL * 3, true, print)
  // One sheet of geometry for all nine.
  const geometry = useMemo(() => {
    const at: number[] = []
    const uv: number[] = []
    const index: number[] = []
    NOTES.forEach(([y, z, askew, h], i) => {
      const [cos, sin] = [Math.cos(askew), Math.sin(askew)]
      for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 0]]) {
        const up = (b - 0.5) * h
        const along = (0.5 - a) * 0.2 // seen from the room, z runs right to left
        at.push(-2.3073, y + up * cos - along * sin, z + up * sin + along * cos)
        uv.push(((i % 3) + a) / 3, 1 - (Math.floor(i / 3) + (1 - b) * (h / 0.2)) / 3)
      }
      const n = i * 4
      index.push(n, n + 3, n + 1, n + 1, n + 3, n + 2)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} raycast={() => null}>
      {/* The room's light is baked into what the build made; this is how it falls on the board. */}
      <meshBasicMaterial map={map} color="#e3c1a4" />
    </mesh>
  )
}
