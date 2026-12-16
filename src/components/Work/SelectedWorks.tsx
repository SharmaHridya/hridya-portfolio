import { useGSAP } from '@gsap/react'
import { useReducedMotion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { forwardRef, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { projects, type Project, type ProjectVisualKind } from '../../data/projects'
import { workNotes } from '../../data/workNotes'
import { cn } from '../../utils/format'
import { ProjectVisual } from '../Projects/ProjectVisual'

gsap.registerPlugin(useGSAP, ScrollTrigger)

/**
 * Selected works as an exhibition, in one continuous scroll-scrubbed sequence (GSAP ScrollTrigger):
 *
 *  1. While the hero scrolls away, SELECTED WORKS slides in from beyond the right edge and settles left.
 *  2. The section holds (a sticky stage) while every project cover turns on a ring in real 3D space
 *     (perspective, preserve-3d, rotateY + translateZ), cards further back dimmed toward graphite.
 *  3. Near the end the ring loses its angles and radius, the first project comes forward and lands as a large
 *     frontal cover with two offset panels stacked behind it, and its caption fades in beside it.
 *  4. The stage releases and the remaining projects follow in the same image-first layout (≈ 75% image).
 *
 * Every step is tied to scroll position, so it plays backwards just as well. Below md, or with reduced motion,
 * there is no stage: the heading, a swipeable strip of covers (mobile) and the five entries.
 */

// ── Covers ───────────────────────────────────────────────────────────────────

type Cover =
  | { kind: 'img'; src: string; width: number; height: number; alt: string }
  | { kind: 'visual'; visual: ProjectVisualKind; width: number; height: number }

const M = '/media/projects'

/** The artwork that represents each project. Inkwell and the heat simulator have no landscape screenshot, so they
 *  use the drawn visuals from their case studies. */
const COVERS: Record<string, Cover> = {
  cartverse: {
    kind: 'img',
    src: `${M}/cartverse/storefront.webp`,
    width: 1800,
    height: 1125,
    alt: 'CartVerse storefront landing page: the words Crate Verse in yellow with 3D products floating around them',
  },
  inkwell: { kind: 'visual', visual: 'inkwell', width: 16, height: 10 },
  'urban-heat-simulator': { kind: 'visual', visual: 'heatmap', width: 16, height: 10 },
  'hsn-matcher': {
    kind: 'img',
    src: `${M}/hsn-matcher/landing.webp`,
    width: 1800,
    height: 1125,
    alt: 'HSN Matcher landing page explaining that it finds HSN and SAC codes from a plain-English product description',
  },
  'p2p-cloud-storage': {
    kind: 'img',
    src: `${M}/p2p/upload.webp`,
    width: 1920,
    height: 1080,
    alt: 'Demo film frame, Upload: 8.00 MB in, 2.41 MB out',
  },
}

const ratioOf = (p: Project) => COVERS[p.slug].width / COVERS[p.slug].height
const yearOf = (p: Project) => p.period.match(/\d{4}/)?.[0] ?? p.period
const lineOf = (p: Project) => workNotes.find((w) => w.slug === p.slug)?.line ?? p.summary

/** Keeps a landscape cover (plus the caption row on small screens) inside one viewport height. */
const COVER_FIT = 'max-w-[calc((100svh-17rem)*var(--ratio))]'

/** The stage's landed cover: whatever height is left under the heading. Stage padding (5.75rem top, 7svh bottom),
 *  the heading's line box (0.8 × its font size) and the gap down to the cover (PANEL_GAP) all come off 100svh. */
const STAGE_FIT = 'max-w-[calc((100svh-11.25rem-7svh-0.8*clamp(2.2rem,9.2vw,8.25rem))*var(--ratio))]'
/** Heading → cover top: 32px for the stacked panels peeking above the cover, then 56px of clear space. */
const PANEL_GAP = 'mt-[5.5rem]'

/** How far each stacked panel sits up and to the right of the cover (px), front panel first. */
const PANEL_OFFSETS = [16, 32] as const
/** Panel colours follow the section's tone (see .works in index.css): pine + marigold on ivory, ivory + marigold on pine. */
const PANEL_TONES = ['bg-[var(--sw-panel-a)]', 'bg-[var(--sw-panel-b)]'] as const

/** The artwork itself, filling whatever box it is given. */
function CoverArt({ p, eager }: { p: Project; eager?: boolean }) {
  const c = COVERS[p.slug]
  if (c.kind === 'img')
    return (
      <img
        src={c.src}
        alt={c.alt}
        width={c.width}
        height={c.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="absolute inset-0 block h-full w-full object-cover"
      />
    )
  // The drawn visuals are small interactive demos; as covers they are pictures only.
  return (
    <div inert className="absolute inset-0 [&>*]:rounded-none [&>*]:border-0">
      <ProjectVisual kind={c.visual} />
    </div>
  )
}

/** A cover box in the artwork's own proportions, tagged for the expand-into-case-study transition. */
function CoverBox({ p, eager, className }: { p: Project; eager?: boolean; className?: string }) {
  return (
    <div data-cover={p.slug} className={cn('relative overflow-hidden bg-paper-deep', className)} style={{ aspectRatio: ratioOf(p) }}>
      <CoverArt p={p} eager={eager} />
    </div>
  )
}

const FINE_POINTER = '(hover: hover) and (pointer: fine)'

/**
 * A cover mounted on two offset panels (the carousel's end state), which tilts toward the cursor like a photograph
 * on layered paper: up to 8° around the vertical axis and 6° around the horizontal one, a 1.02 lift, a shadow cast
 * away from the light, and the panels drifting by different amounts behind it.
 *
 * Pointer transforms live only on the inner [data-tilt] wrapper and its layers, never on the outer box, so they
 * can't collide with anything that positions the cover. Mouse and trackpad only; off with reduced motion, and
 * paused while an ancestor carries [data-tilt-off] (the stage, until the carousel has landed).
 */
function TiltCover({ p, eager }: { p: Project; eager?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()

  useGSAP(
    (_, contextSafe) => {
      const el = root.current!
      if (reduce || !window.matchMedia(FINE_POINTER).matches || !contextSafe) return
      const tilt = el.querySelector<HTMLElement>('[data-tilt]')!
      const art = el.querySelector<HTMLElement>('[data-art]')!
      const panels = [...el.querySelectorAll<HTMLElement>('[data-panel]')].reverse() // front panel first

      // k is how far "lifted" the cover is (0 at rest, 1 under the cursor), so every layer settles together.
      const st = { rx: 0, ry: 0, k: 0 }
      const apply = () => {
        tilt.style.transform = `rotateX(${st.rx}deg) rotateY(${st.ry}deg)`
        art.style.transform = `scale(${1 + 0.02 * st.k})`
        art.style.boxShadow =
          st.k > 0.001
            ? `${(-st.ry * 1.6).toFixed(1)}px ${(st.rx * 1.6 + 16 * st.k).toFixed(1)}px ${(34 * st.k).toFixed(1)}px -14px rgb(23 24 16 / ${(0.42 * st.k).toFixed(2)})`
            : ''
        panels.forEach((panel, i) => {
          const o = PANEL_OFFSETS[i]
          const drift = 0.45 + i * 0.55 // the back panel moves more: parallax between the layers
          panel.style.transform = `translate3d(${o + st.ry * drift}px, ${-o - st.rx * drift}px, ${-(10 + i * 12) * st.k}px)`
        })
      }
      const move = contextSafe((e: PointerEvent) => {
        if (el.closest('[data-tilt-off]')) return
        const r = el.getBoundingClientRect()
        const x = (e.clientX - r.left) / r.width - 0.5
        const y = (e.clientY - r.top) / r.height - 0.5
        gsap.to(st, { ry: x * 16, rx: -y * 12, k: 1, duration: 0.55, ease: 'power3.out', overwrite: true, onUpdate: apply })
      })
      const rest = contextSafe(() => {
        gsap.to(st, { rx: 0, ry: 0, k: 0, duration: 0.9, ease: 'power3.out', overwrite: true, onUpdate: apply })
      })
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerleave', rest)
      el.addEventListener('tilt:rest', rest)
      return () => {
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerleave', rest)
        el.removeEventListener('tilt:rest', rest)
      }
    },
    { scope: root, dependencies: [reduce] },
  )

  return (
    <div ref={root} data-tilt-root className="relative [perspective:1200px]">
      <div data-tilt className="relative [transform-style:preserve-3d]">
        {[...PANEL_OFFSETS].reverse().map((o, k) => {
          const i = PANEL_OFFSETS.length - 1 - k
          return (
            <span
              key={o}
              data-panel
              aria-hidden
              className={cn('absolute inset-0 border border-soot', PANEL_TONES[i])}
              style={{ transform: `translate3d(${o}px, ${-o}px, 0)` }}
            />
          )
        })}
        <div data-art className="relative">
          <CoverBox p={p} eager={eager} />
        </div>
      </div>
    </div>
  )
}

function linkText(l: Project['links'][number]) {
  if (l.kind === 'live') return 'Live demo'
  if (l.label === 'Source') return 'Source'
  if (l.label === 'Team repo') return 'Team repository'
  return `${l.label} repo`
}

/** The 25%: category and year, name, one line, and the links. */
const Caption = forwardRef<HTMLDivElement, { p: Project; className?: string; style?: CSSProperties }>(function Caption(
  { p, className, style },
  ref,
) {
  return (
    <div ref={ref} className={cn('md:col-span-4 md:pl-3 xl:col-span-3', className)} style={style}>
      <p className="font-mono text-[0.78rem] opacity-70">
        {p.kicker} · {yearOf(p)}
      </p>
      <h3 id={`work-${p.slug}-title`} className="mt-3 text-[clamp(1.6rem,2.3vw,2.25rem)] leading-[1.02] font-medium tracking-[-0.035em]">
        {p.title}
      </h3>
      <p className="mt-4 max-w-[24rem] text-[1rem] leading-snug opacity-80">{lineOf(p)}</p>
      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-[0.95rem]">
        {/* The one primary action: mustard, squared off, an ink edge; burnt orange on hover. */}
        <Link
          to={`/projects/${p.slug}`}
          data-transition="expand"
          className="group inline-flex items-center gap-2 border border-soot bg-marigold px-3.5 py-2 font-medium text-soot shadow-[3px_3px_0_var(--color-soot)] transition-colors duration-300 hover:bg-ember"
        >
          Case study
          <span aria-hidden className="inline-block transition-transform duration-300 group-hover:translate-x-0.5">
            →
          </span>
        </Link>
        {p.links.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="opacity-80 transition-[color,opacity] hover:text-ember hover:opacity-100">
            <span className="link-underline">{linkText(l)}</span> <span aria-hidden>↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ))}
      </div>
    </div>
  )
})

/** One project: a large cover (a link into the case study) and its caption. */
const toneOf = (p: Project) => (projects.indexOf(p) % 2 === 0 ? 'ivory' : 'pine')

function Entry({ p }: { p: Project }) {
  return (
    <article
      id={`work-${p.slug}`}
      data-work
      data-tone={toneOf(p)}
      aria-labelledby={`work-${p.slug}-title`}
      className="grid scroll-mt-24 items-end gap-y-6 py-[9vh] md:grid-cols-12 md:gap-x-10 md:py-[12vh]"
    >
      <div className="md:col-span-8 xl:col-span-9">
        <Link
          to={`/projects/${p.slug}`}
          data-transition="expand"
          tabIndex={-1}
          aria-hidden
          className={cn('relative mt-8 mr-8 block md:mr-0', COVER_FIT)}
          style={{ '--ratio': ratioOf(p) } as CSSProperties}
        >
          <TiltCover p={p} />
        </Link>
      </div>
      <Caption p={p} />
    </article>
  )
}

// ── Media query ──────────────────────────────────────────────────────────────

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query)
      m.addEventListener('change', cb)
      return () => m.removeEventListener('change', cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Sized so the one line always fits the container: about 9.3 em wide in Fraunces at this tracking. */
const HEADING = 'masthead-display text-[clamp(2.2rem,9.2vw,8.25rem)] whitespace-nowrap uppercase'

// ── The cinematic stage (md+, motion allowed) ───────────────────────────────

/** Scroll lengths, in viewport heights: the heading arrives over the first one, the stage holds for HOLD more. */
const HOLD = 2.6

function Stage() {
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const caption = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const first = projects[0]

  useGSAP(
    () => {
      const cards = gsap.utils.toArray<HTMLElement>('[data-card]', ring.current)
      const shades = cards.map((c) => c.querySelector<HTMLElement>('[data-shade]')!)
      const faces = cards.map((c) => c.querySelector<HTMLElement>('[data-panel-face]'))
      const n = cards.length
      const step = 360 / n

      // Geometry, measured on every refresh (resize, fonts): card size, ring radius, the ring's centre and where
      // the first cover has to land (the invisible slot laid out exactly like an entry's cover).
      const geo = { w: 0, r: 0, cx: 0, cy: 0, dx: 0, dy: 0, s: 1 }
      const measure = () => {
        const st = stage.current!.getBoundingClientRect()
        const hd = heading.current!.getBoundingClientRect()
        const sl = slot.current!.getBoundingClientRect()
        const top = hd.bottom - st.top
        geo.w = Math.min(st.width * 0.25, 380)
        geo.r = geo.w * 1.12
        geo.cx = st.width / 2
        geo.cy = top + (st.height - top) / 2
        geo.s = sl.width / geo.w
        geo.dx = sl.left - st.left + sl.width / 2 - geo.cx
        geo.dy = sl.top - st.top + sl.height / 2 - geo.cy
        ring.current!.style.perspectiveOrigin = `${geo.cx}px ${geo.cy}px`
        cards.forEach((c) => {
          const ratio = Number(c.dataset.ratio)
          c.style.width = `${geo.w}px`
          c.style.height = `${geo.w / ratio}px`
          c.style.marginLeft = `${-geo.w / 2}px`
          c.style.marginTop = `${-geo.w / ratio / 2}px`
        })
        const pivot = ring.current!.firstElementChild as HTMLElement
        pivot.style.left = `${geo.cx}px`
        pivot.style.top = `${geo.cy}px`
      }

      // Everything the timeline animates lives on one object; render() turns it into card transforms.
      //   spin   ring rotation (deg); 360 → 0 brings every project to the front once, ending on the first
      //   tilt   a slight look down onto the ring, gone once it flattens
      //   flat   0 = ring, 1 = flattened: angles and radius collapse, the first card moves into the slot
      const s = { spin: 360, tilt: -7, flat: 0 }
      // When the ring has fully flattened, the moving cards hand over to the real cover in the slot (same rect,
      // same panels), which sits in the document flow and is the one that tilts under the cursor. Scrolling back
      // up hands over the other way.
      let landed = false
      const land = (on: boolean) => {
        if (on === landed) return
        landed = on
        ring.current!.style.visibility = on ? 'hidden' : ''
        slot.current!.style.visibility = on ? 'visible' : 'hidden'
        if (on) slot.current!.removeAttribute('data-tilt-off')
        else {
          slot.current!.setAttribute('data-tilt-off', '')
          slot.current!.querySelector('[data-tilt-root]')?.dispatchEvent(new Event('tilt:rest'))
        }
      }
      const render = () => {
        const f = s.flat
        const pivot = ring.current!.firstElementChild as HTMLElement
        pivot.style.transform = `rotateX(${s.tilt * (1 - f)}deg)`
        cards.forEach((card, i) => {
          const angle = i * step * (1 - f) + s.spin
          const depth = (1 - Math.cos((angle * Math.PI) / 180)) / 2 // 0 at the front, 1 at the back
          const r = geo.r * (1 - f)
          const grow = 1 + (geo.s - 1) * f
          // Behind the landed cover, cards 1 and 2 become the offset panels; the rest step out of the way.
          const off = i === 0 ? 0 : (PANEL_OFFSETS[Math.min(i, 2) - 1] ?? 0) * f
          const x = geo.dx * f + off
          const y = geo.dy * f - off
          card.style.transform = `translate3d(${x}px, ${y}px, ${-i * 2 * f}px) rotateY(${angle}deg) translateZ(${r}px) scale(${grow})`
          const dim = 0.7 * Math.pow(depth, 0.8)
          shades[i].style.opacity = String(i <= 2 ? dim * (1 - f) : dim)
          const face = faces[i]
          if (face) face.style.opacity = String(f)
          card.style.opacity = i <= 2 ? '1' : String(1 - f)
        })
        land(f >= 0.999)
      }

      measure()
      render()

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: render,
        scrollTrigger: {
          trigger: track.current,
          start: 'top bottom',
          end: 'bottom bottom',
          scrub: 0.5,
          invalidateOnRefresh: true,
          onRefresh: () => {
            measure()
            render()
          },
        },
      })
      tl.fromTo(heading.current, { x: () => window.innerWidth }, { x: 0, duration: 1, ease: 'power2.out' }, 0)
        .to(s, { spin: 0, duration: 2.3, ease: 'power1.inOut' }, 0.25)
        .to(s, { flat: 1, tilt: 0, duration: 1.05, ease: 'power2.inOut' }, 2.25)
        .fromTo(caption.current, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, 3.25)
        .to({}, { duration: 0.05 }, 3.55) // hold the finished frame for the last stretch of the stage

      // Layout can change without a window resize (late fonts, the caption reflowing, a scrollbar appearing and
      // narrowing the stage while the cover keeps its size): re-measure then too.
      const ro = new ResizeObserver(() => {
        measure()
        render()
      })
      ro.observe(stage.current!)
      ro.observe(slot.current!)
      ro.observe(heading.current!)
      return () => ro.disconnect()
    },
    { scope: track },
  )

  return (
    <div ref={track} data-tone="ivory" className="relative" style={{ height: `calc(100svh * ${1 + HOLD})` }}>
      <div ref={stage} className="sticky top-0 h-svh overflow-hidden">
        <div className="container-x relative z-10 flex h-full flex-col pt-[5.75rem] pb-[7vh]">
          <h2 ref={heading} id="work-title" className={HEADING} style={{ transform: 'translateX(100vw)' }}>
            Selected works
          </h2>
          <article
            id={`work-${first.slug}`}
            data-work
            aria-labelledby={`work-${first.slug}-title`}
            className={cn('grid items-end md:grid-cols-12 md:gap-x-10', PANEL_GAP)}
          >
            {/* The first project's real cover, in flow under the heading. The ring lands its cards exactly on it,
                then hands over (see land()); until then it is hidden and doesn't tilt. */}
            <div className="md:col-span-8 xl:col-span-9">
              <div
                ref={slot}
                data-tilt-off
                className={cn('relative w-full', STAGE_FIT)}
                style={{ '--ratio': ratioOf(first), visibility: 'hidden' } as CSSProperties}
              >
                <Link to={`/projects/${first.slug}`} data-transition="expand" tabIndex={-1} aria-hidden className="block">
                  <TiltCover p={first} eager />
                </Link>
              </div>
            </div>
            <Caption ref={caption} p={first} style={{ visibility: 'hidden' }} />
          </article>
        </div>

        {/* The ring. Cards are absolutely placed around one pivot; render() positions them every frame. */}
        <div ref={ring} className="pointer-events-none absolute inset-0 z-20 [perspective:1500px]">
          <div className="absolute [transform-style:preserve-3d]">
            {projects.map((p, i) => (
              <div
                key={p.slug}
                data-card
                data-ratio={ratioOf(p)}
                aria-hidden
                className="absolute top-0 left-0 overflow-hidden bg-paper-deep will-change-transform"
              >
                <CoverArt p={p} eager={i < 2} />
                {/* Depth shading on the ring: cards further back fade toward the ivory ground. */}
                <span data-shade className="absolute inset-0 bg-[var(--sw-bg)]" style={{ opacity: 0 }} />
                {/* Cards 1 and 2 turn into the two stacked panels as the ring flattens. */}
                {(i === 1 || i === 2) && (
                  <span data-panel-face className={cn('absolute inset-0 border border-soot', PANEL_TONES[i - 1])} style={{ opacity: 0 }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── The plain version (mobile, reduced motion) ──────────────────────────────

function PlainHead({ animate }: { animate: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useGSAP(
    () => {
      if (!animate) return
      gsap.fromTo(
        '.works-heading',
        { x: () => window.innerWidth },
        { x: 0, ease: 'power2.out', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'top 25%', scrub: 0.5 } },
      )
    },
    { scope: root, dependencies: [animate] },
  )
  return (
    <div ref={root} className="overflow-hidden pt-24">
      <h2 id="work-title" className={cn(HEADING, 'works-heading')}>
        Selected works
      </h2>
    </div>
  )
}

/** Mobile: a swipeable strip of every cover; a tap jumps to that project below. */
function Strip() {
  return (
    <div className="-mx-[clamp(1.25rem,4vw,3rem)] mt-10 md:hidden" aria-label="All projects" role="group">
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-[clamp(1.25rem,4vw,3rem)] pb-4 [scrollbar-width:none]">
        {projects.map((p) => (
          <a key={p.slug} href={`#work-${p.slug}`} className="w-[72vw] shrink-0 snap-center" aria-label={p.title}>
            <CoverBox p={p} />
            <span className="mt-2 block font-mono text-[0.72rem] opacity-70">{p.title}</span>
          </a>
        ))}
      </div>
    </div>
  )
}

// ── Section ──────────────────────────────────────────────────────────────────

export function SelectedWorks() {
  const reduce = useReducedMotion()
  const wide = useMedia('(min-width: 768px)')
  const cinematic = wide && !reduce
  const section = useRef<HTMLElement>(null)

  // The section takes the tone of whichever block (the stage, then each project) crosses the middle of the
  // viewport; the colours cross-fade in CSS. The navbar listens for the change to keep its contrast.
  useGSAP(
    () => {
      const el = section.current!
      const setTone = (tone: string) => {
        if (el.dataset.tone === tone) return
        el.dataset.tone = tone
        window.dispatchEvent(new CustomEvent('works:tone'))
      }
      gsap.utils.toArray<HTMLElement>('[data-tone]', el).forEach((block) => {
        ScrollTrigger.create({
          trigger: block,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle: (self) => self.isActive && setTone(block.dataset.tone!),
        })
      })
    },
    { scope: section, dependencies: [cinematic], revertOnUpdate: true },
  )

  return (
    <section ref={section} id="work" data-tone="ivory" aria-labelledby="work-title" className="works scroll-mt-16">
      {cinematic ? (
        <Stage />
      ) : (
        <div className="container-x" data-tone="ivory">
          <PlainHead animate={!reduce} />
          <Strip />
        </div>
      )}
      <div className="container-x pb-[6vh]">
        {(cinematic ? projects.slice(1) : projects).map((p) => (
          <Entry key={p.slug} p={p} />
        ))}
      </div>
    </section>
  )
}
