import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { deskThings } from '../characters/gestures'
import { prefersReducedMotion, useLibrary } from '../store'
import { usePrint } from './bookPages'
import { blossom, ivyLeaf, rods, sequence, type Rod } from './forge'
import { BOOK_TURN, bookScale, bookSpot, PAGE, paperAt, TILT, TOP } from './openBook'
import { flat, part, pools, turned, type V3 } from './making'
import { HAND, roundedBoxGeo, SERIF } from './primitives'
import { roomProbe } from './roomProbe'

// What lies on the front desk: a tooled leather blotter with the visitors' book open on it, ink and a pen, her tea,
// a name plate, a few returned books and some flowers. The desk, its lamp and its bell are the world build's own.

type Ctx = CanvasRenderingContext2D
const TITLE = '"Fraunces Variable", "EB Garamond Variable", Georgia, serif'
const nothing = () => null

/* ------------------------------------------------------------------------------------------------ Shapes and colours */

/** Everything on the desk that stays put, by what it is made of. Positions are from the middle of the desk's top. */
function things() {
  const matte: THREE.BufferGeometry[] = []
  const shiny: THREE.BufferGeometry[] = []
  const brass: THREE.BufferGeometry[] = []
  const BRASS = '#d9a24e'

  // A line of brass let into the desk, all the way round.
  const [w, d, z0] = [2.62, 0.73, -0.06]
  for (const s of [-1, 1]) {
    brass.push(part(flat(w, 0.006), BRASS, [0.1, 0.0006, z0 + (s * d) / 2]))
    brass.push(part(flat(0.006, d), BRASS, [0.1 + (s * w) / 2, 0.0006, z0]))
  }
  // Corners for the blotter.
  const corner = new THREE.BufferGeometry()
  corner.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0.062, 0.062, 0, 0], 3))
  corner.computeVertexNormals()
  ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, z], i) => brass.push(part(corner, BRASS, [x * 0.442, 0.0062, 0.035 + z * 0.247], [0, -i * (Math.PI / 2), 0])))

  // The name plate: a slip of walnut. Its brass face is printed, below.
  matte.push(part(roundedBoxGeo(0.29, 0.012, 0.06, 0.004), '#5d2f19', [-0.62, 0.006, -0.24], [0, 0.26, 0]))
  matte.push(part(roundedBoxGeo(0.278, 0.066, 0.012, 0.004).clone().rotateX(-0.3), '#7a4425', [-0.62, 0.042, -0.24], [0, 0.26, 0]))

  // Returned books, with a ribbon round them.
  const cloth = ['#8c3a34', '#d3a44c', '#3f6259']
  let y = 0
  cloth.forEach((colour, i) => {
    const [bw, bh, bd] = [0.215 - i * 0.012, 0.03 + (i % 2) * 0.008, 0.155 - i * 0.008]
    const at: V3 = [-0.93 + i * 0.006, y + bh / 2, -0.03]
    const turn: V3 = [0, 0.3 + [0, -0.16, 0.1][i], 0]
    const board = roundedBoxGeo(bw, 0.004, bd, 0.0018)
    const up = new THREE.Vector3(0, 1, 0)
    const move = (x: number, dy: number, z: number): V3 => new THREE.Vector3(x, 0, z).applyAxisAngle(up, turn[1]).add(new THREE.Vector3(at[0], at[1] + dy, at[2])).toArray()
    matte.push(part(board, colour, move(0, bh / 2 - 0.002, 0), turn), part(board, colour, move(0, -bh / 2 + 0.002, 0), turn))
    matte.push(part(roundedBoxGeo(bw, bh, 0.006, 0.003), colour, move(0, 0, bd / 2 - 0.003), turn))
    matte.push(part(new THREE.BoxGeometry(bw - 0.012, bh - 0.008, bd - 0.012), '#ecdcb9', move(0, 0, -0.002), turn))
    for (const x of [-0.32, 0.32]) brass.push(part(new THREE.BoxGeometry(0.003, bh - 0.002, 0.0006), BRASS, move(x * bw, 0, bd / 2 + 0.0003), turn))
    y += bh
  })
  // The date stamp on top of them.
  matte.push(part(new THREE.BoxGeometry(0.05, 0.014, 0.024), '#2b2320', [-0.92, y + 0.007, -0.02], [0, 0.6, 0]))
  shiny.push(part(turned([[0, 0], [0.007, 0], [0.006, 0.014], [0.011, 0.034], [0.012, 0.044], [0.007, 0.054], [0, 0.055]], 20), '#7d2a22', [-0.92, y + 0.014, -0.02]))

  // Ink, and its stopper beside it.
  shiny.push(part(turned([[0, 0], [0.03, 0], [0.033, 0.004], [0.033, 0.024], [0.028, 0.033], [0.013, 0.037], [0.013, 0.045], [0.0165, 0.046], [0.0165, 0.05], [0.011, 0.05], [0.011, 0.04], [0, 0.04]]), '#1d2c52', [0.335, 0, -0.27]))
  brass.push(part(turned([[0, 0], [0.017, 0], [0.017, 0.007], [0.006, 0.012], [0.007, 0.018], [0, 0.021]], 20), BRASS, [0.392, 0, -0.235]))
  // The pen, laid across the blotter's edge.
  const pen: V3 = [0, 2.05, Math.PI / 2]
  shiny.push(part(turned([[0, -0.052], [0.0042, -0.05], [0.0062, 0], [0.0062, 0.05], [0.0045, 0.062], [0, 0.063]], 16), '#5a1f22', [0.385, 0.012, 0.07], pen))
  brass.push(part(turned([[0, -0.076], [0.0012, -0.072], [0.0036, -0.056], [0.0042, -0.05]], 12), '#f0cf86', [0.385, 0.012, 0.07], pen))
  brass.push(part(turned([[0.0068, 0.002], [0.0068, 0.007]], 16), BRASS, [0.385, 0.012, 0.07], pen))

  // The saucer; the cup is hers to pick up.
  shiny.push(part(turned([[0, 0.002], [0.026, 0.002], [0.03, 0.0045], [0.056, 0.012], [0.057, 0.0135], [0.031, 0.007], [0, 0.0055]]), '#f3e7d1', deskThings.saucer.toArray() as V3))
  brass.push(part(turned([[0.0555, 0.0131], [0.0576, 0.0141], [0.0572, 0.0128]]), BRASS, deskThings.saucer.toArray() as V3))

  // A vase of whatever was in flower.
  const vase: V3 = [-0.86, 0, -0.32]
  shiny.push(part(turned([[0, 0], [0.034, 0], [0.036, 0.004], [0.052, 0.04], [0.05, 0.068], [0.024, 0.104], [0.021, 0.124], [0.03, 0.137], [0.026, 0.136], [0.017, 0.124], [0.017, 0.1], [0, 0.09]]), '#d9e0d2', vase))
  const random = sequence(11)
  const stems: Rod[] = []
  const [flower, leaf] = [blossom(), ivyLeaf()]
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4
    const out = 0.03 + 0.085 * Math.sqrt((i + 0.4) / 13)
    const tip = new THREE.Vector3(vase[0] + Math.cos(a) * out, 0.31 - out * 0.95 + random() * 0.03, vase[2] + Math.sin(a) * out)
    const foot = new THREE.Vector3(vase[0], 0.12, vase[2])
    stems.push({ pts: [foot, foot.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.022, 0)), tip], r: 0.0016 })
    const [tx, tz] = [Math.sin(a) * 0.75, -Math.cos(a) * 0.75]
    if (i % 4 === 3) {
      for (let k = 0; k < 3; k++) matte.push(part(leaf, '#5d7d4e', [tip.x, tip.y - k * 0.024, tip.z], [0.5, a + k * 2, 0.6], [0.045, 0.045, 0.045]))
      continue
    }
    const size = 0.048 + random() * 0.018
    const colour = ['#f4e4cf', '#e79c8a', '#c9574f', '#f0c477'][i % 4]
    // Three rings of petals, each smaller and more upright.
    for (let k = 0; k < 3; k++) {
      const s = size * (1 - k * 0.27)
      matte.push(part(flower, colour, [tip.x, tip.y + k * 0.005, tip.z], [-Math.PI / 2 + tx, k * 0.6, tz], [s, s, s]))
    }
    matte.push(part(new THREE.SphereGeometry(size * 0.13, 8, 6), '#d9a441', [tip.x, tip.y + 0.012, tip.z]))
    matte.push(part(leaf, '#5d7d4e', [vase[0] + Math.cos(a) * out * 0.6, 0.2, vase[2] + Math.sin(a) * out * 0.6], [0.4, a, 0.9], [0.042, 0.042, 0.042]))
  }
  matte.push(part(rods(stems, 5), '#5a7347', [0, 0, 0]))

  // A magnifying glass, for the small print.
  brass.push(part(new THREE.TorusGeometry(0.036, 0.0038, 10, 40), BRASS, [0.56, 0.0045, 0.17], [Math.PI / 2, 0, 0]))
  matte.push(part(turned([[0, 0], [0.005, 0.002], [0.0072, 0.05], [0.005, 0.08], [0, 0.081]], 14), '#3a2016', [0.593, 0.0065, 0.187], [Math.PI / 2, 0, -1.08]))

  return { matte: mergeGeometries(matte), shiny: mergeGeometries(shiny), brass: mergeGeometries(brass) }
}

/** Her cup, standing at the origin, with its handle towards her. */
function cupShape() {
  const G = '#f3e7d1'
  return mergeGeometries([
    part(turned([[0, 0.002], [0.017, 0.002], [0.018, 0], [0.02, 0.003], [0.032, 0.022], [0.0365, 0.05], [0.0372, 0.055], [0.0355, 0.054], [0.031, 0.025], [0.018, 0.006], [0, 0.005]]), G, [0, 0, 0]),
    part(turned([[0.0366, 0.0465], [0.0376, 0.0556], [0.0352, 0.055]]), '#cf9a4a', [0, 0, 0]),
    part(new THREE.TorusGeometry(0.0145, 0.0027, 8, 24, Math.PI * 1.3), G, [0, 0.031, -0.044], [0, Math.PI / 2, -Math.PI * 0.65]),
    part(new THREE.CircleGeometry(0.0335, 28), '#8a4a1e', [0, 0.0455, 0], [-Math.PI / 2, 0, 0]),
  ])
}

/** The two pages and the block of leaves beneath them. */
function bookShape() {
  const N = 18
  const pages = { pos: [] as number[], uv: [] as number[], index: [] as number[] }
  const leaves = { pos: [] as number[], uv: [] as number[], index: [] as number[] }
  const D = PAGE.d / 2
  for (const side of [-1, 1]) {
    const base = pages.pos.length / 3
    for (let i = 0; i <= N; i++) {
      const u = (i / N) ** 1.6 // finer by the fold, where it curves
      for (const v of [0, 1]) {
        pages.pos.push(side * u * PAGE.w, paperAt(u), v ? D : -D)
        pages.uv.push(0.5 + side * u * 0.5, 1 - v)
      }
      if (i === N) break
      const a = base + i * 2
      if (side > 0) pages.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
      else pages.index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
    }
    // Head, foot and fore-edge.
    for (const z of [D, -D]) {
      const from = leaves.pos.length / 3
      for (let i = 0; i <= N; i++) {
        const u = (i / N) ** 1.6
        const flare = 0.0025
        leaves.pos.push(side * u * PAGE.w, paperAt(u), z, side * u * (PAGE.w + flare), 0, z + Math.sign(z) * flare)
        leaves.uv.push(0.5, paperAt(u) / PAGE.thick, 0.5, 0)
        if (i === N) break
        const a = from + i * 2
        if (side * z > 0) leaves.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
        else leaves.index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1)
      }
    }
    const from = leaves.pos.length / 3
    const [x, h] = [side * PAGE.w, paperAt(1)]
    leaves.pos.push(x, h, D, x, h, -D, x + side * 0.0025, 0, D + 0.0025, x + side * 0.0025, 0, -D - 0.0025)
    leaves.uv.push(0.5, h / PAGE.thick, 0.5, h / PAGE.thick, 0.5, 0, 0.5, 0)
    if (side > 0) leaves.index.push(from, from + 2, from + 1, from + 1, from + 2, from + 3)
    else leaves.index.push(from, from + 1, from + 2, from + 1, from + 3, from + 2)
  }
  const [paper, block] = [pages, leaves].map((s) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(s.uv, 2))
    g.setIndex(s.index)
    g.computeVertexNormals()
    return g
  })
  // Cloth boards, and a ribbon that has slipped out over the edge.
  const R = '#a5392b'
  const boards = mergeGeometries([
    part(roundedBoxGeo(PAGE.w * 2 + 0.024, 0.0042, PAGE.d + 0.018, 0.002), '#6e1f26', [0, -0.0016, 0]),
    part(new THREE.BoxGeometry(0.0075, 0.0012, PAGE.d * 0.98), R, [0.006, paperAt(0.03) + 0.0004, 0.004], [0, 0.012, 0]),
    part(new THREE.BoxGeometry(0.0075, 0.0012, 0.046), R, [0.0095, paperAt(0.03) - 0.0065, D + 0.021], [0.4, 0.14, 0]),
  ])
  // The book rest: a board with a lip to hold the book, on two wedges.
  const W = PAGE.w + 0.03
  const wood = '#74401f'
  const wedge = (x: number) => {
    const s = new THREE.Shape([new THREE.Vector2(D + 0.012, 0), new THREE.Vector2(-D, 0), new THREE.Vector2(-D, -PAGE.d * Math.tan(TILT) * 0.97)])
    return part(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }).rotateY(-Math.PI / 2), wood, [x, -0.012, 0])
  }
  const rest = mergeGeometries([
    part(roundedBoxGeo(W * 2, 0.009, PAGE.d + 0.036, 0.003), wood, [0, -0.0085, 0.004]),
    part(roundedBoxGeo(W * 2, 0.021, 0.011, 0.004), '#8a5029', [0, 0, D + 0.0185]),
    wedge(-W + 0.03),
    wedge(W - 0.018),
  ])
  return { paper, block, boards: mergeGeometries([boards, rest]) }
}

/* ------------------------------------------------------------------------------------------------------ What is printed */

const PAGES = { w: 1408, h: 1056 }
function printPages(g: Ctx, w: number, h: number) {
  g.fillStyle = '#f6ecd3'
  g.fillRect(0, 0, w, h)
  // Foxed at the edges, and shaded where the paper turns down into the fold.
  const across = g.createLinearGradient(0, 0, w, 0)
  for (const [at, a] of [[0, 0.2], [0.07, 0.04], [0.3, 0], [0.43, 0.05], [0.485, 0.26], [0.5, 0.62], [0.515, 0.24], [0.56, 0.03], [0.7, 0], [0.93, 0.05], [1, 0.22]]) across.addColorStop(at, `rgba(126,82,34,${a})`)
  g.fillStyle = across
  g.fillRect(0, 0, w, h)
  const down = g.createLinearGradient(0, 0, 0, h)
  for (const [at, a] of [[0, 0.16], [0.08, 0], [0.9, 0], [1, 0.18]]) down.addColorStop(at, `rgba(126,82,34,${a})`)
  g.fillStyle = down
  g.fillRect(0, 0, w, h)
  for (const side of [0, 1]) {
    g.save()
    g.translate((side * w) / 2, 0)
    const pw = w / 2
    // A double rule with turned corners, as in an old ledger.
    const [x0, x1] = side ? [64, pw - 40] : [40, pw - 64]
    const [y0, y1] = [44, h - 44]
    g.strokeStyle = 'rgba(150,58,44,0.62)'
    g.lineWidth = 4
    g.strokeRect(x0, y0, x1 - x0, y1 - y0)
    g.lineWidth = 1.5
    g.strokeRect(x0 + 10, y0 + 10, x1 - x0 - 20, y1 - y0 - 20)
    g.fillStyle = '#f6ecd3'
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) {
      g.save()
      g.translate(x, y)
      g.scale(sx, sy)
      g.fillRect(-6, -6, 46, 46)
      g.lineWidth = 3
      g.beginPath()
      g.arc(4, 4, 38, 0, Math.PI / 2)
      g.stroke()
      g.beginPath()
      g.arc(14, 14, 6, 0, Math.PI * 2)
      g.stroke()
      g.restore()
    }
    g.textAlign = 'center'
    g.fillStyle = '#9a3d2e'
    g.font = `600 50px ${TITLE}`
    g.fillText(side ? 'Library' : 'Hridya’s', (x0 + x1) / 2, 116)
    g.restore()
  }
}

function printEdges(g: Ctx, w: number, h: number) {
  g.fillStyle = '#e6d3aa'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 4) {
    g.fillStyle = `rgba(110,74,34,${0.12 + 0.3 * ((y * 7) % 5) * 0.2})`
    g.fillRect(0, y, w, 1.6)
  }
}

/** Green leather, tooled in gilt, worn where wrists have rested. */
function printBlotter(g: Ctx, w: number, h: number) {
  g.fillStyle = '#2d5145'
  g.fillRect(0, 0, w, h)
  const random = sequence(5)
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = random() > 0.5 ? 'rgba(255,236,190,0.035)' : 'rgba(8,16,12,0.07)'
    g.beginPath()
    g.ellipse(random() * w, random() * h, 1 + random() * 3.4, 1 + random() * 2.2, random() * 3, 0, 7)
    g.fill()
  }
  const worn = g.createRadialGradient(w / 2, h * 0.55, 20, w / 2, h * 0.55, w * 0.55)
  worn.addColorStop(0, 'rgba(226,190,120,0.16)')
  worn.addColorStop(1, 'rgba(6,14,10,0.34)')
  g.fillStyle = worn
  g.fillRect(0, 0, w, h)
  // The shade of the book rest.
  g.save()
  g.shadowColor = 'rgba(4,10,7,0.95)'
  g.shadowBlur = 46
  g.fillStyle = 'rgba(4,10,7,0.6)'
  g.fillRect(w * 0.2, h * 0.17, w * 0.6, h * 0.72)
  g.restore()
  g.strokeStyle = '#d2a354'
  g.lineWidth = 5
  g.strokeRect(24, 24, w - 48, h - 48)
  g.lineWidth = 2
  g.strokeRect(62, 62, w - 124, h - 124)
  // A running vine between the two rules.
  const step = 36
  const run = (length: number, place: (s: number) => void) => {
    const n = Math.round(length / step)
    for (let i = 0; i < n; i++) {
      g.save()
      place(((i + 0.5) * length) / n)
      g.beginPath()
      g.moveTo(-step / 2, 0)
      g.bezierCurveTo(-step / 4, i % 2 ? 11 : -11, step / 4, i % 2 ? 11 : -11, step / 2, 0)
      g.stroke()
      g.fillStyle = '#d2a354'
      g.beginPath()
      g.ellipse(0, i % 2 ? -5 : 5, 6, 3, i % 2 ? 0.6 : -0.6, 0, 7)
      g.fill()
      g.restore()
    }
  }
  const m = 43
  for (const y of [m, h - m]) run(w - 2 * m, (s) => g.translate(m + s, y))
  for (const x of [m, w - m]) run(h - 2 * m, (s) => (g.translate(x, m + s), g.rotate(Math.PI / 2)))
}

function printPlate(g: Ctx, w: number, h: number) {
  const shine = g.createLinearGradient(0, 0, w, h)
  for (const [at, c] of [[0, '#c18c3e'], [0.3, '#f0cc82'], [0.5, '#d9a855'], [0.75, '#f2d291'], [1, '#b98238']] as const) shine.addColorStop(at, c)
  g.fillStyle = shine
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(70,38,12,0.7)'
  g.lineWidth = 4
  g.strokeRect(14, 14, w - 28, h - 28)
  g.fillStyle = '#3a200c'
  g.textAlign = 'center'
  g.font = `600 70px ${TITLE}`
  g.fillText('Hridya Sharma', w / 2, 92)
  g.font = `italic 500 42px ${SERIF}`
  g.fillText('Librarian', w / 2, 142)
}

/** Loose cards: one stamped, one with a note to herself. */
function printCard(g: Ctx, w: number, h: number) {
  g.fillStyle = '#efdfb8'
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(70,96,140,0.45)'
  g.lineWidth = 2
  for (let y = 104; y < h - 14; y += 40) g.strokeRect(-4, y, w + 8, 0)
  g.strokeStyle = 'rgba(165,57,43,0.65)'
  g.strokeRect(-4, 70, w + 8, 0)
  g.fillStyle = '#4a3420'
  g.font = `600 36px ${TITLE}`
  g.fillText('Date due', 24, 50)
  g.fillStyle = '#2f3a55'
  g.font = `600 44px ${HAND}`
  g.fillText('whenever', 30, 100)
  g.fillText('no rush', 30, 180)
  g.save()
  g.translate(w - 116, h - 92)
  g.rotate(-0.22)
  g.strokeStyle = g.fillStyle = 'rgba(165,57,43,0.8)'
  g.lineWidth = 5
  g.strokeRect(-86, -32, 172, 64)
  g.textAlign = 'center'
  g.font = `700 38px ${TITLE}`
  g.fillText('OVERDUE', 0, 14)
  g.restore()
}

/** The shade under everything, and the pool of light the lamp throws. */
const SPREAD = { w: 2.7, d: 0.84, x: 0.1, z: -0.06 }
function printShade(g: Ctx, w: number, h: number) {
  const blob = pools(g, w, h, SPREAD)
  const under = (x: number, z: number, rx: number, rz: number, dark = 0.6, turn = 0) => blob(x, z, rx, rz, `rgba(18,8,3,${dark})`, 'rgba(18,8,3,0)', 0.45, turn)
  under(-0.62, -0.232, 0.17, 0.052, 0.62, 0.26)
  under(-0.93, -0.02, 0.17, 0.135, 0.66, 0.3)
  under(-0.86, -0.32, 0.085, 0.07, 0.6)
  under(0.335, -0.27, 0.055, 0.05, 0.6)
  under(0.392, -0.235, 0.026, 0.024, 0.5)
  under(deskThings.saucer.x, deskThings.saucer.z, 0.075, 0.068, 0.6)
  under(0.56, 0.174, 0.056, 0.05, 0.3)
  // The blotter's own edge.
  const px = (x: number) => ((x - SPREAD.x) / SPREAD.w + 0.5) * w
  const pz = (z: number) => ((z - SPREAD.z) / SPREAD.d + 0.5) * h
  g.shadowColor = 'rgba(18,8,3,0.85)'
  g.shadowBlur = 16
  g.fillStyle = 'rgba(18,8,3,0.7)'
  g.fillRect(px(-0.44), pz(-0.21), px(0.44) - px(-0.44), pz(0.283) - pz(-0.21))
  g.shadowBlur = 0
}
function printGlow(g: Ctx, w: number, h: number) {
  const blob = pools(g, w, h, SPREAD)
  blob(0.54, -0.2, 0.62, 0.42, 'rgba(255,190,104,0.3)', 'rgba(255,170,90,0)', 0.02)
  blob(0.54, -0.18, 0.28, 0.2, 'rgba(255,206,130,0.3)', 'rgba(255,170,90,0)', 0.05)
}

/* ---------------------------------------------------------------------------------------------------- Setting it all out */

function Steam({ over }: { over: React.RefObject<THREE.Mesh | null> }) {
  const ref = useRef<THREE.Mesh>(null)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uShow: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          varying vec2 vUv; uniform float uTime, uShow;
          float wisp(float at, float speed, float wide){
            float y = vUv.y;
            float x = at + 0.16 * y * sin(y * 5.0 - uTime * speed) + 0.07 * sin(y * 11.0 - uTime * speed * 1.7);
            return smoothstep(wide * (0.5 + y), 0.0, abs(vUv.x - x));
          }
          void main(){
            float a = wisp(0.42, 1.1, 0.13) * 0.6 + wisp(0.58, 0.8, 0.16) * 0.5;
            a *= smoothstep(0.0, 0.16, vUv.y) * pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
            gl_FragColor = vec4(1.0, 0.93, 0.84, a * 0.42 * uShow);
          }`,
      }),
    [],
  )
  useFrame(({ clock, camera }, dt) => {
    const [m, cup] = [ref.current, over.current]
    if (!m || !cup) return
    m.position.copy(cup.position).setY(cup.position.y + 0.115)
    m.rotation.y = Math.atan2(camera.position.x - 4.5 - m.position.x, camera.position.z - 2.7 - m.position.z)
    material.uniforms.uTime.value = clock.elapsedTime
    // None to be seen while it is in her hands.
    material.uniforms.uShow.value = THREE.MathUtils.damp(material.uniforms.uShow.value, deskThings.held ? 0 : 1, 3, dt)
  })
  return (
    <mesh ref={ref} material={material} raycast={nothing}>
      <planeGeometry args={[0.075, 0.16]} />
    </mesh>
  )
}

export function DeskSet() {
  const { gl, scene } = useThree()
  const aspect = useThree((s) => s.size.width / s.size.height)
  const scale = bookScale(aspect)
  const root = useRef<THREE.Group>(null)
  const cup = useRef<THREE.Mesh>(null)
  const [stuff, teacup, book] = useMemo(() => [things(), cupShape(), bookShape()], [])

  const pages = usePrint(PAGES.w, PAGES.h, true, printPages)
  const edges = usePrint(32, 128, true, printEdges)
  const blotter = usePrint(1408, 800, true, printBlotter)
  const plate = usePrint(700, 164, true, printPlate)
  const card = usePrint(400, 256, true, printCard)
  const shade = usePrint(1024, 320, true, printShade)
  const glow = usePrint(512, 160, true, printGlow)

  const m = useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters, light: number) => new THREE.MeshStandardMaterial({ ...o, envMapIntensity: light })
    return {
      matte: std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }, 2.1),
      shiny: std({ vertexColors: true, roughness: 0.16, side: THREE.DoubleSide }, 2),
      brass: std({ vertexColors: true, roughness: 0.24, metalness: 0.92, side: THREE.DoubleSide }, 3),
      leather: std({ map: blotter, roughness: 0.62 }, 2),
      paper: std({ map: pages, roughness: 0.9 }, 2.2),
      block: std({ map: edges, roughness: 0.9 }, 1.7),
      plate: std({ map: plate, roughness: 0.3, metalness: 0.55 }, 2.6),
      card: std({ map: card, roughness: 0.9 }, 2),
    }
  }, [blotter, pages, edges, plate, card])

  // Lit by the room around it.
  useEffect(() => {
    const light = roomProbe(gl, scene, [root.current, scene.getObjectByName('hridya_rig')?.parent ?? null])
    for (const material of Object.values(m)) {
      material.envMap = light
      material.needsUpdate = true
    }
    return () => Object.values(m).forEach((material) => material.dispose())
  }, [gl, scene, m])

  useEffect(() => {
    deskThings.cup = cup.current
    return () => void (deskThings.cup = null)
  }, [])

  // Its place was taken by a plainer book in the world build.
  useEffect(() => {
    const old = scene.getObjectByName('rec_ledger')
    if (old) old.visible = false
  })
  const still = prefersReducedMotion()
  const near = useLibrary((s) => s.arrived)

  return (
    <group ref={root} position={[4.5, TOP, 2.7]}>
      <mesh geometry={useMemo(() => flat(SPREAD.w, SPREAD.d), [])} position={[SPREAD.x, 0.0004, SPREAD.z]} renderOrder={1} raycast={nothing}>
        <meshBasicMaterial map={shade} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh geometry={stuff.matte} material={m.matte} raycast={nothing} />
      <mesh geometry={stuff.shiny} material={m.shiny} raycast={nothing} />
      <mesh geometry={stuff.brass} material={m.brass} raycast={nothing} />
      <mesh material={m.leather} position={[0, 0.003, 0.035]} raycast={nothing}>
        <boxGeometry args={[0.88, 0.005, 0.49]} />
      </mesh>
      <mesh material={m.plate} position={[-0.62 + 0.0071 * Math.sin(0.26), 0.0441, -0.24 + 0.0071 * Math.cos(0.26)]} rotation={[-0.3, 0.26, 0, 'YXZ']} raycast={nothing}>
        <planeGeometry args={[0.262, 0.056]} />
      </mesh>
      {([[0.6, 0.02, 0.5], [0.585, 0.05, 0.18]] as const).map(([x, z, turn], i) => (
        <mesh key={i} material={m.card} position={[x, 0.0012 + i * 0.0006, z]} rotation={[-Math.PI / 2, 0, turn]} raycast={nothing}>
          <planeGeometry args={[0.125, 0.08]} />
        </mesh>
      ))}
      <mesh ref={cup} geometry={teacup} material={m.shiny} position={deskThings.cupRest} quaternion={deskThings.cupTurn} raycast={nothing} />
      {near && !still && <Steam over={cup} />}
      <group position={bookSpot(scale)} rotation={[TILT, BOOK_TURN, 0, 'YXZ']} scale={scale}>
        <mesh geometry={book.paper} material={m.paper} raycast={nothing} />
        <mesh geometry={book.block} material={m.block} raycast={nothing} />
        <mesh geometry={book.boards} material={m.matte} raycast={nothing} />
      </group>
      <mesh geometry={useMemo(() => flat(SPREAD.w, SPREAD.d), [])} position={[SPREAD.x, 0.0072, SPREAD.z]} renderOrder={2} raycast={nothing}>
        <meshBasicMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}
