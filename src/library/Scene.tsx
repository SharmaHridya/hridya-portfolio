import { PerformanceMonitor, useEnvironment, useProgress } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode, type BloomEffect } from 'postprocessing'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import * as THREE from 'three'
import { Entrance, type Doors } from './camera/Entrance'
import { FirstPerson } from './camera/FirstPerson'
import { Ears } from './sound/Ears'
import { rehearse } from './sound/sound'
import { DeskHridya, greetHridya, preloadHridya } from './characters/DeskHridya'
import { preloadRegulars, Regulars } from './characters/Npc'
import { useLibrary } from './store'
import { LAYOUT } from './world/worldLayout'
import { Evening, EXPOSURE } from './world/Evening'
import { asInside, ROOM_REFLECTIONS } from './world/roomLight'
import { DESK } from './world/portrait'
import { breathe, inLine } from './world/prepare'
import { preloadWorld, World } from './world/World'

// The canvas: the Blender-built library with baked lighting, the arrival sequence, then first-person exploring.

const ROOM_EXPOSURE = 0.85

/** The dusk that everything reflects, softer indoors, and the eyes adjusting on the way in. */
function Surroundings() {
  const { scene, gl } = useThree()
  const inside = useLibrary((s) => s.entry === 'inside')
  const dusk = useEnvironment({ files: '/models/library/evening/sky.hdr' })
  useLayoutEffect(() => {
    scene.environment = dusk
    scene.background = null // the evening sky is its own dome (world/Evening.tsx)
  }, [scene, dusk])
  useLayoutEffect(() => {
    if (!inside) return
    scene.environmentIntensity = ROOM_REFLECTIONS
    gl.toneMappingExposure = ROOM_EXPOSURE
  }, [scene, gl, inside])
  useFrame(({ camera }) => {
    if (inside) return
    const z = camera.position.z
    const { smoothstep, lerp } = THREE.MathUtils
    scene.environmentIntensity = lerp(ROOM_REFLECTIONS, 1, smoothstep(z, 4, 7.5))
    // A little dazzled for a moment, then settling to the room's own exposure.
    const dazzle = 0.12 * (1 - smoothstep(z, 5.3, 6.3)) * smoothstep(z, 3.9, 5.2)
    gl.toneMappingExposure = lerp(ROOM_EXPOSURE, EXPOSURE, smoothstep(z, 4, 7.5)) * (1 + dazzle)
  }, -1)
  return null
}

/** The lamps' soft glow belongs to the evening; it fades through the doorway. The film look (contrast, gentle highlights) stays the
 *  same indoors, so nothing shifts on arrival. */
function EveningGlow({ glow }: { glow: RefObject<BloomEffect | null> }) {
  useFrame(({ camera }) => {
    if (glow.current) glow.current.intensity = 0.45 * THREE.MathUtils.smoothstep(camera.position.z, 3.95, 6.8)
  })
  return null
}

/** Tells the overlays when the outside has truly been drawn a few times, so nothing stutters on show. */
function Painted() {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 6) useLibrary.setState({ painted: true })
  })
  return null
}

/** The reading room and everyone in it are only drawn once the visitor sets off; until then the doorway holds a picture of them. */
function Indoors({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const away = useLibrary((s) => s.entry === 'outside')
  useLayoutEffect(() => {
    ref.current!.visible = !away
  }, [away])
  useLayoutEffect(
    () =>
      asInside(() => {
        const was = ref.current!.visible
        ref.current!.visible = true
        return () => void (ref.current!.visible = was)
      }),
    [],
  )
  return <group ref={ref}>{children}</group>
}

function within(o: THREE.Object3D | null, names: string[]) {
  for (let p = o; p; p = p.parent) if (names.includes(p.name)) return true
  return false
}
/** Dots drawn per dot of the page, and how many to draw at most: beyond that a large screen costs a lot and shows little. */
const SHARP = [1.5, 1.25, 1, 0.8]
const MOST = 3.2e6

/** How finely to draw: as fine as the screen allows, and a step coarser each time the device turns out to struggle. */
function useSharpness() {
  const [step, setStep] = useState(0)
  const [size, setSize] = useState(() => ({ dots: innerWidth * innerHeight, screen: devicePixelRatio || 1 }))
  useEffect(() => {
    const measure = () => setSize({ dots: innerWidth * innerHeight, screen: devicePixelRatio || 1 })
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const most = Math.max(0.8, Math.sqrt(MOST / size.dots))
  const fits = Math.min(size.screen, most)
  const steps = SHARP.map((s) => Math.min(s, fits)).filter((s, i, all) => s !== all[i - 1])
  // Never in the middle of the walk in, where a change would show.
  const coarser = () => useLibrary.getState().entry !== 'entering' && setStep((n) => Math.min(n + 1, steps.length - 1))
  return [steps[Math.min(step, steps.length - 1)], coarser] as const
}

const isDoor = (o: THREE.Object3D | null) => within(o, [LAYOUT.door.left, LAYOUT.door.right])
const isDesk = (o: THREE.Object3D | null) => within(o, DESK)

export default function Scene() {
  const entry = useLibrary((s) => s.entry)
  const [sharp, blur] = useSharpness()
  const glow = useRef<BloomEffect>(null)
  const [doors, setDoors] = useState<Doors | null>(null)

  // The outside first: it is all a visitor on the path can see. The reading room follows once it is up, and is only put in
  // place when the sketch has finished turning into colour.
  const painted = useLibrary((s) => s.painted)
  const inside = useLibrary((s) => s.painted && s.arrived)
  const navReady = useLibrary((s) => s.navReady)
  useEffect(() => useProgress.subscribe((p) => !useLibrary.getState().painted && useLibrary.setState((s) => ({ progress: Math.max(s.progress, p.progress / 100) }))), [])
  useEffect(() => {
    if (!painted) return
    preloadWorld()
    preloadHridya()
    preloadRegulars()
    // The sounds are made here too, so that nothing has to wait at the press that starts them.
    return inLine(async (on) => {
      do await breathe(true)
      while (on() && rehearse())
    })
  }, [painted])
  // Loading makes for slow frames that say nothing about the device, so it is only judged afterwards.
  const [judging, setJudging] = useState(false)
  const settled = useCallback(() => window.setTimeout(() => setJudging(true), 1500), [])
  useEffect(() => {
    if (!navReady) return
    const t = window.setTimeout(() => setJudging(true), 15000) // in case someone never turns up
    return () => window.clearTimeout(t)
  }, [navReady])

  const onDoors = useCallback((left: THREE.Object3D, right: THREE.Object3D) => setDoors({ left, right }), [])
  // The reading room, then Hridya, then the chess players, each prepared out of sight a little at a time (world/prepare.ts).
  const [up, setUp] = useState(false)
  const outside = useCallback(() => setUp(true), [])
  const [placed, setPlaced] = useState(0)
  const room = useCallback(() => setPlaced(1), [])
  const host = useCallback(() => setPlaced(2), [])
  const ready = useCallback(() => useLibrary.getState().setNavReady(), [])

  const clickable = (o: THREE.Object3D) => {
    const s = useLibrary.getState()
    if (s.entry === 'outside') return isDoor(o) ? 'door' : null
    if (s.entry === 'inside' && (s.greeting === 'pending' || s.greeting === 'done') && isDesk(o)) return 'desk'
    return null
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    const what = clickable(e.object)
    if (!what) return
    e.stopPropagation()
    if (what === 'door') useLibrary.getState().startExploring()
    else greetHridya()
  }
  const onOver = (e: ThreeEvent<PointerEvent>) => {
    document.body.style.cursor = clickable(e.object) ? 'pointer' : ''
  }

  return (
    <Canvas
      dpr={sharp}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: ROOM_EXPOSURE }}
      camera={{ fov: 44, near: 0.05, far: 300, position: [0, 1.3, 23.2] }}
      aria-label="A 3D library you can walk into"
    >
      {judging && <PerformanceMonitor onDecline={blur} />}
      <Suspense fallback={null}>
        <Surroundings />
        <group onClick={onClick} onPointerMove={onOver} onPointerOut={() => (document.body.style.cursor = '')}>
          <Evening onDoors={onDoors} onReady={outside} />
        </group>
        {up && <Painted />}
      </Suspense>
      <Indoors>
        <Suspense fallback={null}>
          {inside && (
            <group {...(entry === 'inside' && { onClick, onPointerMove: onOver, onPointerOut: () => void (document.body.style.cursor = '') })}>
              <World onReady={room} />
            </group>
          )}
        </Suspense>
        <Suspense fallback={null}>{placed > 0 && <DeskHridya onReady={host} />}</Suspense>
        <Suspense fallback={null}>{placed > 1 && <Regulars onReady={ready} onSettled={settled} />}</Suspense>
      </Indoors>
      <Entrance doors={doors} />
      <FirstPerson />
      <Ears />
      <EveningGlow glow={glow} />
      <EffectComposer multisampling={4} enableNormalPass={false}>
        {entry === 'inside' ? <></> : <Bloom ref={glow} mipmapBlur intensity={0.45} luminanceThreshold={1.1} luminanceSmoothing={0.4} radius={0.7} />}
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Vignette offset={0.3} darkness={0.38} />
      </EffectComposer>
    </Canvas>
  )
}
