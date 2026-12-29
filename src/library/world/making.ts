import * as THREE from 'three'

// Helpers for the small things that are made in code and set out on the desks (DeskSet.tsx, WritingSet.tsx).

export type V3 = [number, number, number]

/** Moves a shape into place and gives it one colour, ready to be merged with others of the same stuff. */
export function part(geometry: THREE.BufferGeometry, colour: string, at: V3, turn: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
  const g = (geometry.index ? geometry.toNonIndexed() : geometry.clone()) as THREE.BufferGeometry
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name)
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale)))
  const c = new THREE.Color(colour)
  const n = g.attributes.position.count
  const colours = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3))
  return g
}
/** A shape turned on a lathe, from its outline: how far out, how high. */
export const turned = (profile: [number, number][], sides = 36) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides)
export const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)

/** Soft round patches painted on a plane that lies over a desk: shade beneath a thing, or light from a lamp. Places and
 *  sizes are in metres, in the same terms as the things themselves. */
export const pools = (g: CanvasRenderingContext2D, w: number, h: number, on: { w: number; d: number; x: number; z: number }) => (x: number, z: number, rx: number, rz: number, inner: string, outer: string, hard = 0.35, turn = 0) => {
  g.save()
  g.translate(((x - on.x) / on.w + 0.5) * w, ((z - on.z) / on.d + 0.5) * h)
  g.rotate(-turn)
  g.scale((rx / on.w) * w, (rz / on.d) * h)
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  r.addColorStop(0, inner)
  r.addColorStop(hard, inner)
  r.addColorStop(1, outer)
  g.fillStyle = r
  g.beginPath()
  g.arc(0, 0, 1, 0, 7)
  g.fill()
  g.restore()
}
