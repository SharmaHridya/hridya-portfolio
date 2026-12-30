import * as THREE from 'three'
import type { ZoneId } from '../world/layout'
import { LAYOUT, v3 } from '../world/worldLayout'
import { standable } from '../world/paths'
import type { Pose } from './tourPath'

// Where the camera stands before a shelf, and where a book taken from it is held up: always the largest it can be in
// whatever part of the screen is free.

type Screen = { width: number; height: number }
export const FOV = 55
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
const UP = new THREE.Vector3(0, 1, 0)

/** How much of the screen's width a zone's panel covers. On phones it is a sheet over the lower part instead. */
const panelShare = (zone: ZoneId, { width }: Screen) => (zone === 'computer' ? Math.min(860, width * 0.62) : Math.min(560, width * 0.44)) / width

export function shelfView(zone: ZoneId, screen: Screen, panel: boolean): Pose {
  const spot = LAYOUT.zones[zone]
  const pos = standable(spot.stand[0], spot.stand[2])
  const aim = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().lookAt(pos, v3(spot.look), UP), 'YXZ')
  // Turned so that the shelf sits in the middle of what the panel leaves free.
  if (panel && screen.width >= 768) aim.y -= Math.atan(panelShare(zone, screen) * TAN * (screen.width / screen.height))
  else if (panel) aim.x -= Math.atan(0.6 * TAN)
  return { pos, quat: new THREE.Quaternion().setFromEuler(aim) }
}

/** An open book, `w` across both pages and `h` tall, held up to that view: the place of the middle of its spine. On narrow
 *  screens that would be back among the shelves, so it is brought nearer and made as much smaller, which looks the same. */
export function heldAt(view: Pose, screen: Screen, reading: boolean, w: number, h: number): Pose & { scale: number } {
  const aspect = screen.width / screen.height
  const phone = screen.width < 768
  let [x, y, across, down] = phone ? [0, 0.12, 0.88, 0.6] : [0, 0.03, 0.78, 0.58]
  if (reading && phone) [x, y, across, down] = [0, 0.7, 0.8, 0.2]
  else if (reading) {
    const free = 1 - panelShare('projects', screen) - 24 / screen.width
    ;[x, y, across, down] = [free - 1, 0, free * 0.8, 0.6]
  }
  const fit = Math.max(w / (across * 2 * TAN * aspect), h / (down * 2 * TAN))
  const scale = Math.min(1, 0.8 / fit)
  const d = fit * scale
  return { pos: new THREE.Vector3(x * TAN * aspect * d, y * TAN * d, -d).applyQuaternion(view.quat).add(view.pos), quat: view.quat.clone(), scale }
}
