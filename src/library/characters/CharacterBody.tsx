import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { setCursor } from '../world/Interactable'
import { blobShadow } from '../world/textures'
import type { Walker } from '../nav/Walker'
import type { CharacterDef, CharacterState } from './config'
import { clipForState, useCharacterModel, type LoadedCharacter } from './useCharacterModel'

// Draws a walking body: the imported GLB with its animation mixer if the file exists, otherwise a clearly
// temporary placeholder figure. Position and facing come from the Walker every frame; the state machine
// (or the player controller) only supplies the current state.

type Props = {
  def: Pick<CharacterDef, 'id' | 'label' | 'url' | 'height' | 'scale' | 'yawOffset' | 'sitOffset' | 'animations' | 'fade' | 'placeholder' | 'zone' | 'base' | 'rig'>
  walker: Walker
  getState: () => CharacterState
  isHidden?: () => boolean
  isPlayer?: boolean
  /** Replaces the default click (open the character's zone). */
  onSelect?: () => void
  hoverHint?: string
}

export function CharacterBody({ def, walker, getState, isHidden, isPlayer, onSelect, hoverHint }: Props) {
  const root = useRef<THREE.Group>(null)
  const model = useCharacterModel(def.url, def.height, def.scale, def.base, def.rig)
  const shadowMat = useMemo(() => new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, depthWrite: false }), [])
  const setHover = useLibrary((s) => s.setHover)
  const clearHover = useLibrary((s) => s.clearHover)
  const openZone = useLibrary((s) => s.openZone)
  const opacity = useRef(1)

  useFrame((_, dt) => {
    const g = root.current
    if (!g) return
    g.position.copy(walker.position)
    g.rotation.y = walker.yaw + (def.yawOffset ?? 0)
    // Fade out when leaving through the door, fade in on return.
    const target = isHidden?.() ? 0 : 1
    opacity.current = THREE.MathUtils.damp(opacity.current, target, 6, dt)
    g.visible = opacity.current > 0.02
    g.scale.setScalar(0.6 + 0.4 * opacity.current)
  })

  const hoverId = `npc:${def.id}`
  const pointer = isPlayer
    ? {}
    : {
        onPointerOver: (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation()
          setHover({ id: hoverId, label: def.label, hint: hoverHint ?? (model ? 'Visitor' : `Placeholder · ${def.url.split('/').pop()} pending`) })
          if (def.zone || onSelect) setCursor(true)
        },
        onPointerOut: () => {
          clearHover(hoverId)
          setCursor(false)
        },
        onClick: (e: ThreeEvent<MouseEvent>) => {
          if (e.delta > 6 || (!def.zone && !onSelect)) return
          e.stopPropagation()
          if (onSelect) onSelect()
          else if (def.zone) openZone(def.zone)
        },
      }

  return (
    <group ref={root} name={`character_${def.id}`} {...pointer}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} material={shadowMat} raycast={() => null}>
        <planeGeometry args={[0.9, 0.9]} />
      </mesh>
      {model ? <GLBBody model={model} def={def} getState={getState} walker={walker} /> : <Placeholder def={def} getState={getState} walker={walker} isPlayer={isPlayer} />}
    </group>
  )
}

function GLBBody({ model, def, getState, walker }: { model: LoadedCharacter; def: Props['def']; getState: () => CharacterState; walker: Walker }) {
  const mixer = useMemo(() => new THREE.AnimationMixer(model.scene), [model])
  const current = useRef<{ state: CharacterState; action: THREE.AnimationAction | null }>({ state: 'idle', action: null })
  const offset = useRef<THREE.Group>(null)

  useEffect(() => {
    const clip = clipForState(model.clips, def.animations, 'idle')
    if (clip) {
      const a = mixer.clipAction(clip)
      a.play()
      current.current = { state: 'idle', action: a }
    }
    if (!model.clips.length) console.warn(`[library] ${def.url} has no animation clips.`)
    return () => {
      mixer.stopAllAction()
    }
  }, [mixer, model, def.animations, def.url])

  useFrame((_, dt) => {
    const state = getState()
    if (state !== current.current.state) {
      const clip = clipForState(model.clips, def.animations, state)
      const next = clip ? mixer.clipAction(clip) : null
      if (next && next !== current.current.action) {
        next.reset().fadeIn(def.fade ?? 0.3).play()
        current.current.action?.fadeOut(def.fade ?? 0.3)
      }
      current.current = { state, action: next ?? current.current.action }
    }
    // Match the walk cycle to the actual speed so feet don't skate.
    if (current.current.action && (state === 'walk' || state === 'return')) current.current.action.timeScale = THREE.MathUtils.clamp(walker.speed / 1.2, 0.6, 1.8)
    else if (current.current.action) current.current.action.timeScale = 1
    if (offset.current) offset.current.position.y = (def.sitOffset ?? 0) * walker.seatAmount
    mixer.update(dt)
    model.update?.(dt, state)
  })

  return (
    <group ref={offset}>
      <primitive object={model.scene} scale={model.scale} />
    </group>
  )
}

/**
 * Temporary stand-in: a rounded peg figure in the character's colours, with a role prop. Deliberately simple
 * so nobody mistakes it for final art. It animates procedurally for every state.
 */
function Placeholder({ def, getState, walker, isPlayer }: { def: Props['def']; getState: () => CharacterState; walker: Walker; isPlayer?: boolean }) {
  const s = def.height / 1.7
  const hips = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const arm = useRef<THREE.Group>(null)
  const marker = useRef<THREE.Mesh>(null)
  const phase = useRef(Math.random() * 10)
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: def.placeholder.body, roughness: 0.75 }),
      accent: new THREE.MeshStandardMaterial({ color: def.placeholder.accent, roughness: 0.7 }),
      skin: new THREE.MeshStandardMaterial({ color: '#e9c9a6', roughness: 0.8 }),
      legs: new THREE.MeshStandardMaterial({ color: '#3b3a38', roughness: 0.8 }),
    }),
    [def.placeholder.body, def.placeholder.accent],
  )

  useFrame(({ clock }, dt) => {
    const state = getState()
    const sit = walker.seatAmount
    const walking = state === 'walk' || state === 'return'
    phase.current += dt * (walking ? 2.2 + walker.speed * 3.2 : 1)
    const t = phase.current
    const swing = walking ? Math.sin(t) * 0.55 : 0
    if (legL.current && legR.current) {
      legL.current.rotation.x = THREE.MathUtils.damp(legL.current.rotation.x, -sit * 1.35 + swing, 14, dt)
      legR.current.rotation.x = THREE.MathUtils.damp(legR.current.rotation.x, -sit * 1.35 - swing, 14, dt)
    }
    // Seated, the hips drop to seat height.
    if (hips.current) hips.current.position.y = -sit * 0.32 * s
    if (torso.current) {
      const bob = walking ? Math.abs(Math.sin(t)) * 0.035 : Math.sin(clock.elapsedTime * 1.6 + t) * 0.006
      torso.current.position.y = 1.12 * s + bob
      torso.current.rotation.x = THREE.MathUtils.damp(torso.current.rotation.x, state === 'interact' ? 0.18 : walking ? 0.06 : 0, 6, dt)
    }
    if (head.current) {
      head.current.rotation.x = state === 'interact' ? Math.sin(clock.elapsedTime * 2.2) * 0.12 + 0.12 : 0
      head.current.rotation.y = state === 'idle' ? Math.sin(clock.elapsedTime * 0.4 + t) * 0.35 : 0
    }
    if (arm.current) arm.current.rotation.x = THREE.MathUtils.damp(arm.current.rotation.x, state === 'interact' || state === 'sit' ? -1.1 : walking ? -swing * 0.6 : -0.1, 8, dt)
    if (marker.current) {
      marker.current.position.y = 2.05 * s + Math.sin(clock.elapsedTime * 2.4) * 0.04
      marker.current.rotation.y += dt * 1.5
    }
  })

  return (
    <group>
      <group ref={hips}>
        {/* legs pivot at the hip so they swing, and fold forward to sit */}
        <group ref={legL} position={[-0.09 * s, 0.82 * s, 0]}>
          <mesh position={[0, -0.385 * s, 0]} material={mats.legs}>
            <capsuleGeometry args={[0.065 * s, 0.64 * s, 4, 10]} />
          </mesh>
        </group>
        <group ref={legR} position={[0.09 * s, 0.82 * s, 0]}>
          <mesh position={[0, -0.385 * s, 0]} material={mats.legs}>
            <capsuleGeometry args={[0.065 * s, 0.64 * s, 4, 10]} />
          </mesh>
        </group>
        <group ref={torso} position={[0, 1.12 * s, 0]}>
          <mesh material={mats.body}>
            <capsuleGeometry args={[0.19 * s, 0.3 * s, 6, 14]} />
          </mesh>
          <mesh position={[0, 0.2 * s, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.accent}>
            <torusGeometry args={[0.15 * s, 0.035 * s, 8, 18]} />
          </mesh>
          <group ref={head} position={[0, 0.44 * s, 0]}>
            <mesh material={mats.skin}>
              <sphereGeometry args={[0.14 * s, 18, 14]} />
            </mesh>
            {/* a nose, so you can tell which way it faces */}
            <mesh position={[0, -0.01 * s, 0.135 * s]} material={mats.skin}>
              <sphereGeometry args={[0.026 * s, 8, 6]} />
            </mesh>
            <mesh position={[0, 0.06 * s, -0.02 * s]} scale={[1, 0.6, 1]} material={mats.body}>
              <sphereGeometry args={[0.148 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            </mesh>
          </group>
          <group ref={arm} position={[0.22 * s, 0.14 * s, 0]}>
            <mesh position={[0, -0.2 * s, 0]} material={mats.body}>
              <capsuleGeometry args={[0.05 * s, 0.3 * s, 4, 8]} />
            </mesh>
            {def.placeholder.prop === 'book' && (
              <mesh position={[0, -0.38 * s, 0.06]} material={mats.accent}>
                <boxGeometry args={[0.04, 0.2, 0.15]} />
              </mesh>
            )}
            {def.placeholder.prop === 'notebook' && (
              <mesh position={[0, -0.38 * s, 0.06]} material={mats.legs}>
                <boxGeometry args={[0.03, 0.18, 0.13]} />
              </mesh>
            )}
          </group>
          <mesh position={[-0.22 * s, -0.06 * s, 0]} material={mats.body}>
            <capsuleGeometry args={[0.05 * s, 0.3 * s, 4, 8]} />
          </mesh>
          {def.placeholder.prop === 'badge' && (
            <mesh position={[0.09 * s, 0.08 * s, 0.185 * s]} material={mats.accent}>
              <boxGeometry args={[0.07, 0.05, 0.01]} />
            </mesh>
          )}
        </group>
      </group>
      {isPlayer && (
        <mesh ref={marker} position={[0, 2.05 * s, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.09, 0.16, 4]} />
          <meshStandardMaterial color="#c97a4c" emissive="#e08a52" emissiveIntensity={0.6} />
        </mesh>
      )}
    </group>
  )
}
