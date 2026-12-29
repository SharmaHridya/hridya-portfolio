// Her name as a finger would write it: one line per stroke, in the order the hand makes them. Each letter sits in a box
// with its baseline at y 100, its tallest strokes at 8 and its tail at 134. A stroke is one or more smooth runs of
// points; where one run ends and the next begins the finger turns a corner.

type P = [number, number]
type Letter = { w: number; strokes: P[][][] }

const LETTERS: Record<string, Letter> = {
  H: {
    w: 52,
    strokes: [[[[8, 10], [7, 40], [5, 72], [4, 101]]], [[[48, 8], [47, 40], [46, 72], [47, 101]]], [[[5, 58], [25, 54], [47, 53]]]],
  },
  S: { w: 46, strokes: [[[[43, 22], [30, 9], [12, 13], [6, 31], [20, 48], [38, 62], [42, 82], [28, 100], [4, 93]]]] },
  h: {
    w: 38,
    strokes: [[[[5, 8], [5, 55], [4, 100]], [[4, 100], [7, 74], [16, 57], [27, 54], [33, 66], [33, 84], [37, 101]]]],
  },
  r: { w: 29, strokes: [[[[4, 53], [5, 78], [4, 100]], [[4, 100], [8, 74], [17, 57], [29, 55]]]] },
  i: { w: 9, strokes: [[[[5, 53], [4, 78], [7, 100]]], [[[6, 27], [6.6, 28]]]] },
  d: {
    w: 40,
    strokes: [[[[34, 60], [22, 52], [8, 60], [4, 79], [11, 98], [24, 96], [33, 82], [36, 62]], [[36, 62], [38, 8]], [[38, 8], [36, 50], [36, 82], [41, 101]]]],
  },
  y: { w: 38, strokes: [[[[4, 53], [6, 76], [15, 91], [27, 86], [34, 70], [36, 53]], [[36, 53], [35, 86], [30, 118], [17, 133], [3, 124]]]] },
  a: { w: 40, strokes: [[[[34, 60], [22, 52], [8, 60], [4, 79], [11, 98], [24, 96], [33, 80], [35, 57]], [[35, 57], [35, 82], [41, 101]]]] },
  m: {
    w: 60,
    strokes: [[[[4, 53], [5, 78], [4, 100]], [[4, 100], [7, 74], [15, 57], [24, 56], [28, 70], [28, 100]], [[28, 100], [32, 73], [40, 57], [50, 56], [54, 70], [54, 86], [58, 101]]]],
  },
}

const GAP = 15
const SPACE = 30
const width = (word: string) => [...word].reduce((x, c) => x + LETTERS[c].w + GAP, -GAP)

/** Points along a smooth curve through `p`, close enough together to be joined with straight lines. */
function smooth(p: P[]): P[] {
  const out: P[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]]
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2))
    for (let k = 0; k < n; k++) {
      const t = k / n
      const at = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)
      out.push([at(0), at(1)])
    }
  }
  out.push(p[p.length - 1])
  return out
}

export type Writing = {
  /** Every stroke's points, end to end: x, y in pixels. */
  points: Float32Array
  /** Per stroke: first point, number of points, when it starts and how long it takes (both 0..1 of the whole). */
  strokes: Float32Array
  /** How wide the finger is, in pixels. */
  finger: number
  /** Where the last line's letters stand. */
  foot: number
  /** Where the writing ends, for whatever is set beneath it. */
  bottom: number
}

/** Sets `lines` in the middle of a `w` by `h` window. */
export function write(lines: string[], w: number, h: number): Writing {
  const words = lines.map((l) => l.split(' '))
  const widths = words.map((ws) => ws.reduce((x, word) => x + width(word) + SPACE, -SPACE))
  const pitch = 138
  const tall = 100 + pitch * (lines.length - 1)
  const s = Math.min((w * (lines.length > 1 ? 0.78 : 0.66)) / Math.max(...widths), (h * 0.36) / tall)
  const top = h * 0.45 - (tall / 2) * s
  const points: number[] = []
  const strokes: number[] = []
  const lift = 9 // the finger's way through the air between strokes, as if it were this much writing
  let at = 0
  words.forEach((ws, row) => {
    let x = (w - widths[row] * s) / 2
    for (const word of ws) {
      for (const c of word) {
        for (const runs of LETTERS[c].strokes) {
          const first = points.length / 2
          let length = 0
          runs.flatMap(smooth).forEach(([px, py], i) => {
            // A slight forward lean, and no two letters sitting quite level.
            const X = x + (px + (100 - py) * 0.09) * s
            const Y = top + (py + row * pitch + Math.sin(x * 0.9) * 1.6) * s
            if (i) length += Math.hypot(X - points[points.length - 2], Y - points[points.length - 1]) / s
            points.push(X, Y)
          })
          length = 18 + length * 0.85
          strokes.push(first, points.length / 2 - first, at, length)
          at += length + lift
        }
        x += (LETTERS[c].w + GAP) * s
      }
      x += (SPACE - GAP) * s
    }
  })
  for (let i = 0; i < strokes.length; i += 4) {
    strokes[i + 2] /= at
    strokes[i + 3] /= at
  }
  return { points: new Float32Array(points), strokes: new Float32Array(strokes), finger: 13.5 * s, foot: top + tall * s, bottom: top + (tall + 54) * s }
}
