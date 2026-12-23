import { Crowd, init, NavMeshQuery, type NavMesh } from 'recast-navigation'
import { NavMeshHelper, threeToSoloNavMesh } from '@recast-navigation/three'
import * as THREE from 'three'
import { COLLIDERS, ROOM } from '../world/layout'

// Navigation for everyone who walks: a Recast navmesh baked at load time from the floor and the collision boxes
// in layout.ts, and a Detour crowd that steers agents along it while keeping them apart. Characters never walk
// through walls, furniture or each other because they only ever move as crowd agents.

export type Nav = { navMesh: NavMesh; query: NavMeshQuery; crowd: Crowd }

export const AGENT = { radius: 0.28, height: 1.6 }

let nav: Nav | null = null
let loading: Promise<Nav> | null = null

/** The geometry Recast rasterises: the floor, plus a 1.2 m block for every collider. Never rendered. */
function navInputMeshes() {
  const meshes: THREE.Mesh[] = []
  const w = ROOM.maxX - ROOM.minX
  const d = ROOM.maxZ - ROOM.minZ
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d))
  floor.position.set((ROOM.minX + ROOM.maxX) / 2, -0.05, (ROOM.minZ + ROOM.maxZ) / 2)
  meshes.push(floor)
  for (const c of COLLIDERS) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.size[0], 1.2, c.size[1]))
    m.position.set(c.center[0], 0.6, c.center[1])
    meshes.push(m)
  }
  meshes.forEach((m) => m.updateMatrixWorld(true))
  return meshes
}

export function loadNavigation(): Promise<Nav> {
  if (nav) return Promise.resolve(nav)
  if (loading) return loading
  loading = (async () => {
    await init()
    const cs = 0.08
    const ch = 0.05
    const meshes = navInputMeshes()
    const { success, navMesh } = threeToSoloNavMesh(meshes, {
      cs,
      ch,
      walkableRadius: Math.ceil(0.3 / cs),
      walkableHeight: Math.ceil(1.5 / ch),
      walkableClimb: Math.ceil(0.15 / ch),
      walkableSlopeAngle: 40,
      minRegionArea: 12,
      mergeRegionArea: 24,
      maxSimplificationError: 1.1,
      maxEdgeLen: 64,
    })
    meshes.forEach((m) => m.geometry.dispose())
    if (!success || !navMesh) throw new Error('Could not build the library navmesh')
    const query = new NavMeshQuery(navMesh)
    const crowd = new Crowd(navMesh, { maxAgents: 16, maxAgentRadius: 0.5 })
    nav = { navMesh, query, crowd }
    return nav
  })()
  return loading
}

export const getNav = () => nav

/** The nearest walkable floor point to (x, z), or null if nothing is close. */
export function snapToFloor(x: number, z: number, reach = 1.5) {
  if (!nav) return null
  const r = nav.query.findClosestPoint({ x, y: 0, z }, { halfExtents: { x: reach, y: 0.4, z: reach } })
  if (!r.success || !r.polyRef) return null
  return new THREE.Vector3(r.point.x, r.point.y, r.point.z)
}

/** Debug overlay of the navmesh (shown with ?debug). */
export function navMeshHelper() {
  if (!nav) return null
  const helper = new NavMeshHelper(nav.navMesh, {
    navMeshMaterial: new THREE.MeshBasicMaterial({ color: '#4a6650', transparent: true, opacity: 0.35, depthWrite: false }),
  })
  helper.position.y = 0.02
  helper.traverse((o) => (o.raycast = () => {}))
  return helper
}
