import { useId } from 'react'

/**
 * Ashlar masonry: staggered stone blocks with mortar joints, a lit top edge on each block,
 * and fractal noise for the grain. Static SVG, so it is rasterised once.
 */
export function StoneWall({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={className} aria-hidden preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id={`ashlar-${id}`} width="260" height="132" patternUnits="userSpaceOnUse">
          <rect width="260" height="132" fill="#2a231c" />
          {/* Row one: one full block; row two: offset by half a block */}
          <rect x="3" y="3" width="254" height="60" rx="3" fill="#3a3027" />
          <rect x="-127" y="69" width="254" height="60" rx="3" fill="#362d25" />
          <rect x="133" y="69" width="254" height="60" rx="3" fill="#3d332a" />
          {/* Lit top edges, shadowed bottoms */}
          <rect x="3" y="3" width="254" height="2" fill="#5a4b3c" opacity="0.6" />
          <rect x="-127" y="69" width="254" height="2" fill="#5a4b3c" opacity="0.5" />
          <rect x="133" y="69" width="254" height="2" fill="#5a4b3c" opacity="0.5" />
          <rect x="3" y="61" width="254" height="2" fill="#16120e" opacity="0.7" />
          <rect x="-127" y="127" width="254" height="2" fill="#16120e" opacity="0.7" />
          <rect x="133" y="127" width="254" height="2" fill="#16120e" opacity="0.7" />
        </pattern>
        <filter id={`grain-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="7" result="noise" />
          <feColorMatrix
            in="noise"
            type="matrix"
            values="0 0 0 0 0.12  0 0 0 0 0.09  0 0 0 0 0.06  0 0 0 0.55 0"
          />
        </filter>
        <filter id={`blotch-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="2" seed="3" result="b" />
          <feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.9 -0.35" />
        </filter>
      </defs>
      <rect width="100%" height="100%" fill={`url(#ashlar-${id})`} />
      <rect width="100%" height="100%" filter={`url(#blotch-${id})`} />
      <rect width="100%" height="100%" filter={`url(#grain-${id})`} />
    </svg>
  )
}
