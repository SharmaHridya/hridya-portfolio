import * as THREE from 'three'

// Small procedural textures, drawn once on a canvas and shared. They give wood and plaster a soft grain without
// shipping image files; a production pass can swap them for baked texture atlases on the GLB furniture.

const cache = new Map<string, THREE.Texture>()

function canvasTexture(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void, repeat: [number, number] = [1, 1]) {
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  draw(ctx, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(...repeat)
  tex.anisotropy = 4
  cache.set(key, tex)
  return tex
}

// Deterministic pseudo-random, so textures look the same on every visit.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Fine wood grain, tinted by the material colour (the texture itself is near-white). */
export function woodGrain() {
  return canvasTexture('wood', 256, (ctx, s) => {
    const r = rng(7)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, s, s)
    for (let i = 0; i < 70; i++) {
      const y = r() * s
      ctx.strokeStyle = `rgba(90, 60, 35, ${0.04 + r() * 0.08})`
      ctx.lineWidth = 0.6 + r() * 1.8
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= s; x += 16) ctx.lineTo(x, y + Math.sin(x / (18 + r() * 30) + i) * 2.2)
      ctx.stroke()
    }
  })
}

/** Floor planks: staggered boards with gaps and per-board tone shifts. One repeat is 2 m × 2 m. */
export function floorPlanks() {
  return canvasTexture(
    'planks',
    512,
    (ctx, s) => {
      const r = rng(11)
      const rows = 10 // 20 cm boards
      const h = s / rows
      for (let row = 0; row < rows; row++) {
        let x = -r() * s * 0.5
        while (x < s) {
          const len = s * (0.35 + r() * 0.4)
          const tone = 232 + Math.floor((r() - 0.5) * 26)
          ctx.fillStyle = `rgb(${tone}, ${tone - 12}, ${tone - 26})`
          ctx.fillRect(x, row * h, len, h)
          for (let g = 0; g < 6; g++) {
            const gy = row * h + r() * h
            ctx.strokeStyle = `rgba(110, 70, 40, ${0.05 + r() * 0.06})`
            ctx.lineWidth = 1
            ctx.beginPath()
            ctx.moveTo(x, gy)
            ctx.bezierCurveTo(x + len * 0.3, gy + 2, x + len * 0.6, gy - 2, x + len, gy)
            ctx.stroke()
          }
          ctx.fillStyle = 'rgba(70, 45, 28, 0.35)'
          ctx.fillRect(x, row * h, 1.5, h)
          x += len
        }
        ctx.fillStyle = 'rgba(70, 45, 28, 0.4)'
        ctx.fillRect(0, row * h, s, 1.5)
      }
    },
    [1, 1],
  )
}

/** Soft limewash plaster. */
export function plaster() {
  return canvasTexture('plaster', 256, (ctx, s) => {
    const r = rng(3)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, s, s)
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(150, 120, 90, ${r() * 0.035})`
      const d = 4 + r() * 22
      ctx.beginPath()
      ctx.arc(r() * s, r() * s, d, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

/** Woven rug: a terracotta field with a cream border and a simple repeating motif. */
export function rugWeave() {
  return canvasTexture('rug', 512, (ctx, s) => {
    ctx.fillStyle = '#b9693f'
    ctx.fillRect(0, 0, s, s)
    ctx.strokeStyle = '#f0e2c4'
    ctx.lineWidth = 14
    ctx.strokeRect(22, 22, s - 44, s - 44)
    ctx.lineWidth = 4
    ctx.strokeStyle = '#4a6650'
    ctx.strokeRect(46, 46, s - 92, s - 92)
    ctx.fillStyle = 'rgba(240, 226, 196, 0.55)'
    for (let y = 100; y < s - 80; y += 64) {
      for (let x = 100; x < s - 80; x += 64) {
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(Math.PI / 4)
        ctx.fillRect(-7, -7, 14, 14)
        ctx.restore()
      }
    }
    const r = rng(5)
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = `rgba(60, 30, 15, ${r() * 0.06})`
      ctx.fillRect(r() * s, r() * s, 2, 2)
    }
  })
}

/** Radial soft shadow used under characters (a cheap stand-in for real-time character shadows). */
export function blobShadow() {
  return canvasTexture('blob', 128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    g.addColorStop(0, 'rgba(40, 25, 15, 0.55)')
    g.addColorStop(0.6, 'rgba(40, 25, 15, 0.18)')
    g.addColorStop(1, 'rgba(40, 25, 15, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s, s)
  })
}

/** Vertical light-shaft gradient for the window beams. */
export function beamGradient() {
  return canvasTexture('beam', 128, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s)
    g.addColorStop(0, 'rgba(255, 236, 200, 0.0)')
    g.addColorStop(0.25, 'rgba(255, 236, 200, 0.55)')
    g.addColorStop(1, 'rgba(255, 236, 200, 0.0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, s, s)
    const h = ctx.createLinearGradient(0, 0, s, 0)
    h.addColorStop(0, 'rgba(0,0,0,1)')
    h.addColorStop(0.5, 'rgba(0,0,0,0)')
    h.addColorStop(1, 'rgba(0,0,0,1)')
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fillStyle = h
    ctx.fillRect(0, 0, s, s)
  })
}
