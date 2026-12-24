import { useEffect, useRef, useState } from 'react'
import { clamp, framing } from '../camera/framing'
import { useLibrary } from '../store'

// The opening: a pen sketch of the library is on screen while the outside loads, then colour soaks through it from the door
// and the real place is there, seen from the same spot. The sketch is made from the live scene's own depth and light
// (living-library-art/scripts/open_ink.py), so it must be redrawn if the building, the garden or the first view changes.

const DRAWING = '/media/opening/drawing.webp'
/** Seconds: the colour soaking through, and when the words may start to appear. */
const LENGTH = 1.9
const WORDS = 1.35
/** The sketch is never just a flash, however fast everything loads. */
const LEAST = 700

const VERT = 'attribute vec2 p; varying vec2 u; void main(){ u = p * 0.5 + 0.5; gl_Position = vec4( p, 0.0, 1.0 ); }'
const FRAG = /* glsl */ `
precision highp float;
varying vec2 u;
uniform sampler2D uDrawing;
uniform vec4 uView;   // width, height, centre of what is visible one metre away; and how far the colour has soaked in
float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float blot( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float cloud( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * blot( p ); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
void main() {
  vec2 at = vec2( ( u.x - 0.5 ) * uView.x, uView.z + ( u.y - 0.5 ) * uView.y );
  vec3 c = texture2D( uDrawing, clamp( vec2( at.x * 0.5 + 0.5, ( at.y + 0.45 ) / 1.05 ), 0.002, 0.998 ) ).rgb;
  vec3 paper = vec3( 0.9529, 0.9098, 0.8157 );
  float ink = clamp( 1.0 - dot( c / paper, vec3( 0.3, 0.6, 0.1 ) ), 0.0, 1.0 );
  // Water spreads from the door, quicker along some fibres than others.
  float n = cloud( at * 5.0 + 3.0 ), fine = cloud( at * 26.0 );
  float d = length( ( at - vec2( 0.0, -0.04 ) ) * vec2( 1.0, 1.35 ) ) + ( n - 0.5 ) * 0.62 + ( fine - 0.5 ) * 0.10;
  float e = d - ( uView.w * 2.3 - 0.42 );
  float dry = smoothstep( 0.0, 0.035, e );
  float thin = 0.62 * smoothstep( -0.42, 0.0, e ) * ( 0.62 + 0.55 * fine );   // still milky just behind the edge
  float a = max( dry, thin );
  float rim = exp( -pow( ( e - 0.012 ) / 0.020, 2.0 ) );                       // pigment gathers where the wash stops
  float damp = smoothstep( 0.16, 0.0, e ) * dry;
  vec3 col = mix( c, c * vec3( 0.86, 0.82, 0.84 ), damp );
  col = mix( col, vec3( 0.42, 0.33, 0.44 ), rim * 0.42 );
  float lines = ink * 0.9 * smoothstep( -0.60, -0.12, e ) * ( 1.0 - a );
  float on = step( 0.0001, uView.w );
  a = mix( 1.0, a, on ); col = mix( c, col, on ); lines *= on;
  gl_FragColor = vec4( col * a + vec3( 0.18, 0.13, 0.12 ) * lines, a + lines );
}`

/** Prepares the drawing on its own small canvas. Resolves with a function that draws it with the colour soaked in 0..1. */
async function easel(canvas: HTMLCanvasElement, wanted: () => boolean) {
  const img = new Image()
  // Not decode(): browsers may hold that back until the page is next drawn.
  await new Promise((done, fail) => {
    img.onload = done
    img.onerror = fail
    img.src = DRAWING
  })
  if (!wanted()) return null // set up twice in development: only the last one may touch the canvas
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) throw new Error('no canvas')
  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
    gl.attachShader(prog, s)
  }
  gl.bindAttribLocation(prog, 0, 'p')
  gl.linkProgram(prog)
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
  const view = gl.getUniformLocation(prog, 'uView')
  const draw = (soaked: number) => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    const f = framing(w / h)
    const high = 2 * Math.tan((f.fov * Math.PI) / 360)
    gl.uniform4f(view, (high * w) / h, high, f.shift * high, soaked)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return { draw, drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext() }
}

export function Opening() {
  const [needed] = useState(() => useLibrary.getState().opening !== 'home')
  return needed ? <Sketch /> : null
}

function Sketch() {
  const opening = useLibrary((s) => s.opening)
  const painted = useLibrary((s) => s.painted)
  const progress = useLibrary((s) => s.progress)
  const intro = useLibrary((s) => s.intro)
  const page = useRef<HTMLCanvasElement>(null)
  const art = useRef<Awaited<ReturnType<typeof easel>> | null>(null)
  const soaked = useRef(0)
  /** When the sketch appeared; -1 if it could not be drawn. */
  const [inked, setInked] = useState(0)
  const [gone, setGone] = useState(false)

  /** A very slow connection: offer the page that needs no 3D. */
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (painted) return
    const t = window.setTimeout(() => setSlow(true), 15000)
    return () => window.clearTimeout(t)
  }, [painted])

  useEffect(() => {
    let live = true
    easel(page.current!, () => live)
      .then((a) => {
        if (!live || !a) return
        art.current = a
        a.draw(0)
        setInked(performance.now())
      })
      .catch(() => live && setInked(-1))
    const redraw = () => art.current?.draw(soaked.current)
    window.addEventListener('resize', redraw)
    return () => {
      live = false
      window.removeEventListener('resize', redraw)
    }
  }, [])

  // The outside has really been drawn behind the sketch: let the colour in.
  useEffect(() => {
    if (!painted || !inked || opening !== 'sketch') return
    if (inked < 0) return useLibrary.getState().skipOpening()
    const t = window.setTimeout(() => useLibrary.setState({ opening: 'colour' }), Math.max(0, LEAST - (performance.now() - inked)))
    return () => window.clearTimeout(t)
  }, [painted, inked, opening])

  // One clock from the first drop to the last, whatever else changes meanwhile.
  const going = opening !== 'sketch'
  useEffect(() => {
    if (!going) return
    const lib = useLibrary.getState
    let raf = 0
    let last = performance.now()
    let t = 0
    const step = (now: number) => {
      t += Math.min(0.1, Math.max(0, (now - last) / 1000)) // a slow frame delays the colour rather than skipping it
      last = now
      soaked.current = clamp(t / LENGTH, 0.0002, 1)
      art.current?.draw(soaked.current)
      if (t >= WORDS && lib().opening === 'colour') useLibrary.setState({ opening: 'home' })
      if (t < LENGTH && !lib().arrived) raf = requestAnimationFrame(step)
      else useLibrary.setState({ arrived: true })
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [going])

  // Overtaken by the visitor opening something: clear away.
  useEffect(() => {
    if (!intro && painted && opening !== 'home') useLibrary.getState().skipOpening()
  }, [intro, painted, opening])
  const arrived = useLibrary((s) => s.arrived)
  useEffect(() => {
    if (!arrived) return
    const t = window.setTimeout(() => {
      art.current?.drop()
      setGone(true)
    }, 450)
    return () => window.clearTimeout(t)
  }, [arrived])

  if (gone) return null
  const loading = opening === 'sketch' && !painted
  return (
    <div className="lib-opening" data-over={arrived} data-coloured={going} onClick={() => painted && useLibrary.getState().skipOpening()}>
      <canvas ref={page} aria-hidden className="lib-opening-page" data-ready={inked > 0} />
      <div className="lib-opening-wait" data-show={loading}>
        <p role="status">{loading ? 'Unpacking the library…' : ''}</p>
        <i aria-hidden>
          <b style={{ transform: `scaleX(${painted ? 1 : Math.max(0.04, progress * 0.94)})` }} />
        </i>
        {slow && loading && (
          <a className="lib-underlined" href="?lite">
            Read it as a plain page instead
          </a>
        )}
      </div>
    </div>
  )
}
