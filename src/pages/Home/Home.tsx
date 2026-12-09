import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { About } from '../../components/About/About'
import { Astronaut } from '../../components/Astronaut/Astronaut'
import { BeyondCode } from '../../components/BeyondCode/BeyondCode'
import { Contact } from '../../components/Contact/Contact'
import { CosmosHero } from '../../components/Cosmos/CosmosHero'
import { WorkIndex } from '../../components/Cosmos/WorkIndex'
import { Journey } from '../../components/Journey/Journey'
import { Workspace } from '../../components/Workspace/Workspace'

const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Home() {
  const { hash } = useLocation()

  useEffect(() => {
    document.title = 'Hridya Sharma — Software Developer & AI/ML Explorer · NIT Jalandhar'
  }, [])

  // Arriving from another route with /#section: wait a frame for layout, then jump.
  useEffect(() => {
    if (!hash) return
    const id = decodeURIComponent(hash.slice(1))
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'auto' }), 60)
    return () => window.clearTimeout(t)
  }, [hash])

  return (
    <>
      {/* The cosmos hero, with the projects inside it as five worlds. Earlier prototypes stay in the repo for comparison:
          components/Hero (claw machine), components/Vault (ancient vault), components/Projects (the old section). */}
      <CosmosHero />
      <Astronaut />
      <WorkIndex visible={reducedMotion} />
      <About />
      <Workspace />
      <BeyondCode />
      <Journey />
      <Contact />
    </>
  )
}
