// One restrained palette for the whole library. Every material in the scene picks from here, so new furniture
// stays cohesive: warm woods, muted forest green, terracotta, parchment, warm cream and graphite.

export const palette = {
  woodLight: '#c89668',
  wood: '#a5714a',
  woodDark: '#6e4630',
  woodDeep: '#4d3122',
  forest: '#4a6650',
  forestDeep: '#33493a',
  terracotta: '#b9693f',
  terracottaSoft: '#cf8a62',
  parchment: '#eadcbc',
  cream: '#f4ead6',
  plaster: '#efe4cf',
  graphite: '#3b3a38',
  graphiteSoft: '#5a5853',
  brass: '#c59a4a',
  leaf: '#5f8a5a',
  leafDeep: '#44704a',
  glass: '#cfe3e6',
  sky: '#f6dcae',
} as const

/** Spine colours for decorative books: drawn from the palette, slightly varied. */
export const bookSpines = ['#7c4a33', '#4a6650', '#b9693f', '#8a6a3f', '#33493a', '#a5714a', '#6b4f6a', '#c89668', '#5a5853', '#9c5b3c', '#d3b98a']
