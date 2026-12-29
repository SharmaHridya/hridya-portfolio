import { createGlass, type GlassMessage } from './glass'

// Runs the opening's canvas off the main thread.
let glass: ReturnType<typeof createGlass> | null = null
const next = (f: (now: number) => void) => (self.requestAnimationFrame ? self.requestAnimationFrame(() => f(performance.now())) : void setTimeout(() => f(performance.now()), 16))
const loop = (now: number) => {
  glass?.frame(now)
  next(loop)
}

self.onmessage = ({ data }: MessageEvent<GlassMessage>) => {
  if ('canvas' in data) {
    glass = createGlass(data.canvas)
    next(loop)
  } else void glass?.tell(data)
}
