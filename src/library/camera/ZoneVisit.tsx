import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { useLibrary } from '../store'
import { stopOf, tourScroll } from '../tour'
import { LAYOUT } from '../world/worldLayout'
import { shelfView } from './shelfView'
import { glide } from './tourPath'

// Opening a shelf takes you to it: a quick glide across the room that ends with the shelf framed in the part of the
// screen its panel leaves free. Closing the panel leaves you standing there (or returns to the tour, see Tour.tsx).

export function ZoneVisit() {
  const get = useThree((s) => s.get)
  const zone = useLibrary((s) => (s.entry === 'inside' ? s.zone : null))
  // A book just taken down has the whole screen; its case study opens in the panel afterwards.
  const panel = useLibrary((s) => !s.book || s.reading)

  useEffect(() => {
    if (!zone) return
    if (!LAYOUT.zones[zone]) return
    const s = useLibrary.getState()
    // Already being shown around: don't also start the welcome over the open panel.
    if (s.greeting === 'approaching' || (zone === 'reception' && s.greeting === 'pending')) s.setGreeting('done')
    // The tour picks up from this shelf.
    tourScroll.at = tourScroll.to = stopOf(zone)
    s.setStop(stopOf(zone))

    const { camera, size } = get()
    return glide(camera, shelfView(zone, size, panel))
  }, [zone, panel, get])

  return null
}
