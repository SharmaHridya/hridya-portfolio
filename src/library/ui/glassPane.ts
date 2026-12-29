import type { Writing } from './handwriting'

// Puts the opening's glass on screen with the graphics card: the misted pane is one picture, and the melting is worked out
// per pixel from a map of how far each spot is from the writing. A frame of melting is then only a few numbers.

type Sheet = HTMLCanvasElement | OffscreenCanvas
export type PaneState = {
  /** Seconds, for the snow. */
  t: number
  /** 0..1: how far breath has covered the pane. */
  misted: number
  /** 0..1: how far the mist has cleared. */
  open: number
  /** How much of the snow is still the glass's to draw. */
  outside: number
  /** Where the pane has shifted to, in px, and how near it is. */
  shift: [x: number, y: number]
  near: number
  /** px the letters have spread by. */
  reach: number
  /** Drops running down: x, y, radius, one after another. */
  drops: number[]
}

const CELL = 8 // px of glass to one of the map

const QUAD = `#version 300 es
in vec2 at; uniform vec2 size, shift; uniform float near; out vec2 uv; out vec2 on;
void main() { vec2 c = vec2(.5, .47) * size; on = at; uv = ((at * size - c - shift) / near + c) / size; gl_Position = vec4(at.x * 2. - 1., 1. - at.y * 2., 0, 1); }`
const PANE = `#version 300 es
precision highp float;
in vec2 uv; in vec2 on; uniform sampler2D mist, far; uniform vec2 size; uniform float misted, open, reach; out vec4 c;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  // Breath lands in the middle of the pane and spreads.
  float k = misted * misted * (3. - 2. * misted), full = min(1., misted * 2.2);
  float d = length((on - .5) * size) / (length(size) * (.12 + .95 * k));
  float breath = misted >= 1. ? 1. : full * clamp((1. - d) * 2., 0., 1.);
  // Mist thins out, a little unevenly; it doesn't stop at a line.
  float hole = 0., rim = 0.;
  if (open > 0.) {
    float soft = 10. + reach * .16;
    float f = texture(far, uv).r + (noise(uv * size / 70.) - .5) * min(reach, 260.) * .3;
    hole = smoothstep(-soft, soft, reach - f) * smoothstep(0., .02, open);
    rim = hole * (1. - hole) * 1.1 * (1. - open);
  }
  float fade = 1. - smoothstep(.72, 1., open);
  vec4 m = texture(mist, uv);
  c = (m * (1. - hole) + vec4(.94, .97, .99, 1.) * rim * m.a) * breath * fade;
}`
const FLAKE = `#version 300 es
in vec4 f; uniform vec2 size; uniform float t, px; out float s;
void main() { s = f.z; vec2 p = vec2(f.x + sin(t * .6 + f.w) * .012, fract(f.y + t * (.045 + s * .075)) * 1.04 - .02);
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); gl_PointSize = (1.6 + s * s * 4.4) * px + 1.; }`
const SNOW = `#version 300 es
precision mediump float;
in float s; uniform float outside; out vec4 c;
void main() { float a = smoothstep(1., .55, length(gl_PointCoord * 2. - 1.)) * (.35 + s * .6) * outside; c = vec4(.9, .94, .98, 1.) * a; }`
const DROP = `#version 300 es
in vec3 f; uniform vec2 size, shift; uniform float near, px; 
void main() { vec2 c = vec2(.5, .47) * size; vec2 p = ((f.xy - c) * near + c + shift) / size; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1); gl_PointSize = f.z * 2.4 * near * px; }`
const BEAD = `#version 300 es
precision mediump float;
uniform float open; out vec4 c;
void main() { vec2 p = (gl_PointCoord * 2. - 1.) * 1.2;
  float a = smoothstep(1., .85, length(p / vec2(1., 1.15))) * .7;
  float low = smoothstep(1., .6, length((p - vec2(0, .45)) / vec2(.62, .5))) * .75;
  float glint = smoothstep(.24, .14, length(p + vec2(.35, .45)));
  vec4 b = vec4(.09, .16, .26, 1.) * a; b = b * (1. - low) + vec4(.84, .9, .96, 1.) * low; b = b * (1. - glint) + vec4(1.) * glint;
  c = b * .9 * (1. - smoothstep(0., .05, open)); }`

/** For every spot on the glass, how far the letters must spread to reach it; some strokes spread sooner than others. */
function distances({ points, strokes, finger }: Writing, w: number, h: number) {
  const [cols, rows] = [Math.ceil(w / CELL), Math.ceil(h / CELL)]
  const far = new Float32Array(cols * rows).fill(1e5)
  for (let s = 0; s < strokes.length / 4; s++) {
    const [first, count] = strokes.subarray(s * 4, s * 4 + 2)
    const pace = 0.72 + ((s * 0.618) % 1) * 0.56
    for (let p = 0; p < count - 1 || p === 0; p += 4) {
      const a = (first + p) * 2
      const b = (first + Math.min(count - 1, p + 4)) * 2
      const [ax, ay] = [points[a], points[a + 1]]
      const [dx, dy] = [points[b] - ax, points[b + 1] - ay]
      const long = dx * dx + dy * dy || 1
      for (let y = 0, i = 0; y < rows; y++)
        for (let x = 0; x < cols; x++, i++) {
          const [px, py] = [(x + 0.5) * CELL - ax, (y + 0.5) * CELL - ay]
          const u = Math.min(1, Math.max(0, (px * dx + py * dy) / long))
          const d = (2 * Math.hypot(px - dx * u, py - dy * u) - finger) / pace
          if (d < far[i]) far[i] = d
        }
    }
  }
  return { far, cols, rows }
}

export function createPane(canvas: Sheet) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }) as WebGL2RenderingContext | null
  if (!gl) return null
  const program = (vertex: string, fragment: string) => {
    const p = gl.createProgram()!
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, vertex === QUAD ? 'at' : 'f')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p))
    const at = new Map<string, WebGLUniformLocation | null>()
    return (values: Record<string, number | [number, number]>) => {
      gl.useProgram(p)
      for (const [name, v] of Object.entries(values)) {
        if (!at.has(name)) at.set(name, gl.getUniformLocation(p, name))
        if (Array.isArray(v)) gl.uniform2f(at.get(name)!, v[0], v[1])
        else if (name === 'mist' || name === 'far') gl.uniform1i(at.get(name)!, v)
        else gl.uniform1f(at.get(name)!, v)
      }
    }
  }
  const pane = program(QUAD, PANE)
  const snow = program(FLAKE, SNOW)
  const drop = program(DROP, BEAD)
  const points = (data: Float32Array, per: number, use: number) => {
    const array = gl.createVertexArray()
    const buffer = gl.createBuffer()
    gl.bindVertexArray(array)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, use)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, per, gl.FLOAT, false, 0, 0)
    return { array, buffer }
  }
  const quad = points(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2, gl.STATIC_DRAW)
  const FLAKES = 150
  const flakes = points(Float32Array.from({ length: FLAKES * 4 }, (_, i) => Math.random() * (i % 4 === 3 ? 6.3 : 1)), 4, gl.STATIC_DRAW)
  const drops = points(new Float32Array(64 * 3), 3, gl.DYNAMIC_DRAW)
  const texture = (unit: number) => {
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR)
  }
  texture(0)
  texture(1)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  let size: [number, number] = [1, 1]
  let px = 1

  return {
    lay(w: number, h: number, dpr: number, writing: Writing) {
      size = [w, h]
      px = dpr
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
      const { far, cols, rows } = distances(writing, w, h)
      gl.activeTexture(gl.TEXTURE1)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cols, rows, 0, gl.RED, gl.FLOAT, far)
    },
    /** The mist as it now is. */
    mist(sheet: Sheet) {
      gl.activeTexture(gl.TEXTURE0)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
    },
    draw(s: PaneState) {
      // A little night behind the cleared glass, so the writing reads against pale walls too.
      const night = 0.34 * s.misted * (1 - Math.min(1, s.open / 0.4))
      gl.clearColor((7 / 255) * night, (14 / 255) * night, (32 / 255) * night, night)
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (s.open >= 1) return
      if (s.outside > 0) {
        snow({ size, t: s.t, px, outside: s.outside })
        gl.bindVertexArray(flakes.array)
        gl.drawArrays(gl.POINTS, 0, FLAKES)
      }
      if (s.misted <= 0) return
      pane({ size, shift: s.shift, near: s.near, misted: s.misted, open: s.open, reach: s.reach, mist: 0, far: 1 })
      gl.bindVertexArray(quad.array)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      if (!s.drops.length || s.open > 0.05) return
      drop({ size, shift: s.shift, near: s.near, px, open: s.open })
      gl.bindVertexArray(drops.array)
      gl.bindBuffer(gl.ARRAY_BUFFER, drops.buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(s.drops))
      gl.drawArrays(gl.POINTS, 0, s.drops.length / 3)
    },
  }
}
