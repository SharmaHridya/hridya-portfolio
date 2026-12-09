import type { Ref } from 'react'
import type { BoxTone, HeroBox } from '../../data/boxes'

const TONES: Record<BoxTone, { face: string; text: string; sub: string; dot: string; tape: string }> = {
  tangerine: { face: '#F28B54', text: '#202124', sub: 'rgb(32 33 36 / 0.72)', dot: '#3657D6', tape: 'rgb(255 255 255 / 0.28)' },
  paper: { face: '#FBFAF6', text: '#202124', sub: '#6b6b6b', dot: '#F28B54', tape: '#E9DEC8' },
  cobalt: { face: '#3657D6', text: '#F8F7F2', sub: 'rgb(248 247 242 / 0.8)', dot: '#F28B54', tape: 'rgb(255 255 255 / 0.22)' },
  lavender: { face: '#B6A6D9', text: '#202124', sub: 'rgb(32 33 36 / 0.72)', dot: '#3657D6', tape: 'rgb(255 255 255 / 0.3)' },
}

/**
 * A cardboard box drawn in oblique projection: front face, plus a top and right side skewed 45°.
 * Every size inside is in cqw of the box's own width, so it scales with whatever width the layout gives it.
 * `ref` points at the front face; the claw measures it to know where to grab.
 */
export function BoxArt({ box, ref }: { box: HeroBox; ref?: Ref<HTMLDivElement> }) {
  const t = TONES[box.tone]
  const side = `color-mix(in oklab, ${t.face} 78%, black)`
  const top = `color-mix(in oklab, ${t.face} 84%, white)`

  return (
    <div ref={ref} className="relative aspect-[3/2] w-full [container-type:inline-size]">
      {/* Top face, with a strip of packing tape down the middle */}
      <div aria-hidden className="absolute bottom-full left-0 h-[12cqw] w-full origin-bottom-left -skew-x-45" style={{ background: top }}>
        <div className="absolute inset-y-0 left-[41%] w-[18%]" style={{ background: t.tape }} />
      </div>

      {/* Right side, stamped like a shipping box */}
      <div
        aria-hidden
        className="absolute top-0 left-full flex h-full w-[12cqw] origin-top-left -skew-y-45 items-center justify-center overflow-hidden"
        style={{ background: side, color: t.text }}
      >
        <span className="rotate-90 font-mono text-[2.6cqw] tracking-[0.18em] whitespace-nowrap uppercase opacity-70">Handle with curiosity</span>
      </div>

      {/* Front face */}
      <div className="absolute inset-0 flex flex-col p-[6cqw]" style={{ background: t.face, color: t.text }}>
        <div className="flex items-start justify-between font-mono text-[max(10px,3.6cqw)] tracking-wider">
          <span>§ {box.number}</span>
          <span className="size-[4.2cqw] rounded-full ring-[0.8cqw] ring-white/50" style={{ background: t.dot }} aria-hidden />
        </div>
        {/* The label sits high on the face so it stays readable when a front-row box covers the bottom. */}
        <p className="mt-[3cqw] font-display text-[12.5cqw] leading-[0.86] font-bold tracking-[-0.045em] uppercase">
          {box.label[0]}
          <br />
          {box.label[1]}
        </p>
        <div className="mt-auto flex items-end justify-between gap-[4cqw]">
          {/* Too cramped on small boxes (phones); the caption is still in the button's aria-label. */}
          <span className="max-w-[64%] font-mono text-[max(9.5px,3.3cqw)] leading-[1.25] uppercase @max-[240px]:hidden" style={{ color: t.sub }}>
            {box.caption}
          </span>
          <span className="font-display text-[6.5cqw] leading-none font-bold tracking-tight" aria-hidden>
            hs
          </span>
        </div>
      </div>
    </div>
  )
}
