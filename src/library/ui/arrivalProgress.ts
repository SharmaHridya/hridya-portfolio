/** How much of the 3D library has loaded, 0..1. The scene writes it, the opening doors read it every frame, so it stays
 *  out of React state (and keeps three.js out of the first chunk). */
export const arrivalProgress = { value: 0 }
