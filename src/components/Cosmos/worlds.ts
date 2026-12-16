import { projects, type Project } from '../../data/projects'

// The five worlds of "the work" chapter, in the order they appear in the cosmos.
// Each world's particle shape echoes an era from earlier in the scroll.

export type World = {
  project: Project
  /** Short line under the title; the full summary lives on the case study page. */
  line: string
  /** Which era the world's shape rhymes with. */
  echo: string
  /** What the particles show, for the hold hint and screen readers. */
  sigil: string
}

const LINES: Record<string, Omit<World, 'project'>> = {
  cartverse: {
    line: 'A complete shop: accounts, catalogue, cart, race-free checkout and an admin console.',
    echo: 'the pyramids',
    sigil: 'A shopping cart filling with orders, box by box, until it checks out',
  },
  inkwell: {
    line: 'Write and read: rich-text posts, community feeds and search, on Appwrite.',
    echo: 'the printing press',
    sigil: 'An ink drop bleeding into lines of type',
  },
  'urban-heat-simulator': {
    line: 'Satellite heat maps of Delhi NCR, with a sandbox for testing cooling strategies.',
    echo: 'Earth',
    sigil: 'A globe with heat hotspots',
  },
  'hsn-matcher': {
    line: 'Describe a product, get its HSN/SAC code: vector search matches, an LLM only explains.',
    echo: 'deep learning',
    sigil: 'A radar sweeping the code catalogue as a query locks onto its three nearest matches',
  },
  'p2p-cloud-storage': {
    line: 'Encrypted, signed, self-auditing storage spread across peer laptops.',
    echo: 'the transistor',
    sigil: 'A mesh of peers passing encrypted chunks',
  },
}

export const worlds: World[] = projects
  .filter((p) => p.slug in LINES)
  .slice(0, 5)
  .map((project) => ({ project, ...LINES[project.slug] }))
