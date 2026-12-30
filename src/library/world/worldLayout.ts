import * as THREE from 'three'
import raw from './layout.gen.json'

// Markers, colliders and walkable floor exported by the Blender world build (living-library-art/scripts/world.py),
// already in three.js axes: x right, y up, z toward the entrance. Facing is a yaw about +Y where 0 faces +Z.

type V3 = [number, number, number]
export type Marker = { pos: V3; facing: number | null; look?: V3; seat?: { pos: V3; facing: number | null } }
export type Rect = { name: string; min: [number, number]; max: [number, number] }

export const LAYOUT = raw as unknown as {
  floor: Rect[]
  colliders: (Rect & { h: number })[]
  markers: Record<string, Marker>
  zones: Record<string, { anchor: V3; stand: V3; look: V3; hit: string[] }>
  projectSlot: { pos: V3; size: V3; facing: number }
  pictures: { name: string; centre: V3; size: [number, number] }[]
  door: { left: string; right: string; openAngle: number }
  screen: string
}

// Seen from beside its chair, with the whole desk in view.
LAYOUT.zones.contact.stand = [-3.42, 0, 3.02]
LAYOUT.zones.contact.look = [-3.86, 0.95, 4.7]
// On a phone, one print squarely rather than the gap between two.
if (window.innerWidth < 768) LAYOUT.zones.achievements.look[0] = LAYOUT.zones.achievements.stand[0] = -4.75

// The way through to the study alcove, between the bookcases: the two floors only touch there, which left a seam nobody
// could step over.
LAYOUT.floor.push({ name: 'passage', min: [-1.3, -5.8], max: [1.3, -4.2] })
// Behind the front desk is the librarian's side.
LAYOUT.colliders.push({ name: 'staff', min: [3.225, 0.95], max: [6.5, 2.3], h: 1 })

export const v3 = (p: V3) => new THREE.Vector3(p[0], p[1], p[2])
export const EYE = 1.6

/** Axis-aligned rectangles in the xz plane, normalised so min < max. */
function norm(r: { min: [number, number]; max: [number, number] }) {
  return {
    x0: Math.min(r.min[0], r.max[0]),
    x1: Math.max(r.min[0], r.max[0]),
    z0: Math.min(r.min[1], r.max[1]),
    z1: Math.max(r.min[1], r.max[1]),
  }
}
const FLOOR = LAYOUT.floor.map(norm)
const SOLID = LAYOUT.colliders.map(norm)

/** Can a visitor of radius r stand at (x, z)? Inside the walkable floor and clear of furniture. */
export function walkable(x: number, z: number, r = 0.28) {
  const onFloor = FLOOR.some((f) => x > f.x0 + r && x < f.x1 - r && z > f.z0 + r && z < f.z1 - r)
  if (!onFloor) return false
  return !SOLID.some((c) => x > c.x0 - r && x < c.x1 + r && z > c.z0 - r && z < c.z1 + r)
}
