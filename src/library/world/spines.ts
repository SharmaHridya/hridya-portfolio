import * as THREE from 'three'

// Bindings for the three thousand books on the shelves. The world build gives each one a colour with the evening's light
// already in it, and nothing else. This draws the rest on the graphics card: the round of the spine, raised bands, gilt
// rules, a leather label with a few words of lettering, and the paper between the covers. No two neighbours are alike.

/** Each book is five faces of four corners, the top first and the spine second. */
const CORNERS = 20

/** Marks which part of a book every corner belongs to: (across, up, thickness, height) on the spine, and
 *  (across, back, -1, 0) on the top edge. Everything else is left at nought. */
export function markSpines(mesh: THREE.Mesh) {
  const g = mesh.geometry
  if (g.attributes.aSpine) return
  const at = g.attributes.position
  const spine = new Float32Array(at.count * 4)
  const seed = new Float32Array(at.count)
  mesh.updateWorldMatrix(true, false)
  const p = Array.from({ length: 4 }, () => new THREE.Vector3())
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]] // of the spine, from the foot
  for (let b = 0; b + CORNERS <= at.count; b += CORNERS) {
    const s = Math.abs(Math.sin(b * 12.9898 + at.count) * 43758.5453) % 1
    for (let i = 0; i < CORNERS; i++) seed[b + i] = s
    p.forEach((v, i) => v.fromBufferAttribute(at, b + 4 + i).applyMatrix4(mesh.matrixWorld))
    let [thick, tall] = [p[0].distanceTo(p[1]), p[1].distanceTo(p[2])]
    // One that is lying down has its long side across.
    const flat = thick > tall
    if (flat) [thick, tall] = [tall, thick]
    corners.forEach(([u, v], i) => {
      spine.set([flat ? v : u, flat ? u : v, thick, tall], (b + 4 + i) * 4)
      if (!flat) spine.set([u, 1 - v, -1, 0], (b + i) * 4)
    })
  }
  g.setAttribute('aSpine', new THREE.BufferAttribute(spine, 4))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
}

const HEAD = /* glsl */ `
  varying vec4 vSpine;
  varying float vSeed;
  float hash(float n) { return fract(sin(n * 78.233 + vSeed * 311.7) * 43758.5453); }
  // How much of a pixel a line covers: thin ones fade with distance instead of glittering.
  float rule(float x, float at, float wide, float px) {
    float w = max(wide, px);
    return clamp((w - abs(x - at)) / px + 0.5, 0.0, 1.0) * min(1.0, wide / px * 1.6);
  }
  float block(float x, float a, float b, float px) { return clamp((x - a) / px + 0.5, 0.0, 1.0) * clamp((b - x) / px + 0.5, 0.0, 1.0); }
`
const BODY = /* glsl */ `
  #include <color_fragment>
  {
    vec3 book = diffuseColor.rgb;
    float lit = max(book.r, max(book.g, book.b));
    float grey = dot(book, vec3(0.3, 0.55, 0.15));
    // Dyes: oxblood, bottle green, navy, tan, plum, teal, ochre and brown, as bright as the light falling there.
    float pick = floor(hash(1.0) * 8.0);
    vec3 dye = pick < 1.0 ? vec3(0.95, 0.28, 0.2) : pick < 2.0 ? vec3(0.33, 0.62, 0.36) : pick < 3.0 ? vec3(0.34, 0.46, 0.8) : pick < 4.0 ? vec3(1.0, 0.66, 0.4)
             : pick < 5.0 ? vec3(0.72, 0.34, 0.46) : pick < 6.0 ? vec3(0.3, 0.6, 0.6) : pick < 7.0 ? vec3(1.0, 0.68, 0.26) : vec3(0.7, 0.44, 0.3);
    book = mix(book, dye * grey * 1.25, 0.72) * (0.7 + 0.35 * hash(2.0));
    lit = min(lit, 0.72);
    float pxu = fwidth(vSpine.x), pxv = fwidth(vSpine.y);
    if (vSpine.z > 0.0) {
      float T = vSpine.z, L = vSpine.w;
      float x = (vSpine.x - 0.5) * 2.0;           // -1 to 1 across
      float y = vSpine.y * L;                     // metres up
      float pu = max(pxu * 2.0, 1e-4), py = max(pxv * L, 1e-5);
      float near = 1.0 - smoothstep(0.0025, 0.006, py);
      float kind = hash(3.0);
      vec3 gilt = vec3(1.0, 0.76, 0.4) * min(1.0, lit * 1.35 + 0.05);
      vec3 pale = vec3(1.0, 0.94, 0.8) * min(1.0, lit * 1.2 + 0.04);
      vec3 dark = book * 0.35;
      // Round-backed, with the hinge pressed in beside each board.
      book *= 1.12 - 0.5 * pow(abs(x), 3.0);
      book *= 1.0 - 0.45 * max(rule(x, 0.84, 0.05, pu), rule(x, -0.84, 0.05, pu));
      // The weave of the cloth.
      book *= 1.0 + near * 0.05 * (sin(y * 5200.0) * sin(vSpine.x * T * 5200.0));
      float foot = L * 0.075, head = L * 0.925;
      float label0 = L * (0.62 + 0.05 * hash(4.0)), label1 = label0 + L * (0.13 + 0.05 * hash(5.0));
      float ink = 0.0;
      if (kind < 0.36) {
        // Leather, sewn on raised bands.
        for (int i = 0; i < 5; i++) {
          float at = L * (0.14 + 0.18 * float(i));
          float d = (y - at) / 0.0032;
          float band = 1.0 - smoothstep(0.7, 1.0 + py / 0.0032, abs(d));
          book *= 1.0 + band * 0.45 * d;
          ink = max(ink, 0.8 * max(rule(y, at + 0.0055, 0.0005, py), rule(y, at - 0.0055, 0.0005, py)));
        }
        label0 = L * 0.7; label1 = L * 0.84;
      } else {
        ink = max(rule(y, foot, 0.0007, py), rule(y, head, 0.0007, py));
        if (kind > 0.6) ink = max(ink, max(rule(y, foot + 0.005, 0.0004, py), rule(y, head - 0.005, 0.0004, py)));
      }
      float inside = block(x, -0.8, 0.8, pu);
      if (kind < 0.7 && T > 0.016) {
        // A title label let into the spine, lettered across.
        float tag = block(y, label0, label1, py) * inside;
        float skinned = hash(6.0);
        vec3 skin = (skinned < 0.35 ? vec3(0.42, 0.1, 0.08) : skinned < 0.6 ? vec3(0.07, 0.13, 0.11) : skinned < 0.8 ? vec3(0.1, 0.08, 0.07) : vec3(0.92, 0.84, 0.66)) * min(1.0, lit * 1.5 + 0.05);
        book = mix(book, skin * (1.12 - 0.5 * pow(abs(x), 3.0)), tag * (kind < 0.36 ? 0.9 : 0.8));
        ink = max(ink, max(rule(y, label0 + 0.0015, 0.0004, py), rule(y, label1 - 0.0015, 0.0004, py)));
        float words = 0.0;
        for (int i = 0; i < 3; i++) {
          float at = mix(label1, label0, 0.3 + 0.21 * float(i));
          float wide = 0.3 + 0.34 * hash(10.0 + float(i));
          float letters = mix(0.62, step(0.32, hash(floor(vSpine.x * T / 0.0017) + 20.0 * float(i))), near);
          words = max(words, block(x, -wide, wide, pu) * rule(y, at, 0.0013, py) * letters);
        }
        if (skinned < 0.8) ink = max(ink, words); else book = mix(book, dark, words);
      } else {
        // Lettered up the spine.
        float a = L * (0.2 + 0.1 * hash(7.0)), b = L * (0.62 + 0.18 * hash(8.0));
        float letters = mix(0.55, step(0.3, hash(floor(y / 0.0028) + 40.0)), near);
        float gap = step(0.14, hash(floor(y / 0.017) + 90.0));
        ink = max(ink, block(x, -0.26, 0.26, pu) * block(y, a, b, py) * letters * mix(0.86, gap, near) * 0.9);
      }
      // A small device near the foot.
      float dx = (vSpine.x - 0.5) * T, dy = y - L * 0.17;
      float device = hash(9.0) < 0.5 ? abs(dx) + abs(dy) : abs(length(vec2(dx, dy)) - 0.0028) + 0.0018;
      if (kind >= 0.36) ink = max(ink, clamp((0.0036 - device) / max(py, 0.0004) + 0.5, 0.0, 1.0) * near);
      book = mix(book, kind > 0.86 ? pale : gilt, ink * inside * 0.82);
    } else if (vSpine.z < -0.5) {
      // Leaves between two boards, set down a little from them.
      float leaves = block(vSpine.x, 0.13, 0.87, max(pxu, 1e-4)) * block(vSpine.y, -1.0, 0.95, max(pxv, 1e-4));
      vec3 paper = vec3(0.95, 0.86, 0.68) * min(1.0, lit * 1.25);
      paper *= 0.86 + 0.14 * sin(vSpine.x * 150.0) * (1.0 - smoothstep(0.004, 0.02, pxu));
      book = mix(book, paper, leaves);
    }
    diffuseColor.rgb = book;
  }
`

export function bound(material: THREE.MeshBasicMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec4 aSpine;\nattribute float aSeed;\nvarying vec4 vSpine;\nvarying float vSeed;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSpine = aSpine; vSeed = aSeed;')
    shader.fragmentShader = (HEAD + shader.fragmentShader).replace('#include <color_fragment>', BODY)
  }
  material.customProgramCacheKey = () => 'bound-books'
  return material
}
