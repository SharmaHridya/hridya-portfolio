// The editorial notes for each Selected Work entry. Everything here is condensed from projects.ts (READMEs, the
// resume and the team's measured results). Nothing is estimated: where a fact isn't documented, it's left out.

export type WorkNotes = {
  slug: string
  line: string
  problem: string
  contribution: string
  decisions: { t: string; b: string }[]
  challenges: string[]
  results: string[]
}

export const workNotes: WorkNotes[] = [
  {
    slug: 'cartverse',
    line: 'A complete shop where money, stock and identity stay correct even when requests overlap.',
    problem:
      'A shop is mostly a consistency problem. Two people buying the last unit at the same moment must not both succeed, a retried payment must not charge twice, and only admins may touch inventory.',
    contribution: 'Built and deployed end to end: the FastAPI and PostgreSQL backend, the React storefront, and the deployment across Vercel, Render and Neon.',
    decisions: [
      { t: 'Row locks around checkout', b: 'SELECT … FOR UPDATE inside one transaction, so a second checkout waits and then sees the reduced stock.' },
      { t: 'Idempotent payment step', b: 'A retry after a timeout returns the original result instead of recording a second payment.' },
      { t: 'Authorization in one place', b: 'bcrypt hashes, short-lived JWT access tokens with refresh tokens, and a role-checking dependency on admin routes.' },
      { t: 'Versioned schema', b: 'Alembic migrations instead of create_all, so the deployed database upgrades step by step with the code.' },
    ],
    challenges: [
      'Making overselling impossible rather than unlikely: “check stock, then decrement” is a race without a lock.',
      'Keeping reviews honest: only someone who actually bought a product can review it.',
      'Three hosts, one app: storefront, API and database each run on a different provider.',
    ],
    results: ['Live storefront on Vercel, API on Render, PostgreSQL on Neon.', 'Catalogue, cart, checkout, order history, verified reviews and an admin console with low-stock alerts.'],
  },
  {
    slug: 'inkwell',
    line: 'A writing and reading platform: rich-text posts, feeds and search, on Appwrite.',
    problem: 'A writing tool has to feel safe and quick: drafts and images must not get lost, only the author may change a post, and the reading view should stay clean however a post was written.',
    contribution: 'Built the React app and its Appwrite integration: accounts, the posts collection and image storage.',
    decisions: [
      { t: 'A service layer over the SDK', b: 'Appwrite calls live in one module exposing auth, database and storage methods; pages never import the SDK.' },
      { t: 'Auth state in Redux Toolkit', b: 'The header, route guards and post actions all need it, so it lives in one slice instead of being passed through props.' },
      { t: 'One form for create and edit', b: 'React Hook Form drives a single post form, pre-filled when editing, with TinyMCE as a controlled field.' },
    ],
    challenges: ['Protecting writing and editing routes so only signed-in authors reach them.', 'Uploading cover images to storage alongside the post that references them.'],
    results: ['Full create, read, update and delete with a rich-text editor and featured images.', 'Personal and community feeds, title search, reading-time estimates and dark mode.'],
  },
  {
    slug: 'urban-heat-simulator',
    line: 'Where is Delhi hottest, how does that relate to green cover, and what would cooling interventions do?',
    problem:
      'Built-up areas trap heat and end up hotter than their surroundings. Planners need to see where the heat is and roughly what trees, cool roofs or brighter surfaces could achieve, before spending on any of them.',
    contribution: 'A prototype for ISRO’s Bharatiya Antariksh Hackathon 2026, built with a team of four.',
    decisions: [
      { t: 'Compute where the data lives', b: 'Earth Engine filters and reduces the imagery server-side, so the app never downloads full rasters.' },
      { t: 'A transparent model', b: 'The intervention sandbox is a simplified physics-inspired estimate, presented as an estimate. Explainable beat precise-looking.' },
      { t: 'Streamlit and Folium', b: 'A hackathon timeline favours tools that turn Python analysis into an interactive map quickly.' },
    ],
    challenges: [
      'Turning Landsat 8 thermal bands into land surface temperature across several observation periods.',
      'Setting vegetation (Sentinel-2 NDVI) against temperature at five monitored hotspots.',
    ],
    results: ['Bawana 46°C, Badarpur 44°C, Okhla 43°C, Najafgarh 41°C, Palam 38°C at the monitored hotspots.', 'The anthropogenic heat index rises from about 3,200 in 2010 to just over 5,000 in the 2050 projection.'],
  },
  {
    slug: 'hsn-matcher',
    line: 'Describe a product in plain English, get its HSN/SAC code. Vector search matches; an LLM only explains.',
    problem:
      'The official code list is large and formal, while people describe products casually. Keyword search misses, and a bare LLM can confidently invent a code that doesn’t exist.',
    contribution: 'Built for a finance use case at 180 Degrees Consulting.',
    decisions: [
      { t: 'LLM as reranker, not oracle', b: 'Only codes returned by vector search reach the model; it can reorder and explain them, never introduce one.' },
      { t: 'Refuse instead of guess', b: 'Below a similarity threshold, the answer is an explicit “unable to classify”.' },
      { t: 'Score gap as a second signal', b: 'When the top two scores are close, the result is shown as ambiguous rather than confident.' },
    ],
    challenges: ['Bridging the gap between everyday descriptions and the formal language of the code list.', 'Making the system admit uncertainty instead of always producing an answer.'],
    results: ['Returns the likely code, its GST rate, a confidence-ranked shortlist and a reason for each.', 'Live demo on Netlify; API at POST /api/match/.'],
  },
  {
    slug: 'p2p-cloud-storage',
    line: 'Encrypted, self-healing storage across the laptops you already have. No central server.',
    problem:
      'Spare disk space on a team’s laptops is free, but laptops sleep, crash and get carried away, and a peer should never be able to read your files. The system has to stay private, notice failures and restore redundancy with no coordinator.',
    contribution:
      'One of four, building in parallel against frozen interfaces. I owned the node and network layer: the chunk store, the signed peer API, heartbeats, gossip and mDNS discovery, inventory, scrubbing, storage audits, graceful drain and the cluster timeline.',
    decisions: [
      { t: 'Authenticate every message, both ways', b: 'HMAC-SHA256 over method, path, node, timestamp and body hash; anything outside ±30 s is rejected, which blocks replays.' },
      { t: 'Content-addressed chunks', b: 'A chunk’s id is the SHA-256 of its encrypted bytes; the receiver re-hashes and rejects mismatches.' },
      { t: 'Prove storage, don’t trust it', b: 'Audits send a random nonce and expect HMAC(nonce, chunk) back; a node that lost the chunk can’t answer.' },
      { t: 'Discovery without a tracker', b: 'One seed address is enough: peers gossip their peer lists every few seconds, with optional mDNS.' },
    ],
    challenges: [
      'Placement under a slow peer: on a 4-node cluster with node-4 delayed 300 ms, tiered rendezvous put none of 60 chunk copies there; random placement put 11.',
      'Healing on real hardware: three laptops on campus Wi-Fi, with every download still matching while one was down.',
    ],
    results: ['About 20 s to detect a dead laptop; about 19 s to refill an empty replacement; 6 s to heal after a rejoin.', '0.85% of a file re-sent after a 1% edit.', '193 automated tests.'],
  },
]
