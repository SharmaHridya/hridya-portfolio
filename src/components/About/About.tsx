import { personalityCards } from '../../data/interests'
import { profile } from '../../data/profile'
import { Reveal, RevealGroup, RevealItem } from '../ui/Reveal'
import { SectionHeader } from '../ui/SectionHeader'
import { DoodleBoard } from './DoodleBoard'
import { Toolkit } from './Toolkit'

// Every line here is drawn from the resume data elsewhere in src/data (profile, timeline, speaking, interests).
const LEAD =
  'I’m a second-year Instrumentation & Control Engineering student at NIT Jalandhar. Outside the syllabus I build web applications, and I’m working through machine learning from first principles.'
const ASIDE =
  'Recent rabbit holes: why a learning rate can make gradient descent blow up, what SELECT … FOR UPDATE actually locks, and how gossip protocols spread news through a cluster.'

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="py-24 md:py-32">
      <div className="container-x">
        <SectionHeader
          id="about-title"
          number="01"
          label="About"
          title={
            <>
              An instrumentation student <span className="serif-italic text-muted">who builds software.</span>
            </>
          }
        />

        <div className="grid gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <Portrait />
          </Reveal>

          <div className="lg:col-span-8 lg:pl-8">
            <Reveal>
              <p className="font-display text-[clamp(1.35rem,2.2vw,1.85rem)] leading-snug font-normal tracking-[-0.015em]">{LEAD}</p>
            </Reveal>

            {/* Builder, speaker, debater: editorial rows with a hairline between, each with what it actually means. */}
            <RevealGroup className="mt-12 border-t border-line" gap={0.08}>
              <dl className="divide-y divide-line">
                {personalityCards.map((card) => (
                  <RevealItem key={card.title} className="grid grid-cols-1 gap-x-8 gap-y-1.5 py-6 md:grid-cols-12 md:items-baseline">
                    <dt className="text-xl font-medium tracking-[-0.02em] md:col-span-4">{card.title}</dt>
                    <dd className="text-[1.02rem] leading-relaxed text-ink/80 md:col-span-8">{card.body}</dd>
                  </RevealItem>
                ))}
              </dl>
            </RevealGroup>

            <Reveal>
              <p className="mt-8 max-w-2xl text-[1.02rem] leading-relaxed text-muted">{ASIDE}</p>
            </Reveal>

            <DoodleBoard />
          </div>
        </div>

        <Toolkit />
      </div>
    </section>
  )
}

function Portrait() {
  return (
    <figure className="sticky top-24">
      <div className="relative aspect-[4/5] overflow-hidden rounded-sm border border-line bg-paper-deep">
        {profile.photo ? (
          <img
            src={profile.photo}
            alt={`${profile.name} leaning on a boulder by a mountain river, smiling, in a yellow dress`}
            className="size-full object-cover object-[62%_45%]"
            loading="lazy"
            width={1250}
            height={1666}
          />
        ) : (
          <div className="flex size-full flex-col justify-between p-6">
            <span className="label">Portrait to come</span>
            <span className="font-display text-[7rem] leading-none font-normal tracking-[-0.04em] text-ink/90">
              h<span className="text-accent">s</span>
              <span className="text-accent">.</span>
            </span>
            <span className="font-mono text-[0.8rem] text-muted">Add a photo: set profile.photo in src/data/profile.ts</span>
          </div>
        )}
      </div>
      <figcaption className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 border-t border-line pt-4 text-[0.95rem]">
        <span className="text-muted">Based at</span>
        <span className="text-ink/85">{profile.college}</span>
        <span className="text-muted">Studying</span>
        <span className="text-ink/85">Instrumentation & Control</span>
        <span className="text-muted">Year</span>
        <span className="text-ink/85">{profile.year}</span>
      </figcaption>
    </figure>
  )
}
