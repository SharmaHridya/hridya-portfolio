import { SectionHeader } from '../ui/SectionHeader'
import { Debater } from './Debater'
import { RabbitHoles } from './RabbitHoles'
import { Speaker } from './Speaker'

export function BeyondCode() {
  return (
    <section id="beyond" aria-labelledby="beyond-title" className="relative overflow-hidden py-24 md:py-36">
      <div className="container-x">
        <SectionHeader
          id="beyond-title"
          number="04"
          label="Beyond code"
          title={
            <>
              Debates, Model UN and <span className="serif-italic text-accent">rabbit holes.</span>
            </>
          }
          intro={
            <p>
              Model United Nations with NIT Jalandhar’s Literary and Debating Club, student consulting at 180 Degrees Consulting, a pitch for a
              peer-to-peer storage system, and the reading in between.
            </p>
          }
        />
        <Speaker />
        <Debater />
        <RabbitHoles />
      </div>
    </section>
  )
}
