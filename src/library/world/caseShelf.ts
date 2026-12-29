// What the page needs to know about the case books without loading any 3D: ui/BookGuide.tsx is there from the start.

/** Two pictures of each project, which between them fill a page. Inkwell has none, so its page is set in type. */
export const PLATES: Record<string, string[]> = {
  cartverse: ['/media/projects/cartverse/storefront.webp', '/media/projects/cartverse/catalog.webp'],
  'hsn-matcher': ['/media/projects/hsn-matcher/landing.webp', '/media/projects/hsn-matcher/workspace.webp'],
  'urban-heat-simulator': ['/media/projects/urban-heat/temperature-by-location.webp', '/media/projects/urban-heat/ndvi-vs-temperature.webp'],
  'p2p-cloud-storage': ['/media/projects/p2p/upload.webp', '/media/projects/p2p/recover.webp'],
}

/** Where the book being pointed at is on screen, for the preview that hangs from it. */
export const mark = { id: '', x: 0, top: 0, bottom: 0 }
