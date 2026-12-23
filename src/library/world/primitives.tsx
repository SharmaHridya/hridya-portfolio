import { useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { materials, type MaterialName } from './materials'

// Geometry is cached by its dimensions, so a room full of identical chair legs shares one buffer.

const geoCache = new Map<string, THREE.BufferGeometry>()

export function roundedBoxGeo(w: number, h: number, d: number, r = 0.025, seg = 2) {
  const radius = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)
  const key = `rb:${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${radius.toFixed(3)}:${seg}`
  let g = geoCache.get(key)
  if (!g) {
    g = radius > 0.002 ? new RoundedBoxGeometry(w, h, d, seg, radius) : new THREE.BoxGeometry(w, h, d)
    geoCache.set(key, g)
  }
  return g
}

export function cylinderGeo(rt: number, rb: number, h: number, seg = 16) {
  const key = `cy:${rt}:${rb}:${h}:${seg}`
  let g = geoCache.get(key)
  if (!g) {
    g = new THREE.CylinderGeometry(rt, rb, h, seg)
    geoCache.set(key, g)
  }
  return g
}

export function sphereGeo(r: number, ws = 16, hs = 12) {
  const key = `sp:${r}:${ws}:${hs}`
  let g = geoCache.get(key)
  if (!g) {
    g = new THREE.SphereGeometry(r, ws, hs)
    geoCache.set(key, g)
  }
  return g
}

type V3 = [number, number, number]

type BoxProps = {
  size: V3
  position?: V3
  rotation?: V3
  radius?: number
  mat?: MaterialName
  material?: THREE.Material
  cast?: boolean
  receive?: boolean
}

/** A rounded box resting on its own centre. Shadows on by default; decorative bits can opt out. */
export function RBox({ size, position, rotation, radius = 0.025, mat = 'wood', material, cast = true, receive = true }: BoxProps) {
  const geo = roundedBoxGeo(size[0], size[1], size[2], radius)
  return <mesh geometry={geo} material={material ?? materials()[mat]} position={position} rotation={rotation} castShadow={cast} receiveShadow={receive} />
}

export function Cyl({
  r,
  rb,
  h,
  position,
  rotation,
  mat = 'wood',
  seg = 16,
  cast = true,
}: {
  r: number
  rb?: number
  h: number
  position?: V3
  rotation?: V3
  mat?: MaterialName
  seg?: number
  cast?: boolean
}) {
  return <mesh geometry={cylinderGeo(r, rb ?? r, h, seg)} material={materials()[mat]} position={position} rotation={rotation} castShadow={cast} receiveShadow />
}

export function Ball({ r, position, scale, mat = 'leaf', cast = true }: { r: number; position?: V3; scale?: V3; mat?: MaterialName; cast?: boolean }) {
  return <mesh geometry={sphereGeo(r)} material={materials()[mat]} position={position} scale={scale} castShadow={cast} receiveShadow />
}

/** A canvas-drawn label texture (spines, plaques, frames). Drawn after the web fonts are ready. */
export function useCanvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]) {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    const paint = () => {
      ctx.clearRect(0, 0, width, height)
      draw(ctx, width, height)
      tex.needsUpdate = true
    }
    paint()
    fontsReady().then(paint)
    return tex
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}

let fontsPromise: Promise<unknown> | null = null
/** Canvas text only uses a web font once it has been requested, so ask for the three faces explicitly. */
export function fontsReady() {
  if (!fontsPromise) {
    const f = document.fonts
    fontsPromise = f
      ? Promise.all([f.load('600 40px "EB Garamond Variable"'), f.load('italic 400 40px "EB Garamond Variable"'), f.load('500 40px "Space Grotesk Variable"'), f.load('600 40px "Caveat Variable"')]).catch(() => null)
      : Promise.resolve()
  }
  return fontsPromise
}

export const SERIF = '"EB Garamond Variable", Garamond, Georgia, serif'
export const SANS = '"Space Grotesk Variable", system-ui, sans-serif'
export const HAND = '"Caveat Variable", "Segoe Print", cursive'
