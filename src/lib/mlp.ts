/**
 * A small multilayer perceptron for two-dimensional binary classification, trained in the browser.
 * tanh hidden layers, a sigmoid output, binary cross-entropy loss and full-batch Adam. Small enough to train
 * at 60 frames a second, which is the point: you can watch the decision boundary move.
 */

export type Point = { x: number; y: number; c: 0 | 1 }

/** Deterministic pseudo-random numbers, so a reset always starts from the same weights. */
export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class MLP {
  readonly sizes: number[]
  /** W[l] is sizes[l+1] × sizes[l], row-major. */
  W: Float64Array[] = []
  b: Float64Array[] = []
  private mW: Float64Array[] = []
  private vW: Float64Array[] = []
  private mb: Float64Array[] = []
  private vb: Float64Array[] = []
  private t = 0
  epoch = 0
  loss = NaN

  constructor(sizes: number[], seed = 7) {
    this.sizes = sizes
    const r = rng(seed)
    for (let l = 0; l < sizes.length - 1; l++) {
      const nIn = sizes[l]
      const nOut = sizes[l + 1]
      const scale = Math.sqrt(1 / nIn)
      const w = new Float64Array(nIn * nOut)
      for (let i = 0; i < w.length; i++) w[i] = (r() * 2 - 1) * scale * 1.7
      this.W.push(w)
      this.b.push(new Float64Array(nOut))
      this.mW.push(new Float64Array(w.length))
      this.vW.push(new Float64Array(w.length))
      this.mb.push(new Float64Array(nOut))
      this.vb.push(new Float64Array(nOut))
    }
  }

  /** All layer activations for one input, input layer first. */
  forward(x: number, y: number): Float64Array[] {
    const acts: Float64Array[] = [Float64Array.of(x, y)]
    for (let l = 0; l < this.W.length; l++) {
      const a = acts[l]
      const nIn = this.sizes[l]
      const nOut = this.sizes[l + 1]
      const out = new Float64Array(nOut)
      const w = this.W[l]
      const last = l === this.W.length - 1
      for (let j = 0; j < nOut; j++) {
        let z = this.b[l][j]
        for (let i = 0; i < nIn; i++) z += w[j * nIn + i] * a[i]
        out[j] = last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z)
      }
      acts.push(out)
    }
    return acts
  }

  predict(x: number, y: number) {
    const acts = this.forward(x, y)
    return acts[acts.length - 1][0]
  }

  /** One full-batch Adam step. Returns the mean loss before the step. */
  step(points: Point[], lr = 0.03, l2 = 0.0005) {
    if (points.length === 0) return NaN
    const L = this.W.length
    const gW = this.W.map((w) => new Float64Array(w.length))
    const gb = this.b.map((b) => new Float64Array(b.length))
    let loss = 0
    for (const p of points) {
      const acts = this.forward(p.x, p.y)
      const out = acts[L][0]
      const eps = 1e-9
      loss += -(p.c * Math.log(out + eps) + (1 - p.c) * Math.log(1 - out + eps))
      // Sigmoid + cross-entropy: the output delta is simply (prediction − label).
      let delta = Float64Array.of(out - p.c)
      for (let l = L - 1; l >= 0; l--) {
        const nIn = this.sizes[l]
        const nOut = this.sizes[l + 1]
        const a = acts[l]
        const w = this.W[l]
        for (let j = 0; j < nOut; j++) {
          gb[l][j] += delta[j]
          for (let i = 0; i < nIn; i++) gW[l][j * nIn + i] += delta[j] * a[i]
        }
        if (l > 0) {
          const next = new Float64Array(nIn)
          for (let i = 0; i < nIn; i++) {
            let s = 0
            for (let j = 0; j < nOut; j++) s += w[j * nIn + i] * delta[j]
            next[i] = s * (1 - a[i] * a[i])
          }
          delta = next
        }
      }
    }
    const n = points.length
    this.t++
    const b1 = 0.9
    const b2 = 0.999
    const c1 = 1 - Math.pow(b1, this.t)
    const c2 = 1 - Math.pow(b2, this.t)
    const upd = (p: Float64Array, g: Float64Array, m: Float64Array, v: Float64Array, decay: number) => {
      for (let i = 0; i < p.length; i++) {
        const gi = g[i] / n + decay * p[i]
        m[i] = b1 * m[i] + (1 - b1) * gi
        v[i] = b2 * v[i] + (1 - b2) * gi * gi
        p[i] -= (lr * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8)
      }
    }
    for (let l = 0; l < L; l++) {
      upd(this.W[l], gW[l], this.mW[l], this.vW[l], l2)
      upd(this.b[l], gb[l], this.mb[l], this.vb[l], 0)
    }
    this.epoch++
    this.loss = loss / n
    return this.loss
  }

  accuracy(points: Point[]) {
    if (!points.length) return NaN
    let ok = 0
    for (const p of points) if ((this.predict(p.x, p.y) >= 0.5 ? 1 : 0) === p.c) ok++
    return ok / points.length
  }
}

/* ─── Datasets, in a −1…1 square ─────────────────────────────────────────────────────────────────────────── */

export type DatasetName = 'moons' | 'circles' | 'xor' | 'spiral'

export function dataset(name: DatasetName, n = 80, seed = 3): Point[] {
  const r = rng(seed)
  const g = () => (r() + r() + r() - 1.5) * 0.12 // soft noise
  const pts: Point[] = []
  for (let i = 0; i < n; i++) {
    const c = (i % 2) as 0 | 1
    const u = r()
    let x = 0
    let y = 0
    if (name === 'moons') {
      const a = u * Math.PI
      x = c ? 0.45 - Math.cos(a) * 0.62 : -0.35 + Math.cos(a) * 0.62
      y = c ? 0.2 - Math.sin(a) * 0.55 : -0.12 + Math.sin(a) * 0.55
      x *= 0.95
    } else if (name === 'circles') {
      const a = u * Math.PI * 2
      const rad = c ? 0.25 + r() * 0.12 : 0.62 + r() * 0.14
      x = Math.cos(a) * rad
      y = Math.sin(a) * rad
    } else if (name === 'xor') {
      x = (r() * 0.7 + 0.12) * (r() < 0.5 ? -1 : 1)
      y = (r() * 0.7 + 0.12) * (r() < 0.5 ? -1 : 1)
      pts.push({ x: x + g() * 0.3, y: y + g() * 0.3, c: x * y > 0 ? 1 : 0 })
      continue
    } else {
      const t = 0.25 + u * 2.6
      const a = t * 2.1 + c * Math.PI
      const rad = t * 0.3
      x = Math.cos(a) * rad
      y = Math.sin(a) * rad
    }
    pts.push({ x: x + g(), y: y + g(), c })
  }
  return pts
}
