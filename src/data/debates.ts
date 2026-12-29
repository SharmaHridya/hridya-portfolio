// The debates in the chess corner. Both sides get two short lines (under ten words reads best), and neither is presented
// as Hridya's opinion. To add your own verdict to one, fill in `mine`.

export type Side = { name: string; points: [string, string] }
export type Debate = {
  id: string
  question: string
  /** White, then Black. */
  sides: [Side, Side]
  /** Your own take, in a sentence. Shown once the game is over. */
  mine?: string
}

export const debates: Debate[] = [
  {
    id: 'ai-creativity',
    question: 'Will AI replace creativity or amplify it?',
    sides: [
      { name: 'Amplify it', points: ['Cameras didn’t end painting.', 'Ideas are cheap now. Taste isn’t.'] },
      { name: 'Replace it', points: ['Beginners lose the work they learn from.', 'It pulls everything towards the average.'] },
    ],
  },
  {
    id: 'efficiency',
    question: 'Should technology always put efficiency first?',
    sides: [
      { name: 'Always', points: ['Waste costs energy, money and time.', '“Resilience” is often an excuse for bloat.'] },
      { name: 'Not always', points: ['No slack means no plan B.', 'Spare copies look wasteful until a disk dies.'] },
    ],
  },
  {
    id: 'open-source',
    question: 'Is open source the future?',
    sides: [
      { name: 'Yes', points: ['Linux, Python, React. It’s already here.', 'Anyone can check the code.'] },
      { name: 'No', points: ['Maintainers burn out while companies profit.', 'Some of the best AI models are closed.'] },
    ],
  },
  {
    id: 'machines-understand',
    question: 'Can machines understand creativity?',
    sides: [
      { name: 'They can', points: ['They can explain why a joke works.', 'We judge people by what they do, too.'] },
      { name: 'They can’t', points: ['Spotting a pattern isn’t living it.', 'Creating starts with wanting something.'] },
    ],
  },
  {
    id: 'how-vs-use',
    question: 'What matters more: how it works, or how to use it?',
    sides: [
      { name: 'How it works', points: ['It’s how you fix it when it breaks.', 'Build it once and the magic goes away.'] },
      { name: 'How to use it', points: ['Nobody knows every layer.', 'Shipped beats studied.'] },
    ],
  },
]
