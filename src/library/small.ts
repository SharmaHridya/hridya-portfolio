/** A phone: it gets the lighter copies of the models (the same shapes with smaller pictures), which load in half the time
 *  and need a quarter of the graphics memory. */
export const SMALL = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700
