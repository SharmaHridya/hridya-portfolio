// How the library is framed from the path. No three.js here: the opening's drawing uses it before the 3D has loaded.

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** The whole building on a wide screen, the entrance bay on a phone held upright, with the steps and the cat above the text. */
export function framing(aspect: number) {
  const t = smoothstep(aspect, 0.6, 1.6)
  return { fov: lerp(52, 44, t), shift: lerp(0.072, 0.165, t) }
}
