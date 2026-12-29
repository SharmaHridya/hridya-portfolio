import { profile } from '../../data/profile'

// Her résumé, profiles and email: what a visitor in a hurry came for. Set as plain links wherever they would look first.

const LINKS = [
  { label: 'Résumé', href: profile.resume },
  { label: 'GitHub', href: profile.links.github },
  { label: 'LinkedIn', href: profile.links.linkedin },
  { label: 'LeetCode', href: profile.links.leetcode },
  { label: 'Email', href: `mailto:${profile.email}` },
]

/** On a page as they are; `slip` puts them on a piece of paper of their own. */
export function Links({ slip }: { slip?: boolean }) {
  return (
    <ul className={slip ? 'lib-links lib-slip' : 'lib-links'}>
      {LINKS.map(({ label, href }) => {
        const mail = href.startsWith('mailto:')
        return (
          <li key={label}>
            <a className="lib-link" href={href} title={mail ? profile.email : undefined} {...(mail ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
              {label}
              {!mail && <span className="sr-only"> (opens in a new tab)</span>}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
