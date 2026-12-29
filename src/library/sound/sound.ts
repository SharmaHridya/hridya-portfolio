import { approach, MIST } from '../approach'
import { useLibrary } from '../store'
import * as V from './voices'

// The library's sound: a cold breeze and the visitor's own steps outside, dulled while the glass is misted; boards, a
// clock and turning pages inside. It is made only after the visitor has pressed something, and one switch turns all of it off.

type At = [number, number, number]
const TREES: At[] = [
  [-6.5, 4, 14],
  [6.5, 4, 13],
]
const CLOCK: At = [1.25, 1.5, -4.65]
const HINGES: At[] = [
  [-0.95, 1.4, 6.2],
  [0.95, 1.4, 6.2],
]
const READERS: At[] = [
  [0.77, 1, 0.5],
  [-5.4, 1, -2.1],
  [4.04, 1, -4.1],
]
/** What creaks and lands on the way in, and how far along the walk it does. */
const MOVES: { when: number; what: 'creaks' | 'thuds'; which: number; loud: number; speed: number; at: At }[] = [
  { when: 0.13, what: 'creaks', which: 1, loud: 0.12, speed: 1.35, at: [-1.5, 1, 19.2] },
  { when: 0.145, what: 'creaks', which: 0, loud: 0.1, speed: 1.5, at: [1.5, 1, 19.2] },
  { when: 0.7, what: 'creaks', which: 0, loud: 0.2, speed: 1, at: HINGES[0] },
  { when: 0.715, what: 'creaks', which: 1, loud: 0.13, speed: 1, at: HINGES[1] },
  { when: 0.875, what: 'thuds', which: 0, loud: 0.26, speed: 1, at: HINGES[0] },
  { when: 0.885, what: 'thuds', which: 1, loud: 0.26, speed: 1, at: HINGES[1] },
]
const LOUD = 1.05

const smooth = (x: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

/** Everything that is heard, worked out as numbers. It takes a moment, so it is done a piece at a time before it is needed. */
const RATE = 44100
const many = (n: number, f: (seed: number) => V.Take) => Array.from({ length: n }, (_, i) => () => f(i * 17 + 3))
const SCORE = {
  stone: many(5, (s) => V.footstep(RATE, false, s)),
  wood: many(3, (s) => V.footstep(RATE, true, s)),
  pages: many(3, (s) => V.page(RATE, s)),
  creaks: many(2, (s) => V.creak(RATE, 1.6, s + 40)),
  thuds: many(2, (s) => V.thud(RATE, s)),
  garden: [() => V.room(RATE, 1.1, 2600, 1), () => V.room(RATE, 1.1, 2600, 2)],
  hall: [() => V.room(RATE, 1.7, 3400, 3), () => V.room(RATE, 1.7, 3400, 4)],
  air: [() => V.air(RATE, 9, 11), () => V.air(RATE, 9, 12)],
  leaves: TREES.map((_, i) => () => V.air(RATE, 7, 21 + i)),
  clock: [() => V.clock(RATE)],
}
type Part = keyof typeof SCORE
const written = new Map<string, V.Take>()
function take(part: Part, i: number) {
  const key = part + i
  let t = written.get(key)
  if (!t) written.set(key, (t = SCORE[part][i]()))
  return t
}
/** Writes the next piece that is still missing; false once there are none. */
export function rehearse() {
  if (!useLibrary.getState().sound) return false
  for (const part of Object.keys(SCORE) as Part[])
    for (let i = 0; i < SCORE[part].length; i++)
      if (!written.has(part + i)) {
        take(part, i)
        return true
      }
  return false
}

class Sound {
  ctx: AudioContext
  master: GainNode
  private outside: GainNode
  private muffle: BiquadFilterNode
  private inside: GainNode
  private garden: ConvolverNode
  private hall: ConvolverNode
  private gusts: { g: GainNode; low: number; high: number }[] = []
  private takes: Record<'stone' | 'wood' | 'pages' | 'creaks' | 'thuds', AudioBuffer[]>
  private gust = 0
  private page = 9
  /** How far along the walk they were last heard. */
  private was = 0
  private heard = -1

  constructor() {
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }))
    const buffer = (...ch: V.Take[]) => {
      const b = ctx.createBuffer(ch.length, ch[0].length, RATE)
      ch.forEach((c, i) => b.copyToChannel(c, i))
      return b
    }
    const some = (part: Part) => SCORE[part].map((_, i) => buffer(take(part, i)))
    this.takes = { stone: some('stone'), wood: some('wood'), pages: some('pages'), creaks: some('creaks'), thuds: some('thuds') }
    const squeeze = ctx.createDynamicsCompressor()
    squeeze.threshold.value = -14
    squeeze.ratio.value = 3
    // Below this small speakers only rumble.
    const floor = ctx.createBiquadFilter()
    floor.type = 'highpass'
    floor.frequency.value = 85
    floor.connect(squeeze)
    this.master = this.gain(0, floor)
    squeeze.connect(ctx.destination)
    this.outside = this.gain(1, this.master)
    this.muffle = ctx.createBiquadFilter()
    this.muffle.type = 'lowpass'
    this.muffle.frequency.value = 18000
    this.muffle.connect(this.outside)
    this.inside = this.gain(0, this.master)
    this.garden = ctx.createConvolver()
    this.garden.buffer = buffer(take('garden', 0), take('garden', 1))
    this.garden.connect(this.gain(0.5, this.muffle))
    this.hall = ctx.createConvolver()
    this.hall.buffer = buffer(take('hall', 0), take('hall', 1))
    this.hall.connect(this.gain(0.6, this.master))

    const loop = (b: AudioBuffer, to: AudioNode, at = 0) => {
      const s = ctx.createBufferSource()
      s.buffer = b
      s.loop = true
      s.connect(to)
      s.start(0, at)
    }
    const filter = (type: BiquadFilterType, f: number, q: number, to: AudioNode) => {
      const n = ctx.createBiquadFilter()
      n.type = type
      n.frequency.value = f
      n.Q.value = q
      n.connect(to)
      return n
    }
    // The breeze: slow air, wide.
    const air = buffer(take('air', 0), take('air', 1))
    const breeze = this.gain(0.12, this.muffle)
    this.gusts.push({ g: breeze, low: 0.07, high: 0.24 })
    loop(air, filter('lowpass', 420, 0.4, breeze))
    // Leaves: the bright edge of the same air, up in the two maples.
    TREES.forEach((at, i) => {
      const leaves = this.gain(0.05, this.place(at, this.muffle, 5))
      this.gusts.push({ g: leaves, low: 0.05, high: 0.42 })
      loop(buffer(take('leaves', i)), filter('highpass', 2400, 0.5, filter('peaking', 5200, 0.8, leaves)), i * 2)
    })
    // Indoors: the hush of a big room, and the clock at the far wall.
    loop(air, filter('lowpass', 210, 0.3, this.gain(0.075, this.inside)), 4)
    const clock = this.gain(0.5, this.inside)
    clock.connect(this.gain(0.35, this.hall))
    loop(buffer(take('clock', 0)), this.place(CLOCK, clock, 3))
  }

  private gain(v: number, to: AudioNode) {
    const g = this.ctx.createGain()
    g.gain.value = v
    g.connect(to)
    return g
  }
  private place(at: At, to: AudioNode, near = 2) {
    const p = this.ctx.createPanner()
    p.panningModel = 'equalpower'
    p.distanceModel = 'inverse'
    p.refDistance = near
    p.positionX.value = at[0]
    p.positionY.value = at[1]
    p.positionZ.value = at[2]
    p.connect(to)
    return p
  }
  private play(b: AudioBuffer, volume: number, to: AudioNode, o: { at?: At; near?: number; speed?: number; wet?: AudioNode; echo?: number } = {}) {
    const s = this.ctx.createBufferSource()
    s.buffer = b
    s.playbackRate.value = o.speed ?? 1
    const g = this.gain(volume, o.at ? this.place(o.at, to, o.near) : to)
    s.connect(g)
    if (o.wet) g.connect(this.gain(o.echo ?? 0.3, o.wet))
    s.start()
  }

  fade(on: boolean) {
    const t = this.ctx.currentTime
    if (on) void this.ctx.resume()
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(on ? LOUD : 0, t, on ? 0.5 : 0.08)
    if (!on) window.setTimeout(() => !useLibrary.getState().sound && void this.ctx.suspend(), 500)
  }

  /** Called every frame with where the visitor stands and faces. */
  hear(x: number, y: number, z: number, fx: number, fz: number, now: number) {
    if (this.ctx.state !== 'running') return
    const l = this.ctx.listener
    const t = this.ctx.currentTime
    if (l.positionX) {
      l.positionX.value = x
      l.positionY.value = y
      l.positionZ.value = z
      l.forwardX.value = fx
      l.forwardY.value = 0
      l.forwardZ.value = fz
    } else {
      l.setPosition(x, y, z)
      l.setOrientation(fx, 0, fz, 0, 1, 0)
    }
    // Through the doorway the garden drops away behind and the room takes over.
    const out = smooth(z, 3.6, 7.6)
    // Behind the misted glass it is all a little far away.
    const clear = useLibrary.getState().entry === 'inside' ? 1 : smooth(approach.at, 0, MIST)
    if (Math.abs(z + clear * 10 - this.heard) > 0.001 || t < 1) {
      this.outside.gain.setTargetAtTime(0.07 + 0.93 * out, t, 0.08)
      this.muffle.frequency.setTargetAtTime(700 + 17000 * out * out * (0.04 + 0.96 * clear * clear), t, 0.08)
      this.inside.gain.setTargetAtTime(1 - out, t, 0.12)
      this.heard = z + clear * 10
    }
    if (now > this.gust) {
      const k = Math.random() ** 1.6
      this.gusts.forEach(({ g, low, high }, i) => g.gain.setTargetAtTime(low + (high - low) * k * rand(0.75, 1), t + (i ? 0.25 * i : 0), rand(0.9, 1.7)))
      this.gust = now + rand(2.2, 4.8)
    }
    if (this.page === 9) this.page = now + 9
    if (now > this.page) {
      if (out < 0.2) this.play(pick(this.takes.pages), 0.16, this.inside, { at: pick(READERS), near: 2, speed: rand(0.9, 1.1), wet: this.hall, echo: 0.3 })
      this.page = now + rand(11, 26)
    }
    // The gate and then the doors, as the visitor's walk brings them round (camera/Entrance.tsx).
    const at = approach.at
    if (useLibrary.getState().entry === 'entering' && at > this.was && at - this.was < 0.1)
      for (const m of MOVES) if (this.was < m.when && at >= m.when) this.play(this.takes[m.what][m.which], m.loud, this.master, { at: m.at, near: 3, speed: m.speed, wet: m.when < 0.5 ? this.garden : this.hall, echo: 0.35 })
    this.was = at
  }

  /** One footstep: on the cobbles, or once inside on the boards. */
  step(z: number) {
    if (this.ctx.state !== 'running') return
    const wood = z < 6.1
    this.play(pick(wood ? this.takes.wood : this.takes.stone), (wood ? 0.38 : 0.42) * rand(0.8, 1), this.master, { speed: rand(0.94, 1.06), wet: wood ? this.hall : this.garden, echo: wood ? 0.35 : 0.12 })
  }
}

let sound: Sound | null = null
/** Wakes the sound if the visitor wants it. Browsers allow this only after a click, a tap or a key press; scrolling is
 *  not enough. */
function wake() {
  const s = useLibrary.getState()
  if (!s.sound || document.hidden || navigator.userActivation?.hasBeenActive === false) return
  try {
    sound ??= new Sound()
    sound.fade(true)
    if (import.meta.env.DEV) (window as unknown as { __sound: Sound }).__sound = sound
  } catch (e) {
    console.warn('No sound in this browser', e)
  }
}

/** Follows the visitor's choices: setting off starts the sound, the switch turns it on or off. */
export function listen() {
  let asked = false // they have set off, or pressed the switch
  const stop = useLibrary.subscribe((s, was) => {
    if (was.intro && !s.intro) {
      asked = true
      wake()
    }
    if (s.sound !== was.sound) {
      asked = true
      if (s.sound) wake()
      else sound?.fade(false)
    }
  })
  // Some browsers hold the sound back until the next press.
  const press = () => asked && useLibrary.getState().sound && sound?.ctx.state !== 'running' && wake()
  const hide = () => {
    if (document.hidden) void sound?.ctx.suspend()
    else if (asked && useLibrary.getState().sound) void sound?.ctx.resume()
  }
  window.addEventListener('pointerdown', press)
  window.addEventListener('keydown', press)
  document.addEventListener('visibilitychange', hide)
  return () => {
    stop()
    window.removeEventListener('pointerdown', press)
    window.removeEventListener('keydown', press)
    document.removeEventListener('visibilitychange', hide)
    sound?.fade(false)
  }
}

export const hear = (x: number, y: number, z: number, fx: number, fz: number, now: number) => sound?.hear(x, y, z, fx, fz, now)
export const step = (z: number) => sound?.step(z)
