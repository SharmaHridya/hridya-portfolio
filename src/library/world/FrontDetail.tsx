import { useMemo } from 'react'
import * as THREE from 'three'
import { useLibrary } from '../store'
import { atDusk } from './dusk'
import { rods, type Rod } from './forge'

// Mason's and carpenter's work on the front of the library that the model left plain: a dentil course under the
// cornice, flower boxes on iron brackets, and strings of small lights from lantern to lantern.

const WINDOWS = [-6.6, -3.9, 3.9, 6.6]

export function FrontDetail() {
  const outside = useLibrary((s) => s.entry !== 'inside')
  const parts = useMemo(() => {
    const stone = new THREE.MeshStandardMaterial({ color: '#8c7565', roughness: 0.9, envMapIntensity: 0.4 })
    const wood = new THREE.MeshStandardMaterial({ color: '#4d2c22', roughness: 0.7, envMapIntensity: 0.4 })
    const iron = new THREE.MeshStandardMaterial({ color: '#231a1e', roughness: 0.5, metalness: 0.5, envMapIntensity: 0.7 })
    for (const m of [stone, wood, iron]) atDusk(m, 'garden')
    const o = new THREE.Object3D()

    const at: number[] = []
    for (let x = 2.72; x < 9; x += 0.235) at.push(-x, x)
    const dentils = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.13, 0.17), stone, at.length)
    at.forEach((x, i) => {
      o.position.set(x, 6.02, 5.97)
      o.updateMatrix()
      dentils.setMatrixAt(i, o.matrix)
    })

    const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1.24, 0.2, 0.24), wood, WINDOWS.length)
    const metal: Rod[] = []
    WINDOWS.forEach((x, i) => {
      o.position.set(x, 3.8, 6.03)
      o.updateMatrix()
      boxes.setMatrixAt(i, o.matrix)
      for (const s of [-0.42, 0.42]) {
        const curl = Array.from({ length: 18 }, (_, k) => {
          const a = Math.PI * 1.5 - (k / 17) * Math.PI * 1.9
          const r = 0.12 * (1 - (k / 17) * 0.62)
          return new THREE.Vector3(x + s, 3.58 + Math.sin(a) * r, 6.02 + Math.cos(a) * r)
        })
        metal.push({ r: 0.011, pts: curl })
      }
    })

    // Festoons: a wire with a gentle sag, a warm bulb every half metre.
    const bulbs: THREE.Vector3[] = []
    for (const s of [-1, 1]) {
      const posts = [new THREE.Vector3(s * 1.6, 2.72, 15), new THREE.Vector3(s * 1.6, 2.72, 10.9), new THREE.Vector3(s * 1.72, 2.95, 6.5)]
      for (let k = 0; k < 2; k++) {
        const [a, b] = [posts[k], posts[k + 1]]
        const n = 9
        const wire = Array.from({ length: n * 3 + 1 }, (_, i) => {
          const t = i / (n * 3)
          const p = a.clone().lerp(b, t)
          p.y -= 0.42 * Math.sin(Math.PI * t)
          if (i % 3 === 0 && i > 0 && i < n * 3) bulbs.push(p.clone().add(new THREE.Vector3(0, -0.045, 0)))
          return p
        })
        metal.push({ r: 0.004, pts: wire })
      }
    }
    const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.62) }), bulbs.length)
    bulbs.forEach((p, i) => {
      o.position.copy(p)
      o.updateMatrix()
      lights.setMatrixAt(i, o.matrix)
    })
    const ironwork = new THREE.Mesh(rods(metal, 5), iron)
    const all = [dentils, boxes, lights, ironwork]
    for (const m of all) {
      m.raycast = () => {}
      m.frustumCulled = false
    }
    return all
  }, [])
  return (
    <group visible={outside}>
      {parts.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
    </group>
  )
}
