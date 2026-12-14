import { useEffect } from 'react'
import { CosmosHero } from '../components/Cosmos/CosmosHero'

/**
 * The optional long way round: the history of curiosity as particle formations (first light → Earth → Giza → the
 * printing press → the transistor → neural nets → the name). It used to open the home page; it lives here now, for
 * anyone who wants the full story.
 */
export default function Origins() {
  useEffect(() => {
    document.title = 'Origins: a short history of curiosity · Hridya Sharma'
    window.scrollTo(0, 0)
  }, [])
  return <CosmosHero mode="origins" />
}
