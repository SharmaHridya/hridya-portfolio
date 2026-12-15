import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import App from './App'
import './styles/index.css'

// A reload always starts at the top of the page, where the home page's opening plays. Otherwise three things pull
// it back down: the browser's own scroll restoration, ScrollTrigger's scroll memory (it also puts the browser
// setting back to "auto"), and a section hash left in the address bar by the navbar (/#lab), which makes the home
// page jump straight to that section. A link opened fresh (someone visiting /#work) still lands on its section.
const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
if (navEntry?.type === 'reload') {
  const toTop = () => {
    ScrollTrigger.clearScrollMemory('manual')
    window.scrollTo(0, 0)
  }
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search)
  toTop()
  window.addEventListener('load', toTop, { once: true })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
