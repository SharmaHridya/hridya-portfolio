import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { hazeUniforms } from './haze'
import { LIGHT, SPILL } from './light'

// The wet cobbles. Their shape, moss and evening light come from Blender (scripts/eve_cobbles.py); here they get their rock
// grain and the rain. What they mirror is a picture of the real front of the library, taken once when the scene is ready and
// looked up along each reflected ray, so the reflections keep moving correctly as the visitor walks.

const STORE = 0.5 // light is stored as sqrt( value / STORE )
const FRONT = { x: 11, y0: -0.3, y1: 10.7, z: 5.4 } // the picture's frame, in metres
const PICTURE = { value: null as THREE.Texture | null }

/** Live settings for the wet look. */
export const WET = { amount: { value: 1 }, sheen: { value: 0.7 }, lamps: { value: 2.6 }, spread: { value: 0.06 }, sky: { value: new THREE.Color(0.16, 0.13, 0.27) } }
if (import.meta.env.DEV) (window as unknown as { __wet: typeof WET }).__wet = WET

export function cobbles(rock: THREE.Texture) {
  const m = new THREE.MeshBasicMaterial({ map: rock, vertexColors: true })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uFlicker: LIGHT.flicker, uSpill: LIGHT.spill, uFront: PICTURE, uWet: WET.amount, uSheen: WET.sheen, uSpread: WET.spread, uSkyTint: WET.sky, uLamps: WET.lamps })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 uv1;\nvarying vec3 vAt;\nvarying vec3 vN;\nvarying vec2 vWet;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\nvN = mat3( modelMatrix ) * normal;\nvWet = uv1;')
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform float uFlicker; uniform sampler2D uFront; uniform float uWet; uniform float uSheen; uniform float uSpread; uniform float uLamps; uniform vec3 uSkyTint;
varying vec3 vAt; varying vec3 vN; varying vec2 vWet;
${hazeUniforms(s)}
${SPILL}
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float blot( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
// The front of the library along a ray from the path.
vec3 mirrored( vec3 at, vec3 r, float rough ) {
  float t = ( ${FRONT.z.toFixed(2)} - at.z ) / min( r.z, -0.05 );
  vec3 h = at + r * t;
  vec2 uv = vec2( ( h.x + ${FRONT.x.toFixed(1)} ) / ${(2 * FRONT.x).toFixed(1)}, ( h.y - ${FRONT.y0.toFixed(1)} ) / ${(FRONT.y1 - FRONT.y0).toFixed(1)} );
  vec4 c = textureLod( uFront, clamp( uv, 0.002, 0.998 ), clamp( log2( 1.0 + t * rough * 14.0 ), 0.0, 7.0 ) );
  float inside = smoothstep( 1.02, 0.96, uv.y ) * smoothstep( 1.02, 0.96, abs( uv.x * 2.0 - 1.0 ) );
  return mix( uSkyTint, c.rgb + uSkyTint * ( 1.0 - c.a ), inside );
}
float glint( vec3 n, vec3 v, vec3 l, float a ) { // the tight highlight of a small lamp
  vec3 h = normalize( v + l ); float d = max( dot( n, h ), 0.0 ); float k = d * d * ( a * a - 1.0 ) + 1.0; return a * a / ( 3.1416 * k * k );
}`,
      )
      // the map is a normal and a brightness, not a colour
      .replace('#include <map_fragment>', 'vec3 rock = texture2D( map, vMapUv ).rgb; vec2 grain = rock.rg * 2.0 - 1.0;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        vec3 lit = vColor.rgb * vColor.rgb * ${STORE.toFixed(2)};
        float damp = clamp( vWet.x * ( 0.45 + 0.75 * smoothstep( 0.25, 0.75, blot( vAt.xz * 0.9 ) * 0.65 + blot( vAt.xz * 3.7 ) * 0.35 ) ), 0.0, 1.0 ) * uWet;
        diffuseColor.rgb = lit * ( 0.35 + 1.3 * rock.b ) * ( 1.0 + 0.7 * grain.y ) * mix( 1.0, 0.72, damp );`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `
        outgoingLight *= mix( 1.0, uFlicker, vWet.y );
        outgoingLight += vec3( 0.20, 0.165, 0.14 ) * ( 0.35 + 1.3 * rock.b ) * doorSpill( vAt, normalize( vN ) ) * uFlicker;
        if ( damp > 0.01 ) {
          vec3 v = normalize( cameraPosition - vAt );
          float film = mix( 0.36, 0.10, damp ); // water fills the grain
          vec3 n = normalize( normalize( vN ) + vec3( grain.x, 0.0, -grain.y ) * film );
          float rough = mix( 0.34, 0.13, damp );
          float fres = 0.025 + 0.975 * pow( 1.0 - clamp( dot( n, v ), 0.0, 1.0 ), 5.0 );
          vec3 r = reflect( -v, n ), sum = vec3( 0.0 );
          // Seen at a low angle, roughness smears a reflection into a long upright streak.
          for ( int i = -3; i <= 3; i ++ ) {
            float w = exp( -0.22 * float( i * i ) ); vec3 q = r; q.y = abs( q.y + float( i ) * uSpread * ( 0.6 + rough * 2.4 ) );
            sum += mirrored( vAt, normalize( q ), rough ) * w;
          }
          vec3 shine = sum / 4.02 * mix( 1.0, uFlicker, 0.6 ), gold = vec3( 0.0 );
          // Lamps by the hedges, lanterns by the door, and the glow of the doorway itself.
          for ( int i = 0; i < 5; i ++ ) {
            vec4 at = i < 2 ? vec4( 2.07, 0.44, 12.6, 0.9 ) : i < 4 ? vec4( 1.72, 2.05, 6.69, 6.0 ) : vec4( 0.0, 1.1, 5.6, 14.0 + 16.0 * uSpill );
            if ( i == 0 || i == 2 ) at.x = - at.x;
            vec3 l = at.xyz - vAt; float d2 = dot( l, l ); l /= sqrt( d2 );
            gold += vec3( 1.0, 0.50, 0.17 ) * at.w * glint( n, v, l, i == 4 ? 0.09 + 0.25 * rough : 0.06 + 0.4 * rough ) * smoothstep( 0.0, 0.1, l.y ) / ( d2 + 0.2 ) * uFlicker;
          }
          outgoingLight += ( shine * uSheen + gold * uLamps * ( 0.4 + 1.2 * rock.b ) ) * min( fres, 0.55 ) * damp;
        }
        outgoingLight = haze( outgoingLight, vAt );
        #include <opaque_fragment>`,
      )
  }
  m.customProgramCacheKey = () => 'cobbles'
  return m
}

/** Takes the picture of the library's front that the wet stones mirror. */
export function Reflection() {
  const here = useRef<THREE.Group>(null)
  const wait = useRef(4)
  const target = useMemo(() => new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), [])
  useEffect(() => () => target.dispose(), [target])
  useFrame(({ gl, scene }) => {
    if (wait.current < 0) return
    for (let p: THREE.Object3D | null = here.current; p; p = p.parent) if (!p.visible) return // still being prepared
    if (wait.current-- > 0) return
    const cam = new THREE.OrthographicCamera(-FRONT.x, FRONT.x, FRONT.y1, FRONT.y0, 0.1, 14)
    cam.position.z = 8.4
    cam.updateMatrixWorld()
    const hidden: THREE.Object3D[] = []
    scene.traverse((o) => {
      if (o.visible && o.userData.noMirror) {
        o.visible = false
        hidden.push(o)
      }
    })
    const before = gl.getRenderTarget()
    const clear = gl.getClearColor(new THREE.Color())
    const alpha = gl.getClearAlpha()
    const auto = gl.autoClear
    gl.autoClear = true
    gl.setClearColor(0x000000, 0)
    gl.setRenderTarget(target)
    gl.render(scene, cam)
    gl.setRenderTarget(before)
    gl.setClearColor(clear, alpha)
    gl.autoClear = auto
    hidden.forEach((o) => (o.visible = true))
    PICTURE.value = target.texture
  })
  return <group ref={here} />
}
