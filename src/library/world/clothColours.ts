import * as THREE from 'three'

const CLOTH = ['#7a3b2a', '#33493a', '#b08a4e', '#3f4a63', '#8a5a44', '#d9c7a0']

/** Gives each separate book in a merged stack its own cloth colour. The world build bakes those colours into its shelves
 *  but left them off the loose stacks, so they are worked out here: vertices sharing a position belong to one book. */
export function colourBooks(geometry: THREE.BufferGeometry, paper = false) {
  if (geometry.attributes.color) return
  const pos = geometry.attributes.position
  const parent = Array.from({ length: pos.count }, (_, i) => i)
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]]
    return i
  }
  const at = new Map<string, number>()
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`
    const twin = at.get(key)
    if (twin === undefined) at.set(key, i)
    else parent[find(i)] = find(twin)
  }
  const index = geometry.index
  const corners = index ? index.count : pos.count
  const corner = (i: number) => (index ? index.getX(i) : i)
  for (let i = 0; i < corners; i += 3) {
    parent[find(corner(i))] = find(corner(i + 1))
    parent[find(corner(i + 1))] = find(corner(i + 2))
  }
  const colours = new Float32Array(pos.count * 3)
  const seen = new Map<number, THREE.Color>()
  for (let i = 0; i < pos.count; i++) {
    const book = find(i)
    let c = seen.get(book)
    if (!c) seen.set(book, (c = new THREE.Color(paper ? '#f3ead6' : CLOTH[seen.size % CLOTH.length])))
    colours.set([c.r, c.g, c.b], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3))
}
