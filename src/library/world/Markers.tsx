import { COLLIDERS, MARKERS } from './layout'

// Every interaction marker exists in the scene graph as a named empty (scene.getObjectByName('reading_seat_01')),
// so tools, imported characters and future GLB rooms can look destinations up by name. With ?debug they are
// drawn as small gizmos, along with the collision boxes.

export function Markers({ debug }: { debug: boolean }) {
  return (
    <group name="interaction_markers">
      {MARKERS.map((m) => (
        <group key={m.name} name={m.name} position={[m.position[0], 0, m.position[1]]} rotation={[0, m.facing, 0]} userData={{ kind: m.kind, seat: m.seat }}>
          {debug && (
            <>
              <mesh position={[0, 0.05, 0]} raycast={() => null}>
                <cylinderGeometry args={[0.12, 0.12, 0.02, 16]} />
                <meshBasicMaterial color={m.kind === 'seat' ? '#b9693f' : m.kind === 'spawn' || m.kind === 'exit' ? '#3657d6' : '#4a6650'} />
              </mesh>
              <mesh position={[0, 0.06, 0.2]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
                <coneGeometry args={[0.05, 0.14, 8]} />
                <meshBasicMaterial color="#3b3a38" />
              </mesh>
            </>
          )}
        </group>
      ))}
      {debug &&
        COLLIDERS.map((c) => (
          <mesh key={c.id} position={[c.center[0], 0.6, c.center[1]]} raycast={() => null}>
            <boxGeometry args={[c.size[0], 1.2, c.size[1]]} />
            <meshBasicMaterial color="#b9693f" wireframe />
          </mesh>
        ))}
    </group>
  )
}
