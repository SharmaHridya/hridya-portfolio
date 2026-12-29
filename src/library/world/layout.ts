// The library's floor plan, in metres. This file is the single source of truth for where things are:
// the visible furniture, the collision geometry fed to the navmesh, the named interaction markers that
// characters walk to, and the camera views used for close-ups all read from here.
//
// World axes: +x to the right, +y up, +z towards the default camera. The floor is y = 0.
// Yaw convention: a yaw of 0 faces +z; facing direction is (sin yaw, cos yaw).

export type Vec2 = [x: number, z: number]
export type Vec3 = [x: number, y: number, z: number]

export const ROOM = {
  minX: -9,
  maxX: 9,
  minZ: -7,
  maxZ: 7,
  wallHeight: 4.2,
  wallThickness: 0.25,
  /** The front and right walls are knee-height cut-aways so the elevated camera can see in. */
  kneeWall: 0.55,
  /** Gap in the front knee wall where visitors come in. */
  entrance: { fromX: 4.6, toX: 7.2 },
} as const

const PI = Math.PI

/** Fixed furniture. Visual components and collision boxes both use these numbers. */
export const FURNITURE = {
  reception: { pos: [5.8, 3.2] as Vec2, w: 3.0, d: 0.75, h: 1.05 },
  mainShelf: { pos: [2.6, -6.62] as Vec2, w: 7.4, d: 0.55, h: 3.1 },
  achievementBench: { pos: [-3.1, -6.45] as Vec2, w: 1.9, d: 0.45, h: 0.45 },
  researchDesk: { pos: [-6.7, -6.35] as Vec2, w: 2.5, d: 0.9, h: 0.76 },
  researchShelf: { pos: [-8.62, -4.4] as Vec2, w: 1.6, d: 0.5, h: 2.4, yaw: PI / 2 },
  readingTable: { pos: [0.6, 0.3] as Vec2, w: 3.6, d: 1.2, h: 0.76 },
  loungeRug: { pos: [-6.4, 0.1] as Vec2, w: 4.4, d: 4.2 },
  sofa: { pos: [-8.3, 0.1] as Vec2, w: 2.4, d: 0.95, yaw: PI / 2 },
  coffeeTable: { pos: [-6.7, 0.1] as Vec2, r: 0.55, h: 0.42 },
  literaryShelf: { pos: [-8.6, -2.55] as Vec2, w: 1.5, d: 0.45, h: 1.2, yaw: PI / 2 },
  chessTable: { pos: [-6.3, 5.0] as Vec2, w: 0.8, d: 0.8, h: 0.7 },
  writingDesk: { pos: [8.15, -2.4] as Vec2, w: 1.8, d: 0.8, h: 0.76, yaw: -PI / 2 },
  postbox: { pos: [8.45, -0.85] as Vec2 },
} as const

export type ChairKind = 'dining' | 'desk' | 'armchair' | 'chess' | 'writing'
export type Chair = { id: string; kind: ChairKind; pos: Vec2; yaw: number }

export const CHAIRS: Chair[] = [
  // Reading table: three a side.
  { id: 'read_n1', kind: 'dining', pos: [-0.6, -0.55], yaw: 0 },
  { id: 'read_n2', kind: 'dining', pos: [0.6, -0.55], yaw: 0 },
  { id: 'read_n3', kind: 'dining', pos: [1.8, -0.55], yaw: 0 },
  { id: 'read_s1', kind: 'dining', pos: [-0.6, 1.15], yaw: PI },
  { id: 'read_s2', kind: 'dining', pos: [0.6, 1.15], yaw: PI },
  { id: 'read_s3', kind: 'dining', pos: [1.8, 1.15], yaw: PI },
  { id: 'research', kind: 'desk', pos: [-6.7, -5.6], yaw: PI },
  { id: 'lounge_a', kind: 'armchair', pos: [-5.15, -1.15], yaw: -PI / 2 - 0.35 },
  { id: 'lounge_b', kind: 'armchair', pos: [-5.15, 1.35], yaw: -PI / 2 + 0.35 },
  { id: 'chess_w', kind: 'chess', pos: [-7.05, 5.0], yaw: PI / 2 },
  { id: 'chess_e', kind: 'chess', pos: [-5.55, 5.0], yaw: -PI / 2 },
  { id: 'writing', kind: 'writing', pos: [7.35, -2.4], yaw: PI / 2 },
]

export const PLANTS: { pos: Vec2; scale: number; kind: 'fig' | 'fern' | 'snake' }[] = [
  { pos: [8.35, -6.35], scale: 1.15, kind: 'fig' },
  { pos: [-8.4, 3.1], scale: 1, kind: 'fig' },
  { pos: [-8.4, 6.4], scale: 0.9, kind: 'fern' },
  { pos: [8.4, 6.4], scale: 0.8, kind: 'snake' },
  { pos: [4.1, 6.45], scale: 0.8, kind: 'snake' },
  { pos: [-4.6, -6.45], scale: 0.85, kind: 'fern' },
  { pos: [8.4, -4.0], scale: 0.75, kind: 'fern' },
]

export const WINDOWS: { wall: 'back' | 'left'; center: number; width: number; sill: number; top: number }[] = [
  { wall: 'back', center: 7.65, width: 1.7, sill: 0.9, top: 3.5 },
  { wall: 'left', center: 0.1, width: 2.6, sill: 0.95, top: 3.6 },
  { wall: 'left', center: 4.2, width: 1.5, sill: 0.95, top: 3.4 },
]

// ---------------------------------------------------------------------------------------------------------------
// Collision geometry. Axis-aligned boxes on the floor plan (x/z centre and size, metres). These are not rendered;
// they are extruded into blockers when the navmesh is built, and agents keep their radius clear of them.

export type Collider = { id: string; center: Vec2; size: Vec2 }

const rotSize = (w: number, d: number, yaw = 0): Vec2 => (Math.abs(Math.sin(yaw)) > 0.7 ? [d, w] : [w, d])
const CHAIR_SIZE: Record<ChairKind, Vec2> = { dining: [0.5, 0.5], desk: [0.6, 0.6], armchair: [0.95, 0.95], chess: [0.5, 0.5], writing: [0.55, 0.55] }

export const COLLIDERS: Collider[] = [
  { id: 'reception', center: FURNITURE.reception.pos, size: [FURNITURE.reception.w + 0.1, FURNITURE.reception.d + 0.1] },
  { id: 'mainShelf', center: FURNITURE.mainShelf.pos, size: [FURNITURE.mainShelf.w, FURNITURE.mainShelf.d + 0.1] },
  { id: 'achievementBench', center: FURNITURE.achievementBench.pos, size: [FURNITURE.achievementBench.w, FURNITURE.achievementBench.d] },
  { id: 'researchDesk', center: FURNITURE.researchDesk.pos, size: [FURNITURE.researchDesk.w, FURNITURE.researchDesk.d] },
  { id: 'researchShelf', center: FURNITURE.researchShelf.pos, size: rotSize(FURNITURE.researchShelf.w, FURNITURE.researchShelf.d, FURNITURE.researchShelf.yaw) },
  { id: 'readingTable', center: FURNITURE.readingTable.pos, size: [FURNITURE.readingTable.w, FURNITURE.readingTable.d] },
  { id: 'sofa', center: FURNITURE.sofa.pos, size: rotSize(FURNITURE.sofa.w, FURNITURE.sofa.d, FURNITURE.sofa.yaw) },
  { id: 'coffeeTable', center: FURNITURE.coffeeTable.pos, size: [FURNITURE.coffeeTable.r * 2, FURNITURE.coffeeTable.r * 2] },
  { id: 'literaryShelf', center: FURNITURE.literaryShelf.pos, size: rotSize(FURNITURE.literaryShelf.w, FURNITURE.literaryShelf.d, FURNITURE.literaryShelf.yaw) },
  { id: 'chessTable', center: FURNITURE.chessTable.pos, size: [FURNITURE.chessTable.w, FURNITURE.chessTable.d] },
  { id: 'writingDesk', center: FURNITURE.writingDesk.pos, size: rotSize(FURNITURE.writingDesk.w, FURNITURE.writingDesk.d, FURNITURE.writingDesk.yaw) },
  { id: 'postbox', center: FURNITURE.postbox.pos, size: [0.5, 0.5] },
  ...CHAIRS.map((c) => ({ id: `chair_${c.id}`, center: c.pos, size: CHAIR_SIZE[c.kind] })),
  ...PLANTS.map((p, i) => ({ id: `plant_${i}`, center: p.pos, size: [0.55 * p.scale, 0.55 * p.scale] as Vec2 })),
]

// ---------------------------------------------------------------------------------------------------------------
// Interaction markers. `position` is always on the walkable floor (where an agent stops); `seat` is the off-mesh
// pose a character eases into when it sits. Imported characters and routines refer to markers by name only.

export type MarkerKind = 'spawn' | 'exit' | 'stand' | 'browse' | 'seat' | 'view'

export type Marker = {
  name: string
  kind: MarkerKind
  position: Vec2
  /** Yaw to face on arrival. */
  facing: number
  seat?: { position: Vec2; height: number; facing: number }
}

const seatMarker = (name: string, chairId: string, approach = 0.8, height = 0.46): Marker => {
  const chair = CHAIRS.find((c) => c.id === chairId)!
  // Approach from behind the chair, along the way it faces.
  const back: Vec2 = [chair.pos[0] - Math.sin(chair.yaw) * approach, chair.pos[1] - Math.cos(chair.yaw) * approach]
  return { name, kind: 'seat', position: back, facing: chair.yaw, seat: { position: chair.pos, height, facing: chair.yaw } }
}

export const MARKERS: Marker[] = [
  { name: 'entry_spawn', kind: 'spawn', position: [5.9, 6.2], facing: PI },
  { name: 'exit_point', kind: 'exit', position: [5.9, 6.55], facing: 0 },
  { name: 'reception_stand', kind: 'stand', position: [5.8, 2.3], facing: 0 },
  { name: 'reception_counter', kind: 'stand', position: [5.6, 4.15], facing: PI },
  { name: 'bookshelf_browse', kind: 'browse', position: [2.6, -5.6], facing: PI },
  { name: 'bookshelf_browse_02', kind: 'browse', position: [5.2, -5.6], facing: PI },
  { name: 'bookshelf_browse_03', kind: 'browse', position: [-0.2, -5.6], facing: PI },
  { name: 'achievement_view', kind: 'view', position: [-3.1, -5.45], facing: PI },
  { name: 'research_stand', kind: 'stand', position: [-5.55, -4.95], facing: PI + 0.5 },
  { name: 'research_browse', kind: 'browse', position: [-7.6, -4.4], facing: -PI / 2 },
  { name: 'literary_browse', kind: 'browse', position: [-7.6, -2.55], facing: -PI / 2 },
  { name: 'contact_stand', kind: 'stand', position: [6.4, -1.4], facing: PI / 2 },
  { name: 'window_view', kind: 'view', position: [-7.9, 3.9], facing: -PI / 2 },
  seatMarker('reading_seat_01', 'read_s1'),
  seatMarker('reading_seat_02', 'read_n3'),
  seatMarker('reading_seat_03', 'read_s2'),
  seatMarker('research_seat_01', 'research'),
  seatMarker('lounge_seat_01', 'lounge_a', 0.95, 0.42),
  seatMarker('lounge_seat_02', 'lounge_b', 0.95, 0.42),
  seatMarker('chess_seat_01', 'chess_w', 0.7),
  seatMarker('chess_seat_02', 'chess_e', 0.75),
  seatMarker('writing_seat_01', 'writing', 0.8),
]

export const markerByName = (name: string) => {
  const m = MARKERS.find((m) => m.name === name)
  if (!m) throw new Error(`Unknown interaction marker: ${name}`)
  return m
}

// ---------------------------------------------------------------------------------------------------------------
// Zones: the interactive areas, where their content lives, and the close-up camera used when one is opened.

export type ZoneId = 'reception' | 'projects' | 'reading' | 'research' | 'computer' | 'lounge' | 'chess' | 'achievements' | 'contact'

export type Zone = {
  id: ZoneId
  label: string
  hint: string
  /** Where the visitor's avatar walks when the zone is opened. */
  marker: string
  view: { position: Vec3; target: Vec3 }
}

export const ZONES: Zone[] = [
  { id: 'reception', label: 'Reception', hint: 'Who I am', marker: 'reception_counter', view: { position: [8.6, 3.4, 8.6], target: [5.8, 1.0, 3.2] } },
  { id: 'projects', label: 'Project shelf', hint: 'Case studies', marker: 'bookshelf_browse', view: { position: [2.6, 2.6, -1.2], target: [2.6, 1.45, -6.6] } },
  { id: 'reading', label: 'Reading tables', hint: 'What I work with', marker: 'reading_seat_01', view: { position: [3.6, 4.2, 5.2], target: [0.6, 0.8, 0.3] } },
  { id: 'research', label: 'Journey so\u00a0far', hint: 'Newest first', marker: 'research_stand', view: { position: [-4.6, 2.6, -2.4], target: [-6.9, 0.95, -6.3] } },
  { id: 'computer', label: 'Workstation', hint: 'Live GitHub & LeetCode', marker: 'research_stand', view: { position: [-6.0, 1.75, -4.2], target: [-6.35, 1.1, -6.6] } },
  { id: 'lounge', label: 'Reading lounge', hint: 'Books that stayed', marker: 'literary_browse', view: { position: [-2.8, 3.4, 2.6], target: [-7.0, 0.7, -0.4] } },
  { id: 'chess', label: 'Chess corner', hint: 'Debate corner', marker: 'chess_seat_02', view: { position: [-3.6, 2.6, 7.8], target: [-6.3, 0.7, 5.0] } },
  { id: 'achievements', label: 'Achievement wall', hint: 'Speaking & milestones', marker: 'achievement_view', view: { position: [-3.1, 2.3, -2.0], target: [-3.1, 1.9, -7.0] } },
  { id: 'contact', label: 'Writing desk', hint: 'Get in touch', marker: 'contact_stand', view: { position: [4.8, 2.6, -0.2], target: [8.0, 0.9, -2.4] } },
]

export const zoneById = (id: ZoneId) => ZONES.find((z) => z.id === id)!

/** The default elevated camera: an isometric-ish three-quarter view. Offset is from the followed point. */
export const CAMERA = {
  fov: 30,
  followOffset: [11, 11.5, 11] as Vec3,
  overview: { position: [19, 19.5, 19] as Vec3, target: [0, 0, 0] as Vec3 },
  minDistance: 6,
  maxDistance: 38,
}
