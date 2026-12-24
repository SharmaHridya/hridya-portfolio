import { lazy, Suspense, useEffect, useState } from 'react'
import { projects } from '../data/projects'
import './library.css'
import { prefersReducedMotion, useLibrary } from './store'
import { skipWalk } from './camera/walk'
import { ZONES } from './world/layout'
import { ZoneContent } from './ui/content'
import { Dialogue, DialogueReply } from './ui/Dialogue'
import { Opening } from './ui/Opening'
import { HelpCard, Hud, isCoarse, Joystick, LoadingVeil, QuickIndex, Skip, Tooltip, Unlocking, Welcome, ZonePanel } from './ui/Overlays'

// The Living Library, the site's home page. Three.js and the navmesh only load when WebGL is available and the visitor hasn't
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
    document.title = 'Hridya Sharma · The Living Library'
  }, [])
  if (new URLSearchParams(location.search).has('preview'))
    return (
      <Suspense fallback={null}>
        <WorldPreview />
      </Suspense>
    )
  return lite ? <LiteLibrary /> : <World />
}

const WorldPreview = lazy(() => import('./WorldPreview'))

/** The outside's files, asked for while the 3D code itself is still on its way. */
const OUTSIDE = ['exterior.glb', 'garden.glb', 'cat.glb', 'manifest.json', 'sky.hdr']
function fetchEarly() {
  for (const f of OUTSIDE) {
    const l = document.createElement('link')
    Object.assign(l, { rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href: `/models/library/evening/${f}` })
    document.head.append(l)
  }
}

function World() {
  useState(fetchEarly)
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
    if (slug && projects.some((p) => p.slug === slug)) useLibrary.getState().openBook(slug)
  }, [])

  // Global keys: Esc steps back, I opens the index, ? shows controls.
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
        else if (s.book) s.openZone('projects')
        else if (s.zone) s.closeZone()
        else if (s.opening !== 'home') s.painted && s.skipOpening()
        else if (s.intro) s.startExploring()
        else if (s.entry === 'entering') skipWalk()
      } else if (e.key === 'm' || e.key === 'M') s.setSound(!s.sound)
      else if (e.key === 'i' || e.key === 'I') s.openIndex(!s.indexOpen)
      else if (e.key === '?') s.setHelp(!s.helpOpen)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="lib-root" data-reduced-motion={prefersReducedMotion()}>
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
      <Opening />
      <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">
        <Welcome />
        <Blink />
        <Hud />
        <Skip />
        <Unlocking />
        <DeskHint />
        <Joystick />
        <ZonePanel />
        <Dialogue />
        <DialogueReply />
        <QuickIndex />
        <HelpCard />
      </div>
      <Tooltip />
      <LoadingVeil />
      <noscript>This page needs JavaScript.</noscript>
    </div>
  )
}

/** Closing one's eyes for a moment, when the walk is skipped. */
function Blink() {
  const shut = useLibrary((s) => s.blink)
  return <div aria-hidden data-shut={shut} className="lib-blink" />
}

/** After walking in: a quiet nudge toward the front desk, gone once she has said hello. */
function DeskHint() {
  const show = useLibrary((s) => s.entry === 'inside' && s.greeting === 'pending')
  return (
    <p data-show={show} className="lib-fade pointer-events-none absolute bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#f6eedd]/90 px-5 py-2 font-serif text-[1.02rem] text-[#33493a] shadow-sm pointer-coarse:bottom-44 pointer-coarse:w-[calc(100%-2rem)] pointer-coarse:max-w-sm pointer-coarse:rounded-2xl pointer-coarse:text-center">
      The librarian is at the front desk, on your right. {isCoarse() ? 'Drag to look, use the joystick to walk.' : 'Drag to look, WASD to walk.'}
    </p>
  )
}

/** The lightweight alternative: every shelf as a readable page, no WebGL. */
function LiteLibrary() {
  return (
    <div className="lib-paper min-h-screen">
      <div className="mx-auto max-w-3xl px-5 py-12 sm:py-16">
        <p className="lib-kicker">The Living Library · text edition</p>
        <h1 className="lib-title mt-2 text-[2.6rem]">Hey, I’m Hridya!</h1>
        <p className="mt-3 text-[1.05rem] leading-relaxed">I’ve made a little world out of the things I love. This is the same library as a plain page: every shelf, nothing to load.</p>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[0.95rem]">
          <a className="lib-link" href="/">
            Try the 3D library
          </a>
        </p>
        <nav aria-label="Shelves" className="mt-8 flex flex-wrap gap-2">
          {ZONES.map((z) => (
            <a key={z.id} href={`#${z.id}`} className="lib-tag !py-1 !text-[0.72rem]">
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
