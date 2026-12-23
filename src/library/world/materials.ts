import * as THREE from 'three'
import { palette } from './palette'
import { floorPlanks, plaster, rugWeave, woodGrain } from './textures'

// Shared materials. Every mesh in the room uses one of these, which keeps draw-call state changes and shader
// variants low, and keeps the look consistent.

let mats: ReturnType<typeof build> | null = null

function build() {
  const wood = (color: string, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, map: woodGrain(), roughness, metalness: 0 })
  const matte = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })
  return {
    woodLight: wood(palette.woodLight),
    wood: wood(palette.wood),
    woodDark: wood(palette.woodDark, 0.65),
    woodDeep: wood(palette.woodDeep, 0.6),
    floor: new THREE.MeshStandardMaterial({ color: '#c9935f', map: floorPlanks(), roughness: 0.78 }),
    plaster: new THREE.MeshStandardMaterial({ color: palette.plaster, map: plaster(), roughness: 0.95 }),
    wainscot: matte(palette.forest, 0.8),
    forest: matte(palette.forest, 0.85),
    forestDeep: matte(palette.forestDeep, 0.85),
    terracotta: matte(palette.terracotta, 0.85),
    terracottaSoft: matte(palette.terracottaSoft, 0.9),
    parchment: matte(palette.parchment, 0.95),
    cream: matte(palette.cream, 0.95),
    graphite: matte(palette.graphite, 0.6),
    graphiteSoft: matte(palette.graphiteSoft, 0.7),
    brass: new THREE.MeshStandardMaterial({ color: palette.brass, roughness: 0.35, metalness: 0.7 }),
    leaf: matte(palette.leaf, 0.8),
    leafDeep: matte(palette.leafDeep, 0.8),
    rug: new THREE.MeshStandardMaterial({ map: rugWeave(), roughness: 1 }),
    glass: new THREE.MeshStandardMaterial({ color: palette.glass, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.18 }),
    screen: new THREE.MeshStandardMaterial({ color: '#1d2a24', emissive: '#7fb89a', emissiveIntensity: 0.35, roughness: 0.4 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffcf86', emissiveIntensity: 1.6, roughness: 0.6 }),
    sky: new THREE.MeshBasicMaterial({ color: palette.sky, toneMapped: false }),
    white: matte('#f7f1e4', 0.95),
  }
}

export function materials() {
  if (!mats) mats = build()
  return mats
}

export type MaterialName = keyof ReturnType<typeof build>
