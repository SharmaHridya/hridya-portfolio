// Personality notes (About) and the rabbit-hole scrapbook (Beyond Code).
// Each note says what the word means in practice; facts come from projects.ts, speaking.ts and timeline.ts.

export const personalityCards = [
  {
    title: 'The builder',
    body: 'Five case studies so far: a React and FastAPI storefront with row-locked checkout, a pgvector search with an LLM reranker, a blogging platform, an urban-heat simulator and the network layer of a peer-to-peer storage system.',
  },
  {
    title: 'The speaker',
    body: 'I represent NIT Jalandhar’s Literary and Debating Club at Model United Nations conferences, with an Honourable Mention and Verbal Mentions so far.',
  },
  {
    title: 'The debater',
    body: 'I’ve won inter-school and inter-college debate competitions, where the work is thinking quickly under pressure.',
  },
]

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
