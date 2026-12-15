import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Contact } from '../../components/Contact/Contact'
import { Journal } from '../../components/Journal/Journal'
import { Lab } from '../../components/Lab/Lab'
import { Masthead } from '../../components/Masthead/Masthead'
import { shouldPlaySwitchIntro, SwitchIntro } from '../../components/Masthead/SwitchIntro'
import { Personal } from '../../components/Personal/Personal'
import { MoreProjects } from '../../components/Projects/MoreProjects'
import { SelectedWorks } from '../../components/Work/SelectedWorks'
import { Workspace } from '../../components/Workspace/Workspace'

export default function Home() {
  const { hash } = useLocation()
  // The switch intro covers the hero on a first visit; the hero remounts underneath when it ends so its own
  // entrance plays out of the intro's forest instead of finishing unseen behind it.
  const [intro, setIntro] = useState(shouldPlaySwitchIntro)
  const endIntro = useCallback(() => setIntro(false), [])

  useEffect(() => {
    document.title = 'Hridya Sharma — engineering, machine learning and research notes · NIT Jalandhar'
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
      {intro && <SwitchIntro onDone={endIntro} />}
      <Masthead key={intro ? 'behind-intro' : 'live'} />
      <SelectedWorks />
      <section aria-label="More projects" className="bg-paper pb-12">
        <div className="container-x">
          <MoreProjects flush />
        </div>
      </section>
      <Lab />
      <Journal />
      <Personal />
      <Workspace />
      <Contact />
    </>
  )
}
