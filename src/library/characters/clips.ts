import * as THREE from 'three'

// The librarian's animations were exported back to back, and the first key of each still holds the pose the one before
// it ended in. Played on a loop, that is a flash of the wrong pose every time round (her head dropping to her chest).
// Each clip's first key is replaced here: with the last for clips that loop, since those end where they begin, and with
// the second for those played once. Every clip also starts a frame late, which is taken off.

const ONCE = new Set(['desk_notice', 'wave'])
const mended = new WeakMap<THREE.AnimationClip[], THREE.AnimationClip[]>()

export function mendClips(clips: THREE.AnimationClip[]) {
  const done = mended.get(clips)
  if (done) return done
  const out = clips.map((clip) => {
    const start = Math.min(...clip.tracks.map((t) => t.times[0]))
    const tracks = clip.tracks.map((track) => {
      const size = track.getValueSize()
      const times = Float32Array.from(track.times, (t) => t - start)
      const values = Float32Array.from(track.values)
      if (times.length > 2) {
        const from = ONCE.has(clip.name) ? size : values.length - size
        values.copyWithin(0, from, from + size)
      }
      const t = track.clone()
      t.times = times
      t.values = values
      return t
    })
    return new THREE.AnimationClip(clip.name, clip.duration - start, tracks)
  })
  mended.set(clips, out)
  return out
}
