// The rabbit-hole scrapbook (Beyond Code).

export type RabbitHole = {
  title: string
  description: string
  category: 'Technology' | 'Science' | 'Ideas' | 'Experiment' | 'Beyond engineering'
  date: string
  resource?: { label: string; url: string }
  // Entries seeded from project work; rewrite them in your own words or replace them.
  seeded?: boolean
  placeholder?: boolean
}

// Add an entry by appending an object. `date` is free text shown as written ("Oct 2026").
export const rabbitHoles: RabbitHole[] = [
  {
    title: 'Measuring a city’s temperature from orbit',
    description: 'Landsat’s thermal bands make it possible to estimate how hot a surface is from space, which is how heat islands become visible.',
    category: 'Science',
    date: 'Jul 2026',
    resource: { label: 'USGS: Landsat Surface Temperature', url: 'https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-temperature' },
    seeded: true,
  },
]
