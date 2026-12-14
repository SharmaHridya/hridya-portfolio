import { useSyncExternalStore } from 'react'

/**
 * Whether the first-visit intro is playing. The navbar stays out of the way until it ends.
 * The "seen" flag in localStorage lets returning visitors skip straight to the short version.
 */
const KEY = 'hp-intro-seen'

/** Whether the long intro should play: a first visit, arriving at the top of the home page, with motion allowed. */
export function wantsLongIntro() {
  if (typeof window === 'undefined') return false
  return (
    window.location.pathname === '/' &&
    !window.location.hash &&
    window.scrollY < 10 &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !hasSeenIntro()
  )
}

// Decided before the first render, so the navbar never flashes in and back out.
let playing = wantsLongIntro()
const listeners = new Set<() => void>()

export function setIntroPlaying(v: boolean) {
  if (playing === v) return
  playing = v
  listeners.forEach((l) => l())
}

export function useIntroPlaying() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => playing,
    () => false,
  )
}

export function hasSeenIntro() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return true
  }
}

export function markIntroSeen() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* private mode: the long intro just plays again next time */
  }
}
