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
  { id: 'enter', label: 'Entrance', title: 'Welcome', caption: 'Keep scrolling to look around.' },
  { id: 'reception', label: 'About', title: 'I’m Hridya', caption: `Instrumentation & Control Engineering, ${profile.college}`, action: 'Say hello' },
  { id: 'projects', label: 'Projects', title: 'Projects', caption: 'Five case studies. Pick a book to open it.', action: 'See all five' },
  { id: 'research', label: 'Journey', title: 'My journey', caption: 'What I’ve done, month by month.', action: 'See the journey' },
  { id: 'computer', label: 'Live', title: 'Live stats', caption: 'My GitHub and LeetCode, up to date.', action: 'Open the screen' },
  { id: 'lounge', label: 'Books', title: 'Books', caption: 'A line from each of my favourites.', action: 'See the books' },
  { id: 'chess', label: 'Debates', title: 'Debates', caption: 'Questions argued from both sides.', action: 'Pick a side' },
  { id: 'achievements', label: 'Wall', title: 'Achievements', caption: 'Debates, Model UN and milestones.', action: 'Look closer' },
  { id: 'contact', label: 'Contact', title: 'Contact', caption: 'Send me a message.', action: 'Write to me' },
]

export const stopOf = (id: Stop['id']) => STOPS.findIndex((s) => s.id === id)

/** Where the scroll is along the tour, in stops. Written by the wheel, read every frame by the camera. */
export const tourScroll = { at: 0, to: 0 }
