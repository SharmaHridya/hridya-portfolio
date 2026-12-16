import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export default function NotFound() {
  useEffect(() => {
    document.title = 'Not found · Hridya Sharma'
  }, [])

  return (
    <section className="container-x flex min-h-[80vh] flex-col justify-center pt-24" aria-labelledby="nf-title">
      <p className="label">Error 404 · an unexplored path</p>
      <h1 id="nf-title" className="mt-6 max-w-4xl text-[clamp(2.8rem,8vw,6.5rem)] leading-[0.98] font-medium tracking-tight">
        A question with <span className="text-muted">no page yet.</span>
      </h1>
      <p className="mt-8 max-w-lg text-lg text-ink/75">This link doesn’t lead anywhere, which is either a bug or a rabbit hole. Let’s head back.</p>
      <Link to="/" className="group mt-10 inline-flex w-fit items-center gap-2 border-b border-ink/40 pb-1 text-ink transition-colors hover:border-accent hover:text-cobalt-deep">
        Back to the studio <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
      </Link>
    </section>
  )
}
