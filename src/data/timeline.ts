// Journey milestones. Months come from GitHub repository history; add new milestones at the end. Keep titles to a few
// words: the learning log shows only those until a stop is opened.

/** The drawing beside a milestone; they are in library/ui/Journey.tsx. */
export type Sketch = 'campus' | 'tree' | 'browser' | 'atom' | 'quill' | 'satellite' | 'cart' | 'protractor' | 'lens' | 'scatter' | 'network' | 'mountains' | 'pennant'

export type Milestone = {
  when: string
  year: string
  title: string
  sketch: Sketch
  description: string
  related?: { label: string; href: string }
  tags: string[]
  /** Set in the timeline's contrasting (mustard) colour: the turning points rather than the steps. */
  highlight?: boolean
}

export const milestones: Milestone[] = [
  {
    when: '2025',
    year: '2025',
    title: 'NIT Jalandhar',
    sketch: 'campus',
    description: 'Started a B.Tech in Instrumentation & Control Engineering at NIT Jalandhar.',
    tags: ['B.Tech, Instrumentation & Control', 'Dr B R Ambedkar NIT Jalandhar', 'CGPA 8.44 · 2025–26'],
    highlight: true,
  },
  {
    when: '2025 →',
    year: '2025',
    title: 'C++ and algorithms',
    sketch: 'tree',
    description: 'Learning C and C++, then practising data structures and algorithms on LeetCode, mostly in C++.',
    related: { label: 'LeetCode', href: 'https://leetcode.com/u/hridyas_33/' },
    tags: ['C', 'C++', 'DSA'],
  },
  {
    when: 'Mar 2026',
    year: '2026',
    title: 'First things in the browser',
    sketch: 'browser',
    description: 'A burst of small JavaScript builds: Ludo, a drum kit, Simon, a QR-code generator, a currency converter.',
    related: { label: 'js_mini_projects', href: 'https://github.com/SharmaHridya/js_mini_projects' },
    tags: ['JavaScript', 'DOM'],
  },
  {
    when: 'Mar – Jun 2026',
    year: '2026',
    title: 'React',
    sketch: 'atom',
    description: 'React, routing and Redux Toolkit through counters, a to-do list and a full notes app.',
    related: { label: 'Notes App', href: 'https://github.com/SharmaHridya/Notes-app' },
    tags: ['React', 'Redux'],
  },
  {
    when: 'Jun – Jul 2026',
    year: '2026',
    title: 'Building Inkwell',
    sketch: 'quill',
    description: 'A blogging platform with auth, rich text, image storage and protected routes.',
    related: { label: 'Inkwell', href: '/projects/inkwell' },
    tags: ['Appwrite', 'Redux Toolkit'],
  },
  {
    when: 'Jun – Jul 2026',
    year: '2026',
    title: 'ISRO hackathon',
    sketch: 'satellite',
    description: 'Bharatiya Antariksh Hackathon: an urban-heat simulator built from satellite data, in a team of four.',
    related: { label: 'Urban Heat Simulator', href: '/projects/urban-heat-simulator' },
    tags: ['Hackathon', 'Geospatial'],
  },
  {
    when: 'Jul 2026',
    year: '2026',
    title: 'Building CartVerse',
    sketch: 'cart',
    description: 'FastAPI, PostgreSQL, migrations, auth and transactions, deployed across three providers.',
    related: { label: 'CartVerse', href: '/projects/cartverse' },
    tags: ['FastAPI', 'PostgreSQL'],
  },
  {
    when: 'Aug – Oct 2026',
    year: '2026',
    title: 'HSN Matcher',
    sketch: 'lens',
    description: 'Vector search in pgvector with an LLM reranker, built at 180 Degrees Consulting.',
    related: { label: 'HSN Matcher', href: '/projects/hsn-matcher' },
    tags: ['pgvector', 'LLM'],
  },
  {
    when: 'Oct 2026',
    year: '2026',
    title: 'Machine learning',
    sketch: 'scatter',
    description: 'NumPy and Pandas, then regression, feature scaling and classification from first principles.',
    related: { label: 'ML-fundamentals', href: 'https://github.com/SharmaHridya/ML-fundamentals' },
    tags: ['NumPy', 'scikit-learn'],
  },
  {
    when: 'Nov 2026',
    year: '2026',
    title: 'Peer-to-peer storage',
    sketch: 'network',
    description: 'Built the node and network layer of a four-person peer-to-peer storage system.',
    related: { label: 'P2P Storage', href: '/projects/p2p-cloud-storage' },
    tags: ['P2P', 'Python'],
  },
  {
    when: 'Sep 2026',
    year: '2026',
    title: '180 Degrees Consulting',
    sketch: 'protractor',
    description: 'The student chapter that takes on pro bono projects for NGOs and social enterprises.',
    tags: ['180DC', 'NIT Jalandhar'],
    highlight: true,
  },
  {
    when: 'Dec 2026',
    year: '2026',
    title: 'Intern at IIT Mandi',
    sketch: 'mountains',
    description: 'An internship at IIT Mandi, up in the hills of Himachal Pradesh.',
    tags: ['Internship', 'IIT Mandi'],
    highlight: true,
  },
  {
    when: 'Now',
    year: '2026',
    title: 'Member of XCEED',
    sketch: 'pennant',
    description: 'Part of XCEED at NIT Jalandhar.',
    tags: ['XCEED', 'NIT Jalandhar'],
    highlight: true,
  },
]

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** Sort key from free-text dates like "Mar – Jun 2026", "2025 →" or "Sep 2026": year, then first month. "Now" is the latest. */
function dateKey(when: string) {
  if (when === 'Now') return Infinity
  const year = Number(when.match(/\d{4}/)?.[0] ?? 0)
  const month = MONTHS.findIndex((m) => when.includes(m))
  return year * 12 + (month < 0 ? 0 : month)
}

/** Newest first. */
export const byDate = (list: Milestone[]) =>
  list
    .map((m, i) => ({ m, i, at: dateKey(m.when) }))
    .sort((a, b) => (a.at === b.at ? b.i - a.i : b.at - a.at))
    .map(({ m }) => m)
