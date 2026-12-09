// The hero's "pick a box" pile: one box per section of the home page, in page order.
// `id` must match a section id on the home page; the claw scrolls there after lifting the box.

export type BoxTone = 'tangerine' | 'paper' | 'cobalt' | 'lavender'

export type HeroBox = {
  id: string
  number: string
  /** Two lines printed on the box. */
  label: [string, string]
  caption: string
  tone: BoxTone
}

export const heroBoxes: HeroBox[] = [
  { id: 'about', number: '01', label: ['About', 'me'], caption: 'Who keeps asking all the questions', tone: 'tangerine' },
  { id: 'projects', number: '02', label: ['The', 'work'], caption: 'Five builds, each with a playable miniature', tone: 'paper' },
  { id: 'lab', number: '03', label: ['Curiosity', 'lab'], caption: 'A live gradient-descent playground', tone: 'cobalt' },
  { id: 'workspace', number: '04', label: ['Open', 'workspace'], caption: 'Live GitHub and LeetCode activity', tone: 'tangerine' },
  { id: 'process', number: '05', label: ['How I', 'think'], caption: 'Five words that make one loop', tone: 'paper' },
  { id: 'beyond', number: '06', label: ['Beyond', 'code'], caption: 'Debates, MUN and rabbit holes', tone: 'lavender' },
  { id: 'journey', number: '07', label: ['The', 'journey'], caption: 'Milestones, still in progress', tone: 'paper' },
  { id: 'contact', number: '08', label: ['Say', 'hello'], caption: 'Straight to my inbox', tone: 'tangerine' },
]
