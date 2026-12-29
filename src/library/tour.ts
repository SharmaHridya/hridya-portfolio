import { profile } from '../data/profile'
import type { ZoneId } from './world/layout'

// The guided tour: scrolling carries the visitor from stop to stop, in an order that walks once around the room without
// doubling back. Words only (no three.js here, the overlays import it too); camera poses are in camera/tourPath.ts.

export type Stop = {
  id: ZoneId | 'enter'
  /** Short name in the navigation pill. */
  label: string
  title: string
  caption: string
  /** Button that opens the shelf. Reception has the librarian say hello instead. */
  action?: string
}

export const STOPS: Stop[] = [
  { id: 'enter', label: 'Entrance', title: 'Come in.', caption: 'Keep scrolling and the library will show you round.' },
  { id: 'reception', label: 'About', title: 'I’m Hridya.', caption: `Instrumentation and Control at ${profile.college}. Software, machine learning and a good argument.`, action: 'Say hello' },
  { id: 'projects', label: 'Projects', title: 'Take one down.', caption: 'Five case studies on the shelf. Pick any book.', action: 'See all five' },
  { id: 'research', label: 'Notebooks', title: 'Still learning.', caption: 'What I’m studying, kept as I go.', action: 'Open the notebooks' },
  { id: 'computer', label: 'Live', title: 'Right now.', caption: 'My GitHub and LeetCode, live from this desk.', action: 'Wake the screen' },
  { id: 'lounge', label: 'Books', title: 'Lines that stayed.', caption: 'One sentence from each book I couldn’t put down.', action: 'Sit and read' },
  { id: 'chess', label: 'Debates', title: 'Both sides.', caption: 'Questions worth arguing from either chair.', action: 'Pick a side' },
  { id: 'achievements', label: 'Wall', title: 'On the wall.', caption: 'Model UN, debates and the turning points.', action: 'Look closer' },
  { id: 'contact', label: 'Contact', title: 'Let’s talk.', caption: 'Pick up any of these papers and it starts the letter for you.', action: 'Write to me' },
]

export const stopOf = (id: Stop['id']) => STOPS.findIndex((s) => s.id === id)

/** Where the scroll is along the tour, in stops. Written by the wheel, read every frame by the camera. */
export const tourScroll = { at: 0, to: 0 }
