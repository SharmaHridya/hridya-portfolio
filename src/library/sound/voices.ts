// Every sound in the library is drawn here, sample by sample: no recordings, nothing to download.

export type Take = Float32Array<ArrayBuffer>

/** A small seeded random, so each run of the page makes the same set of takes. */
export function dice(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Two-pole resonator, normalised to roughly unit gain at its peak. */
function ring(rate: number, f: number, q: number) {
  const w = (2 * Math.PI * f) / rate
  const r = Math.exp(-w / (2 * q))
  const a1 = 2 * r * Math.cos(w)
  const a2 = -r * r
  const g = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(2 * w) + r * r)
  let y1 = 0
  let y2 = 0
  return (x: number) => {
    const y = g * x + a1 * y1 + a2 * y2
    y2 = y1
    y1 = y
    return y
  }
}
function low(rate: number, f: number) {
  const k = 1 - Math.exp((-2 * Math.PI * f) / rate)
  let y = 0
  return (x: number) => (y += k * (x - y))
}
const take = (rate: number, seconds: number): Take => new Float32Array(Math.floor(rate * seconds))

function level(x: Take, peak: number) {
  let m = 1e-9
  for (const v of x) m = Math.max(m, Math.abs(v))
  for (let i = 0; i < x.length; i++) x[i] *= peak / m
  return x
}

/** Pink-ish noise whose end runs into its start, for loops. */
export function air(rate: number, seconds: number, seed: number): Take {
  const r = dice(seed)
  const over = Math.floor(rate * 0.5)
  const n = Math.floor(rate * seconds)
  const raw = new Float32Array(n + over)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < raw.length; i++) {
    const w = r() * 2 - 1
    b0 = 0.99765 * b0 + w * 0.099046
    b1 = 0.963 * b1 + w * 0.2965164
    b2 = 0.57 * b2 + w * 1.0526913
    raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18
  }
  const out = take(rate, seconds)
  for (let i = 0; i < out.length; i++) {
    const k = i < over ? i / over : 1
    out[i] = raw[i] * Math.sqrt(k) + (i < over ? raw[n + i] * Math.sqrt(1 - k) : 0)
  }
  return out
}

/** A shoe on wet cobbles (heel, then the scuff of the sole), or on the reading room's boards. */
export function footstep(rate: number, wood: boolean, seed: number): Take {
  const r = dice(seed)
  const out = take(rate, wood ? 0.42 : 0.3)
  const pitch = 0.92 + 0.16 * r()
  const tones = (wood ? [[118, 9, 1], [236, 10, 0.5], [410, 8, 0.28]] : [[640, 4, 0.55], [1480, 5, 0.5], [2700, 4, 0.22]]).map(([f, q, g]) => ({ go: ring(rate, f * pitch, q), g }))
  const grit = ring(rate, wood ? 1500 : 3600, 0.8)
  const soft = low(rate, wood ? 900 : 5200)
  const toe = 0.075 + 0.02 * r()
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const n = r() * 2 - 1
    const heel = n * Math.exp(-t / (wood ? 0.007 : 0.006)) * Math.min(1, t / 0.0012)
    const s = t - toe
    const sole = s > 0 ? n * Math.min(1, s / 0.012) * Math.exp(-s / 0.038) : 0
    let v = Math.sin(2 * Math.PI * (wood ? 78 : 96) * t * (1 - t * 0.9)) * Math.exp(-t / (wood ? 0.055 : 0.028)) * (wood ? 0.6 : 0.34) * Math.min(1, t / 0.002)
    for (const { go, g } of tones) v += go(heel * 9 + sole * (wood ? 0.6 : 1.6)) * g
    v += grit(sole) * (wood ? 0.12 : 0.5)
    out[i] = soft(v) * Math.min(1, (out.length - i) / (rate * 0.03))
  }
  return level(out, 0.8)
}

/** An old door on its hinges: the iron sticks and slips, faster as the door swings faster, and the oak rings with it. */
export function creak(rate: number, seconds: number, seed: number): Take {
  const r = dice(seed)
  const out = take(rate, seconds)
  const body = [
    [310, 14, 0.7],
    [560, 18, 1],
    [905, 22, 0.8],
    [1480, 24, 0.42],
    [2350, 20, 0.16],
  ].map(([f, q, g]) => ({ go: ring(rate, f * (0.95 + 0.1 * r()), q), g }))
  const hush = low(rate, 3000)
  const rub = ring(rate, 240, 1.2)
  let phase = 0
  let next = 1
  let hit = 0
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length
    const speed = Math.sin(Math.PI * u) ** 1.3
    // Two groans with a hesitation between them.
    const groan = Math.min(1, 1.25 * Math.exp(-(((u - 0.3) / 0.16) ** 2)) + 0.85 * Math.exp(-(((u - 0.7) / 0.13) ** 2)))
    phase += (26 + 74 * speed + 9 * Math.sin(u * 21)) / rate
    if (phase >= next) {
      next += 0.82 + 0.36 * r()
      hit = 0.6 + 0.8 * r()
    }
    const x = hit
    hit *= 0.55
    let v = 0
    for (const { go, g } of body) v += go(x * groan * 6) * g
    out[i] = hush(v) + rub(r() * 2 - 1) * speed * 0.10
  }
  return level(out, 0.7)
}

/** The soft knock of a heavy leaf coming to rest. */
export function thud(rate: number, seed: number): Take {
  const r = dice(seed)
  const out = take(rate, 0.6)
  const a = ring(rate, 74, 6)
  const b = ring(rate, 168, 7)
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const x = (r() * 2 - 1) * Math.exp(-t / 0.012) * Math.min(1, t / 0.003)
    out[i] = (a(x) * 1.2 + b(x) * 0.6) * Math.min(1, (out.length - i) / (rate * 0.1))
  }
  return level(out, 0.8)
}

/** A blackbird in the dusk: a few round, sliding notes, sometimes ending in a small twitter. */
export function song(rate: number, seed: number): Take {
  const r = dice(seed)
  const notes: { at: number; d: number; f0: number; f1: number; v: number; g: number }[] = []
  let at = 0.02
  const n = 3 + Math.floor(r() * 4)
  let f = 1900 + 500 * r()
  for (let i = 0; i < n; i++) {
    const d = 0.11 + 0.17 * r()
    const to = Math.min(3100, Math.max(1650, f * (0.8 + 0.45 * r())))
    notes.push({ at, d, f0: f, f1: to, v: r() * 26, g: 0.6 + 0.4 * r() })
    at += d + 0.03 + 0.09 * r()
    f = Math.min(3000, Math.max(1700, to * (0.82 + 0.4 * r())))
  }
  if (r() < 0.55)
    for (let i = 0; i < 5; i++) {
      const g = 0.16 + 0.1 * r()
      notes.push({ at, d: 0.035 + 0.02 * r(), f0: 3400 + 900 * r(), f1: 3000 + 1500 * r(), v: 0, g })
      at += 0.055 + 0.02 * r()
    }
  const out = take(rate, at + 0.1)
  for (const k of notes) {
    let p = 0
    const s = Math.floor(k.at * rate)
    const m = Math.floor(k.d * rate)
    for (let i = 0; i < m && s + i < out.length; i++) {
      const u = i / m
      const hz = k.f0 + (k.f1 - k.f0) * u * u * (3 - 2 * u) + k.v * Math.sin(2 * Math.PI * 23 * (i / rate))
      p += (2 * Math.PI * hz) / rate
      const env = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7
      out[s + i] += (Math.sin(p) + 0.09 * Math.sin(2 * p) + 0.03 * Math.sin(3 * p)) * env * k.g
    }
  }
  return level(out, 0.6)
}

/** The grandfather clock: tick, tock, and the wooden case around them. */
export function clock(rate: number): Take {
  const r = dice(5)
  const out = take(rate, 2)
  for (const [start, up] of [
    [0, 1],
    [1, 0.84],
  ]) {
    const bits = [
      [2150 * up, 26, 0.5],
      [3300 * up, 20, 0.18],
      [410 * up, 9, 0.9],
      [190 * up, 7, 0.7],
    ].map(([f, q, g]) => ({ go: ring(rate, f, q), g }))
    const s = Math.floor(start * rate)
    for (let i = 0; i < rate * 0.4; i++) {
      const t = i / rate
      const x = (r() * 2 - 1) * Math.exp(-t / 0.0025) + 0.35 * (r() * 2 - 1) * (t > 0.028 ? Math.exp(-(t - 0.028) / 0.002) : 0)
      for (const { go, g } of bits) out[s + i] += go(x) * g * Math.min(1, (0.4 - t) / 0.05)
    }
  }
  return level(out, 0.5)
}

/** Someone turning a page. */
export function page(rate: number, seed: number): Take {
  const r = dice(seed)
  const d = 0.34 + 0.14 * r()
  const out = take(rate, d)
  const a = ring(rate, 2600, 1)
  const b = ring(rate, 5200, 1.1)
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length
    const n = r() * 2 - 1
    const crackle = r() < 0.004 ? (r() * 2 - 1) * 5 : 0
    const env = Math.exp(-(((u - 0.32) / 0.2) ** 2)) + 0.55 * Math.exp(-(((u - 0.78) / 0.09) ** 2))
    out[i] = (a(n + crackle) + 0.7 * b(n)) * env
  }
  return level(out, 0.5)
}

/** The tail of a space: a decaying wash, darker as it fades. Left and right differ, so it sits around the listener. */
export function room(rate: number, seconds: number, bright: number, seed: number): Take {
  const r = dice(seed)
  const out = take(rate, seconds)
  let y = 0
  for (let i = 0; i < out.length; i++) {
    const u = i / out.length
    const k = 1 - Math.exp((-2 * Math.PI * bright * (1 - 0.8 * u)) / rate)
    y += k * ((r() * 2 - 1) * Math.exp(-6.2 * u) - y)
    out[i] = y * Math.min(1, i / (rate * 0.004))
  }
  return out
}
