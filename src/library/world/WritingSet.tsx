import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { usePrint } from './bookPages'
import { sequence } from './forge'
import { flat, part, pools, turned, type V3 } from './making'
import { HAND, roundedBoxGeo } from './primitives'
import { roomProbe } from './roomProbe'

// The writing desk by the wall. The world build left it as a table: here it gets its pedestals of drawers, a rack of
// pigeonholes full of post, and a typewriter with a letter already begun.

type Ctx = CanvasRenderingContext2D
const nothing = () => null
const TYPED = '"Courier Prime", "American Typewriter", "Courier New", Courier, monospace'
const WOOD = '#7c4526'
const DEEP = '#56291a'
const BRASS = '#d9a24e'

/** Placed from the middle of the desk's top, with z towards the chair. The desk is 1.3 m wide and 0.62 m deep. */
function things() {
  const wood: THREE.BufferGeometry[] = []
  const matte: THREE.BufferGeometry[] = []
  const shiny: THREE.BufferGeometry[] = []
  const brass: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, d: number, colour: string, at: V3, turn?: V3, r = 0.003) => part(roundedBoxGeo(w, h, d, r), colour, at, turn)

  // A drawer front: a raised panel, with a brass pull.
  const drawer = (x: number, y: number, z: number, w: number, h: number) => {
    wood.push(box(w, h, 0.014, WOOD, [x, y, z], undefined, 0.004), box(w - 0.036, h - 0.036, 0.008, '#8d5230', [x, y, z + 0.008], undefined, 0.003))
    brass.push(part(new THREE.CylinderGeometry(0.013, 0.013, 0.003, 18).rotateX(Math.PI / 2), BRASS, [x, y, z + 0.0135]), part(new THREE.SphereGeometry(0.0095, 14, 10), BRASS, [x, y, z + 0.023]))
  }
  // Pedestals either side of the sitter's knees, and a drawer over them.
  for (const s of [-1, 1]) {
    wood.push(box(0.3, 0.57, 0.5, DEEP, [s * 0.44, -0.455, 0], undefined, 0.006))
    wood.push(box(0.33, 0.05, 0.53, WOOD, [s * 0.44, -0.742, 0], undefined, 0.008))
    ;[0.155, 0.165, 0.185].reduce((top, h) => (drawer(s * 0.44, top - h / 2, 0.254, 0.262, h - 0.012), top - h), -0.196)
    drawer(s * 0.44, -0.1, 0.278, 0.3, 0.1)
  }
  drawer(0, -0.1, 0.278, 0.5, 0.1)
  // A moulding round the edge of the top.
  wood.push(box(1.32, 0.014, 0.012, '#8d5230', [0, -0.012, 0.314], undefined, 0.005))

  // The rack: a carcass, a cornice, two small drawers, and six holes between.
  const [W, H, D, Z] = [1.18, 0.25, 0.17, -0.205]
  wood.push(box(W, 0.012, D, WOOD, [0, 0.006, Z]), box(W, 0.012, D, WOOD, [0, H - 0.006, Z]))
  wood.push(box(W + 0.036, 0.02, D + 0.024, WOOD, [0, H + 0.01, Z + 0.006], undefined, 0.006))
  wood.push(box(W, H, 0.008, '#2b130b', [0, H / 2, Z - D / 2 + 0.004]))
  wood.push(box(W - 0.4, 0.008, D, WOOD, [0, H / 2, Z]))
  for (const x of [-W / 2 + 0.006, -0.2 * W - 0.1545, -0.13, 0.13, 0.2 * W + 0.1545, W / 2 - 0.006]) wood.push(box(0.012, H, D, WOOD, [x, H / 2, Z]))
  for (const s of [-1, 1]) {
    for (const y of [0.066, 0.184]) drawer(s * 0.485, y, Z + D / 2 - 0.004, 0.178, 0.106)
  }
  // A little brass gallery along the top.
  for (const x of [-0.585, -0.195, 0.195, 0.585]) brass.push(part(turned([[0, 0], [0.004, 0], [0.003, 0.02], [0.0055, 0.026], [0, 0.031]], 12), BRASS, [x, H + 0.02, Z + 0.08]))
  brass.push(part(new THREE.CylinderGeometry(0.0022, 0.0022, 1.17, 8).rotateZ(Math.PI / 2), BRASS, [0, H + 0.038, Z + 0.08]))

  // Post: letters on edge in every hole, and a scroll or two.
  const random = sequence(23)
  const papers = ['#f1e4c5', '#e6d2a6', '#f5ecd8', '#d9b98c', '#c9d2cd', '#e2b9a0']
  for (const [x0, x1] of [[-0.383, -0.137], [-0.123, 0.123], [0.137, 0.383]] as const) {
    for (const [y, tall] of [[0.0125, 0.104], [0.1295, 0.1]] as const) {
      let x = x0 + 0.012
      while (x < x1 - 0.02) {
        const t = 0.0025 + random() * 0.005
        const h = tall * (0.62 + random() * 0.3)
        matte.push(part(new THREE.BoxGeometry(t, h, 0.13), papers[Math.floor(random() * papers.length)], [x, y + h / 2, Z + 0.004 + random() * 0.022], [0, 0, (random() - 0.6) * 0.16]))
        x += t + 0.003 + random() * random() * 0.05
      }
    }
  }
  for (const [x, y] of [[0.02, 0.152], [0.052, 0.149], [0.036, 0.176]]) matte.push(part(new THREE.CylinderGeometry(0.0125, 0.0125, 0.17, 14).rotateX(Math.PI / 2), '#ecdcb6', [x, y, Z + 0.028]))

  // On top of it: a globe, and a few books.
  const g: V3 = [-0.4, H + 0.02, Z]
  shiny.push(part(new THREE.SphereGeometry(0.066, 32, 22), '#4b7d86', [g[0], g[1] + 0.112, g[2]]))
  for (const [a, b, r] of [[0.5, 0.35, 0.034], [1.1, 0.1, 0.026], [1.5, -0.45, 0.022], [0.2, -0.3, 0.02], [2.2, 0.5, 0.03], [2.6, -0.1, 0.022]]) {
    const land = new THREE.SphereGeometry(0.0668, 20, 12, 0, Math.PI * 2, 0, r / 0.066).rotateX(Math.PI / 2 - b).rotateY(a - 1.1)
    matte.push(part(land, '#c8a45e', [g[0], g[1] + 0.112, g[2]], [0, 0, 0.1], [1, 1, 1]))
  }
  brass.push(part(new THREE.TorusGeometry(0.074, 0.0028, 8, 44, Math.PI * 1.15), BRASS, [g[0], g[1] + 0.112, g[2]], [0, 0.4, -Math.PI / 2 - 0.4]))
  brass.push(part(turned([[0, 0], [0.04, 0], [0.041, 0.006], [0.012, 0.012], [0.007, 0.03], [0.008, 0.04], [0, 0.042]], 26), BRASS, g))
  let y = H + 0.02
  ;[['#7c2f28', 0.2, 0.03], ['#3c5f6a', 0.18, 0.026], ['#c9973f', 0.165, 0.022]].forEach(([colour, w, h], i) => {
    const turn: V3 = [0, [0.06, -0.1, 0.16][i], 0]
    const at: V3 = [0.33, y + (h as number) / 2, Z + 0.004]
    matte.push(box(w as number, h as number, 0.13, colour as string, at, turn), part(new THREE.BoxGeometry((w as number) - 0.01, (h as number) - 0.008, 0.1315), '#ead9b4', [at[0], at[1], at[2] - 0.003], turn))
    y += h as number
  })

  // The typewriter.
  const E = '#2c4d43'
  const t: V3 = [0, 0.012, 0.075]
  const on = (x: number, dy: number, z: number): V3 => [t[0] + x, t[1] + dy, t[2] + z]
  shiny.push(box(0.32, 0.03, 0.31, E, on(0, 0.018, 0.01), undefined, 0.012))
  shiny.push(box(0.31, 0.075, 0.14, E, on(0, 0.068, -0.075), undefined, 0.022))
  shiny.push(box(0.25, 0.02, 0.1, E, on(0, 0.102, -0.045), [0.42, 0, 0], 0.008))
  for (const s of [-1, 1]) {
    shiny.push(box(0.018, 0.05, 0.18, E, on(s * 0.151, 0.045, 0.06), [0.14, 0, 0], 0.008))
    matte.push(box(0.03, 0.014, 0.03, '#1c1512', on(s * 0.13, -0.004, 0.13)), box(0.03, 0.014, 0.03, '#1c1512', on(s * 0.13, -0.004, -0.11)))
  }
  // Type bars, fanned in their basket.
  for (let i = 0; i < 23; i++) {
    const a = (i / 22 - 0.5) * 2.3
    brass.push(part(new THREE.BoxGeometry(0.0022, 0.0022, 0.075), '#b9a98e', on(Math.sin(a) * 0.052, 0.098 - Math.abs(a) * 0.006, 0.012 + Math.cos(a) * 0.022), [0.5, a, 0]))
  }
  // Platen, its knobs, the bail and the carriage return.
  matte.push(part(new THREE.CylinderGeometry(0.0205, 0.0205, 0.33, 26).rotateZ(Math.PI / 2), '#1d1a19', on(0, 0.137, -0.085)))
  for (const s of [-1, 1]) {
    matte.push(part(new THREE.CylinderGeometry(0.0195, 0.0195, 0.018, 24).rotateZ(Math.PI / 2), '#15110f', on(s * 0.186, 0.137, -0.085)))
    brass.push(part(new THREE.CylinderGeometry(0.0225, 0.0225, 0.007, 24).rotateZ(Math.PI / 2), BRASS, on(s * 0.1695, 0.137, -0.085)))
  }
  brass.push(part(new THREE.CylinderGeometry(0.0022, 0.0022, 0.3, 8).rotateZ(Math.PI / 2), '#d8c7a6', on(0, 0.166, -0.074)))
  brass.push(part(new THREE.CylinderGeometry(0.0028, 0.0028, 0.085, 8), '#d8c7a6', on(-0.187, 0.165, -0.05), [0.7, 0, 0.35]))
  for (const s of [-1, 1]) matte.push(part(new THREE.CylinderGeometry(0.0055, 0.0055, 0.012, 14).rotateZ(Math.PI / 2), '#1d1a19', on(s * 0.06, 0.166, -0.074)))
  // Ribbon spools.
  for (const s of [-1, 1]) brass.push(part(turned([[0, 0], [0.027, 0], [0.027, 0.004], [0.008, 0.005], [0.006, 0.01], [0, 0.011]], 28), '#c99a52', on(s * 0.094, 0.108, -0.062)))
  // Keys in four stepped rows, each a cream cap in a brass ring, and the space bar.
  for (let row = 0; row < 4; row++) {
    const n = 11 - (row === 0 ? 1 : 0)
    for (let i = 0; i < n; i++) {
      const at = on((i - (n - 1) / 2) * 0.0238 + (row % 2) * 0.005, 0.046 + row * 0.0125, 0.128 - row * 0.026)
      brass.push(part(new THREE.CylinderGeometry(0.0096, 0.0096, 0.0042, 14), BRASS, at, [0.12, 0, 0]))
      matte.push(part(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0052, 14), i === n - 1 && row === 2 ? '#a5392b' : '#f3e7cd', at, [0.12, 0, 0]))
      matte.push(part(new THREE.BoxGeometry(0.002, 0.03, 0.002), '#241a16', [at[0], at[1] - 0.017, at[2] - 0.002]))
    }
  }
  matte.push(box(0.145, 0.0055, 0.0125, '#f3e7cd', on(0, 0.037, 0.151), undefined, 0.002))

  // Envelopes, addressed and sealed, and the wax for the next.
  const pile: [number, number, number, string][] = [[0.43, 0.13, 0.25, '#f1e4c5'], [0.425, 0.135, 0.02, '#e3cd9e'], [0.435, 0.128, -0.2, '#f5ecd8']]
  pile.forEach(([x, z, turn, colour], i) => matte.push(part(new THREE.BoxGeometry(0.168, 0.004, 0.112), colour, [x, 0.0024 + i * 0.0044, z], [0, turn, 0])))
  shiny.push(part(turned([[0, 0.0045], [0.011, 0.0045], [0.0145, 0.003], [0.0155, 0.001], [0.014, 0]], 22), '#a5281f', [0.436, 0.0132, 0.128]))
  shiny.push(part(new THREE.CylinderGeometry(0.0055, 0.0055, 0.085, 12).rotateX(Math.PI / 2), '#a5281f', [0.552, 0.006, 0.12], [0, 0.35, 0]))
  // Pencils in a pot, and ink.
  shiny.push(part(turned([[0, 0], [0.032, 0], [0.035, 0.004], [0.036, 0.082], [0.038, 0.086], [0.034, 0.086], [0.032, 0.008], [0, 0.008]], 30), '#c9784f', [-0.4, 0, 0.02]))
  ;['#d2a046', '#a5392b', '#35566a', '#d2a046', '#3f6a52'].forEach((colour, i) => {
    const a = i * 1.3
    const lean: V3 = [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2]
    const at: V3 = [-0.4 - Math.sin(a) * 0.014, 0.075, 0.02 + Math.cos(a) * 0.014]
    matte.push(part(new THREE.CylinderGeometry(0.0038, 0.0038, 0.14, 6), colour, at, lean))
    matte.push(part(new THREE.ConeGeometry(0.0038, 0.013, 6).translate(0, 0.0765, 0), '#e9cfa0', at, lean))
  })
  shiny.push(part(turned([[0, 0], [0.027, 0], [0.03, 0.004], [0.03, 0.022], [0.025, 0.03], [0.012, 0.034], [0.012, 0.042], [0.0155, 0.043], [0.0155, 0.05], [0, 0.05]]), '#1d2c52', [-0.31, 0, 0.1]))

  return { wood: mergeGeometries(wood), matte: mergeGeometries(matte), shiny: mergeGeometries(shiny), brass: mergeGeometries(brass) }
}

/** The letter in the machine curls up and back from the platen. */
function sheet() {
  const g = new THREE.PlaneGeometry(0.215, 0.24, 1, 16).translate(0, 0.12, 0)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    p.setZ(i, -0.02 - y * 0.2 - y * y * 0.9)
  }
  g.computeVertexNormals()
  return g
}

function printLetter(g: Ctx, w: number, h: number) {
  g.fillStyle = '#f8efd9'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#2b2a33'
  g.font = `700 52px ${TYPED}`
  ;['Dear Hridya,', '', 'I was in your', 'library today', 'and I wanted', 'to say'].forEach((l, i) => g.fillText(l, 62, 116 + i * 74))
  g.fillStyle = '#a5392b'
  g.fillRect(62 + g.measureText('to say ').width, 116 + 5 * 74 - 38, 26, 44)
}
function printNote(g: Ctx, w: number, h: number) {
  g.fillStyle = '#f3e3b4'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#2f3a55'
  g.textAlign = 'center'
  g.font = `700 62px ${HAND}`
  g.fillText('write', w / 2, h * 0.45)
  g.fillText('back!', w / 2, h * 0.72)
}

const SPREAD = { w: 1.3, d: 0.62, x: 0, z: 0 }
function printShade(g: Ctx, w: number, h: number) {
  const blob = pools(g, w, h, SPREAD)
  const under = (x: number, z: number, rx: number, rz: number, dark = 0.6) => blob(x, z, rx, rz, `rgba(18,8,3,${dark})`, 'rgba(18,8,3,0)', 0.55)
  const band = g.createLinearGradient(0, h * 0.28, 0, h * 0.42)
  band.addColorStop(0, 'rgba(18,8,3,0.72)')
  band.addColorStop(1, 'rgba(18,8,3,0)')
  g.fillStyle = band
  g.fillRect(0, 0, w, h * 0.42)
  under(0, 0.085, 0.215, 0.205, 0.8)
  under(0.43, 0.132, 0.12, 0.09, 0.5)
  under(-0.4, 0.022, 0.056, 0.052)
  under(-0.31, 0.102, 0.045, 0.042)
  under(0.5, -0.04, 0.1, 0.09, 0.5)
}
function printGlow(g: Ctx, w: number, h: number) {
  const blob = pools(g, w, h, SPREAD)
  blob(0.4, 0.02, 0.62, 0.4, 'rgba(255,186,100,0.34)', 'rgba(255,160,80,0)', 0.02)
}

export function WritingSet() {
  const { gl, scene } = useThree()
  const root = useRef<THREE.Group>(null)
  const [stuff, letter, plane] = useMemo(() => [things(), sheet(), flat(SPREAD.w, SPREAD.d)], [])
  const page = usePrint(640, 720, true, printLetter)
  const note = usePrint(256, 256, true, printNote)
  const shade = usePrint(768, 366, true, printShade)
  const glow = usePrint(384, 183, true, printGlow)
  const m = useMemo(() => {
    const std = (o: THREE.MeshStandardMaterialParameters, light: number) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o, envMapIntensity: light })
    return {
      wood: std({ vertexColors: true, roughness: 0.42 }, 1.2),
      matte: std({ vertexColors: true, roughness: 0.8 }, 1.4),
      shiny: std({ vertexColors: true, roughness: 0.2 }, 1.4),
      brass: std({ vertexColors: true, roughness: 0.26, metalness: 0.9 }, 1.8),
      page: std({ map: page, color: '#fff3df', roughness: 0.9 }, 1.65),
      note: std({ map: note, color: '#fff3df', roughness: 0.9 }, 1.5),
    }
  }, [page, note])
  useEffect(() => {
    const light = roomProbe(gl, scene, [scene.getObjectByName('hridya_rig')?.parent ?? null])
    for (const material of Object.values(m)) {
      material.envMap = light
      material.needsUpdate = true
    }
    // The oil lamp was left out of the baked light, and stood there as a silhouette.
    scene.getObjectByName('wdesk_lamp')?.traverse((o) => {
      const material = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined
      if (!material?.isMeshStandardMaterial) return
      material.envMap = light
      material.envMapIntensity = 2.4
      material.needsUpdate = true
    })
    return () => Object.values(m).forEach((material) => material.dispose())
  }, [gl, scene, m])

  return (
    <group ref={root} position={[-3.9, 0.77, 4.62]} rotation={[0, Math.PI, 0]}>
      <mesh geometry={plane} position-y={0.0006} renderOrder={1} raycast={nothing}>
        <meshBasicMaterial map={shade} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
      </mesh>
      <mesh geometry={stuff.wood} material={m.wood} raycast={nothing} />
      <mesh geometry={stuff.matte} material={m.matte} raycast={nothing} />
      <mesh geometry={stuff.shiny} material={m.shiny} raycast={nothing} />
      <mesh geometry={stuff.brass} material={m.brass} raycast={nothing} />
      <mesh geometry={letter} material={m.page} position={[0, 0.145, 0.008]} raycast={nothing} />
      <mesh material={m.note} position={[0.13, 0.197, -0.113]} rotation={[0, 0, -0.09]} raycast={nothing}>
        <planeGeometry args={[0.07, 0.07]} />
      </mesh>
      <mesh geometry={plane} position-y={0.0012} renderOrder={2} raycast={nothing}>
        <meshBasicMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  )
}
