// The book lying open on the front desk, as it is seen on screen while Hridya is talking: her visitor's choices are
// written on its two blank pages (ui/Dialogue.tsx). Plain numbers, so the page can use them without loading any 3D.

/** A page's corners in px: top left, top right, bottom right, bottom left. */
export type Quad = [number, number, number, number, number, number, number, number]

export const desk: { left: Quad; right: Quad; /** Beside her head, and just above it. */ beside: [number, number]; above: [number, number]; seen: number; /** The answer being pointed at or tabbed to, or -1. */ line: number } = {
  left: [0, 0, 0, 0, 0, 0, 0, 0],
  right: [0, 0, 0, 0, 0, 0, 0, 0],
  beside: [0, 0],
  above: [0, 0],
  seen: 0,
  line: -1,
}

/** The CSS transform that lays a w by h box exactly onto four points. */
export function onto(w: number, h: number, [x0, y0, x1, y1, x2, y2, x3, y3]: Quad) {
  const [dx1, dx2, dx3] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3]
  const [dy1, dy2, dy3] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3]
  const den = dx1 * dy2 - dx2 * dy1 || 1
  const g = (dx3 * dy2 - dx2 * dy3) / den
  const k = (dx1 * dy3 - dx3 * dy1) / den
  const m = [(x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w, (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1]
  return `matrix3d(${m.map((n) => +n.toFixed(7)).join()})`
}
