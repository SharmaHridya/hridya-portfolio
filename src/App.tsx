import { MotionConfig } from 'framer-motion'
import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import { CommandPaletteProvider } from './components/CommandPalette/CommandPalette'
import { Footer } from './components/Footer/Footer'
import { Navbar } from './components/Navbar/Navbar'
import { BlindsTransition } from './components/PageTransition/Blinds'
import { BackToTop } from './components/ui/BackToTop'
import { startSmoothScroll } from './lib/smoothScroll'
import Home from './pages/Home/Home'

const ProjectDetails = lazy(() => import('./pages/ProjectDetails/ProjectDetails'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Origins = lazy(() => import('./pages/Origins'))

export default function App() {
  useEffect(() => startSmoothScroll(), [])

  return (
    // reducedMotion="user" turns transform animations into instant changes for visitors who ask for less motion.
    <MotionConfig reducedMotion="user">
      <BlindsTransition>
        <CommandPaletteProvider>
          <Navbar />
          <main id="main">
            <Suspense fallback={<div className="min-h-screen" />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/projects/:slug" element={<ProjectDetails />} />
                <Route path="/origins" element={<Origins />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <BackToTop />
        </CommandPaletteProvider>
      </BlindsTransition>
    </MotionConfig>
  )
}
