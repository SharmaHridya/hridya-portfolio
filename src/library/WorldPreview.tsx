import { Environment, OrbitControls } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import { World } from './world/World'

// Stage 1b check: the baked world on its own with a free orbit camera. Open /library?preview.
// Shot presets: ?preview=out (approach), ?preview=in (reading room).

const SHOTS = {
  out: { position: [0.4, 1.3, 19.6] as const, target: [0, 2.3, 6.3] as const },
  in: { position: [5.2, 1.6, 4.4] as const, target: [-2.6, 1.2, -2.6] as const },
}

export default function WorldPreview() {
  const which = (new URLSearchParams(location.search).get('preview') === 'in' ? 'in' : 'out') as keyof typeof SHOTS
  const shot = SHOTS[which]
  const q = new URLSearchParams(location.search)
  const tm = { agx: THREE.AgXToneMapping, aces: THREE.ACESFilmicToneMapping, neutral: THREE.NeutralToneMapping }[q.get('tm') ?? 'aces'] ?? THREE.ACESFilmicToneMapping
  const exposure = Number(q.get('exp') ?? 0.75)
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#cfd8df' }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ fov: 50, near: 0.05, far: 300, position: [...shot.position] }}
        gl={{ antialias: true, toneMapping: tm, toneMappingExposure: exposure }}
      >
        <Suspense fallback={null}>
          <Environment files="/models/library/sky.hdr" background environmentIntensity={0.6} backgroundRotation={[0, (120 * Math.PI) / 180, 0]} environmentRotation={[0, (120 * Math.PI) / 180, 0]} />
          <World onReady={() => {}} />
        </Suspense>
        <OrbitControls target={[...shot.target]} makeDefault />
      </Canvas>
    </div>
  )
}
