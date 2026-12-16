import { Check, Copy, FileText, Mail } from 'lucide-react'
import { useState } from 'react'
import { profile } from '../../data/profile'
import { GitHubIcon, LeetCodeIcon, LinkedInIcon } from '../ui/BrandIcons'
import { Reveal } from '../ui/Reveal'
import { SectionHeader } from '../ui/SectionHeader'
import { ContactForm } from './ContactForm'

export function Contact() {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  const channels = [
    { label: 'LinkedIn', value: 'hridya-sharma', href: profile.links.linkedin, icon: <LinkedInIcon className="size-5" /> },
    { label: 'GitHub', value: `@${profile.githubUser}`, href: profile.links.github, icon: <GitHubIcon className="size-5" /> },
    { label: 'LeetCode', value: profile.leetcodeUser, href: profile.links.leetcode, icon: <LeetCodeIcon className="size-5" /> },
    { label: 'Resume', value: 'PDF', href: profile.resume, icon: <FileText className="size-5" aria-hidden /> },
  ]

  return (
    <section id="contact" aria-labelledby="contact-title" className="py-24 md:py-36">
      <div className="container-x">
        <SectionHeader
          id="contact-title"
          number="06"
          label="Contact"
          title={
            <>
              Have something <span className="serif-italic text-accent">interesting</span> in mind?
            </>
          }
        />

        <div className="grid gap-12 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <p className="max-w-md text-lg leading-relaxed text-ink/80">
              Write about a project, a collaboration or anything on this site. The form goes straight to my inbox; the links below reach me too.
            </p>

            <div className="mt-12 border-t border-line pt-6">
              <p className="label">Email</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <a href={`mailto:${profile.email}`} className="link-underline font-display text-xl font-medium tracking-[-0.02em] break-all md:text-2xl">
                  {profile.email}
                </a>
                <button
                  onClick={copy}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-line px-2.5 py-1 text-sm text-ink/80 transition-colors hover:border-ink/60 hover:text-ink"
                  aria-live="polite"
                >
                  {copied ? <Check className="size-3.5 text-accent" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <a href={`mailto:${profile.email}`} className="mt-4 inline-flex items-center gap-2 text-[0.95rem] text-muted transition-colors hover:text-ink">
                <Mail className="size-4" aria-hidden /> Open in your mail app
              </a>
            </div>

            <ul className="mt-10 divide-y divide-line border-y border-line">
              {channels.map((c) => (
                <li key={c.label}>
                  <a href={c.href} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-4 py-4">
                    <span className="text-muted transition-colors group-hover:text-accent">{c.icon}</span>
                    <span className="flex-1 font-medium transition-colors group-hover:text-accent">{c.label}</span>
                    <span className="font-mono text-[0.85rem] text-muted">{c.value}</span>
                    <span aria-hidden className="text-muted transition-colors group-hover:text-accent">
                      ↗
                    </span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal className="lg:col-span-7" delay={0.1}>
            <ContactForm />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
