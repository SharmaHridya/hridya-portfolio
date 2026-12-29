import { Environment } from '@react-three/drei'
import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'

// A winter evening at the blue hour: a last ember low down where the sun went, ice blue above it, navy overhead. The
// clouds are the ones in the daytime sky photograph, re-coloured. The same sky lights the world.

const vertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const fragment = /* glsl */ `
  uniform sampler2D uClouds;
  varying vec3 vDir;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    // 1 looking at the sunset, 0 looking away from it.
    float toSun = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(vec2(-0.62, -0.78)));
    vec3 low = mix(vec3(0.19, 0.29, 0.48), vec3(0.92, 0.50, 0.36), pow(toSun, 5.0));
    vec3 ice = mix(vec3(0.11, 0.19, 0.37), vec3(0.23, 0.31, 0.50), toSun);
    vec3 blue = mix(vec3(0.05, 0.10, 0.24), vec3(0.075, 0.145, 0.32), toSun);
    vec3 high = vec3(0.012, 0.028, 0.095);
    vec3 sky = mix(low, ice, smoothstep(0.0, 0.13, h));
    sky = mix(sky, blue, smoothstep(0.13, 0.42, h));
    sky = mix(sky, high, smoothstep(0.36, 0.95, h));

    // The photograph, turned as it always was; only its light and shade are used.
    float a = atan(d.z, d.x) + 2.0943951;
    vec2 uv = vec2(fract(a / 6.2831853 + 0.5), asin(clamp(h, -1.0, 1.0)) / 3.14159265 + 0.5);
    float c = dot(textureLod(uClouds, uv, 0.0).rgb, vec3(0.2126, 0.7152, 0.0722));
    float up = smoothstep(0.03, 0.16, h);
    float shade = c / (c + 0.45);
    vec3 cloud = mix(sky * 0.7 + vec3(0.01, 0.02, 0.04), mix(vec3(0.17, 0.25, 0.42), vec3(0.36, 0.36, 0.48), toSun * toSun) * mix(1.0, 0.5, smoothstep(0.2, 0.9, h)), smoothstep(0.42, 0.72, shade));
    sky = mix(sky, cloud, 0.62 * up);

    // The first few stars, only where the sky is already dark.
    vec2 cell = floor(uv * vec2(420.0, 210.0));
    vec2 in_ = fract(uv * vec2(420.0, 210.0)) - 0.5;
    float star = step(0.9965, hash(cell)) * smoothstep(0.32, 0.0, length(in_)) * smoothstep(0.3, 0.6, h) * (1.0 - smoothstep(0.4, 0.65, shade));
    sky += vec3(0.86, 0.93, 1.0) * star;

    // Beyond the garden: snowy fields going dark under the mist.
    vec3 land = mix(vec3(0.13, 0.20, 0.34), vec3(0.06, 0.09, 0.16), smoothstep(0.0, -0.16, h));
    sky = mix(land, sky, smoothstep(-0.06, 0.01, h));
    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export function EveningSky({ light }: { light: number }) {
  const clouds = useLoader(HDRLoader, '/models/library/sky.hdr')
  const [geometry, material] = useMemo(() => {
    clouds.wrapS = THREE.RepeatWrapping
    return [
      new THREE.SphereGeometry(240, 48, 32),
      new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: fragment, uniforms: { uClouds: { value: clouds } }, side: THREE.BackSide, depthWrite: false }),
    ]
  }, [clouds])
  return (
    <>
      <mesh geometry={geometry} material={material} renderOrder={-1} frustumCulled={false} raycast={() => null} />
      <Environment frames={1} resolution={256} environmentIntensity={light}>
        <mesh geometry={geometry} material={material} frustumCulled={false} />
      </Environment>
    </>
  )
}
