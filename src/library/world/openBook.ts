// The visitors' book that lies open on the front desk: its measurements, shared by the book itself (DeskSet.tsx) and by
// the words the page sets on it (DeskBook.tsx).

export const TOP = 1.05 // of the desk
export const BOOK_TURN = 0.04
/** One page, from the fold outwards and from head to foot. */
export const PAGE = { w: 0.188, d: 0.282, thick: 0.02 }

/** Bigger where the screen is wide enough to take it. */
export const bookScale = (aspect: number) => (aspect < 0.8 ? 1.02 : aspect < 1 ? 1.15 : 1.34)

const ease = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** How high the paper lies, u from 0 at the fold to 1 at the outer edge: it swells out of the fold and falls away. */
export const paperAt = (u: number) => PAGE.thick * (0.42 + 0.62 * ease(u, 0, 0.17) - 0.3 * ease(u, 0.12, 1))

/** The part of a page that is written on, in the same terms (v from the head to the foot). */
export const WRITTEN = { u0: 0.115, u1: 0.915, v0: 0.135, v1: 0.915 }

/** It lies on a walnut book rest, tipped up towards whoever is reading. */
export const TILT = 0.3
/** Where the middle of the book is, measured from the middle of the desk's top (4.5, TOP, 2.7). */
export const bookSpot = (scale: number) => [0, 0.017 + (PAGE.d / 2) * scale * Math.sin(TILT), 0.03] as const
