import { lazy, Suspense, useEffect, useState } from 'react'
import { preload } from 'react-dom'
import { profile } from '../data/profile'
import { projects } from '../data/projects'
import './library.css'
import './arrival.css'
import './books.css'
import './links.css'
import './journey.css'
import { SMALL } from './small'
import { prefersReducedMotion, useLibrary } from './store'
import { ZONES } from './world/layout'
import { Arrival } from './ui/Arrival'
import { BookGuide } from './ui/BookGuide'
import { ZoneContent } from './ui/content'
import { Dialogue, DialogueReply } from './ui/Dialogue'
import { Links } from './ui/Links'
import { Mishap } from './ui/Mishap'
import { HelpCard, Hud, IntroCard, isCoarse, Joystick, QuickIndex, Tooltip, ZonePanel } from './ui/Overlays'
import { TourNav, TourOverlay, WanderHint } from './ui/TourOverlay'

// The library, the site's home page. Three.js and the navmesh only load when WebGL is available and the visitor hasn't
// asked for the text version (?lite); everyone else gets the same content as a plain, fast page.

const Scene = lazy(() => import('./Scene'))

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

export default function LibraryPage() {
  const [lite] = useState(() => new URLSearchParams(location.search).has('lite') || !hasWebGL())
  useEffect(() => {
    document.title = `${profile.name} · Portfolio`
  }, [])
  if (new URLSearchParams(location.search).has('preview'))
    return (
      <Suspense fallback={null}>
        <WorldPreview />
      </Suspense>
    )
  return lite ? (
    <LiteLibrary />
  ) : (
    <Mishap>
      <World />
    </Mishap>
  )
}

const WorldPreview = lazy(() => import('./WorldPreview'))

function World() {
  // Fetch the building alongside the 3D code instead of after it.
  preload(SMALL ? '/models/library/world-phone.glb' : '/models/library/world.glb', { as: 'fetch', crossOrigin: 'anonymous' })
  useEffect(() => {
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      html.style.overflow = prev
      document.body.style.cursor = ''
    }
  }, [])

  // A link to a project (/?book=slug) opens its book straight away.
  useEffect(() => {
    const slug = new URLSearchParams(location.search).get('book')
    if (slug && projects.some((p) => p.slug === slug)) useLibrary.getState().openBook(slug, true)
  }, [])

  // Global keys: Esc skips the opening or steps back, I opens the index, R steps on or off the tour, ? shows controls.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        if (e.key === 'Escape') t.blur()
        return
      }
      const s = useLibrary.getState()
      if (e.key === 'Escape') {
        if (s.helpOpen) s.setHelp(false)
        else if (s.greeting === 'talking') s.chooseGreeting(null)
        else if (s.indexOpen) s.openIndex(false)
        else if (s.book && s.reading) s.closeCase()
        else if (s.zone) s.closeZone()
        else if (s.entry !== 'inside') s.skipIntro()
      } else if (e.key === 'm' || e.key === 'M') s.setSound(!s.sound)
      else if (e.key === 'i' || e.key === 'I') s.openIndex(!s.indexOpen)
      else if ((e.key === 'r' || e.key === 'R') && s.entry === 'inside') s.touring ? s.leaveTour() : s.goToStop(s.stop)
      else if (e.key === '?') s.setHelp(!s.helpOpen)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="lib-root" data-reduced-motion={prefersReducedMotion()}>
      <h1 className="sr-only">Hridya Sharma · Portfolio</h1>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      <div className="lib-vignette" aria-hidden />
      {/* Under the controls, so the index works before the world has loaded. */}
      <Arrival />
      <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">
        <TourOverlay />
        <Hud />
        <TourNav />
        <WanderHint coarse={isCoarse()} />
        <Joystick />
        <BookGuide />
        <ZonePanel />
        <Dialogue />
        <DialogueReply />
        <IntroCard />
        <QuickIndex />
        <HelpCard />
      </div>
      <Tooltip />
      <noscript>This page needs JavaScript.</noscript>
    </div>
  )
}

/** The lightweight alternative: every shelf as a readable page, no WebGL. */
function LiteLibrary() {
  return (
    <div className="lib-paper min-h-screen">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <p className="lib-kicker">{profile.library} · text version</p>
        <h1 className="lib-title mt-2 text-[2.6rem]">Hey, I’m Hridya!</h1>
        <p className="mt-3 text-[1.05rem] leading-relaxed">This is my portfolio as a plain page: everything from the 3D library, nothing to load.</p>
        <div className="mt-6 max-w-md">
          <Links />
        </div>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]">
          <a className="lib-link" href="/">
            Try the 3D library
          </a>
        </p>
        <nav aria-label="Shelves" className="mt-8 flex flex-wrap gap-2">
          {ZONES.map((z) => (
            <a key={z.id} href={`#${z.id}`} className="lib-tag !py-1">
              {z.label}
            </a>
          ))}
        </nav>
        {ZONES.map((z) => (
          <section key={z.id} id={z.id} className={`mt-14 scroll-mt-6 ${z.id === 'computer' ? 'lib-screen rounded-2xl p-6' : ''}`}>
            <p className={z.id === 'computer' ? 'font-mono text-[0.72rem] uppercase tracking-[0.12em] text-[#959891]' : 'lib-kicker'}>{z.hint}</p>
            <h2 className="lib-title mt-1 border-b border-[#d8c9a8] pb-3 text-[2rem]">{z.label}</h2>
            <div className="mt-5">
              <ZoneContent zone={z.id} mode={{ lite: true }} />
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}
