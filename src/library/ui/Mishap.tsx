import { Component, type ReactNode } from 'react'

/** If anything in the library breaks, the visitor gets a page with a way on, never a blank one. */
export class Mishap extends Component<{ children: ReactNode }, { broke: boolean }> {
  state = { broke: false }
  static getDerivedStateFromError() {
    return { broke: true }
  }
  render() {
    if (!this.state.broke) return this.props.children
    return (
      <main className="lib-paper grid min-h-dvh place-items-center px-6 text-center">
        <div className="max-w-md">
          <h1 className="lib-title text-[2.2rem]">Something went wrong.</h1>
          <p className="mt-3 text-[1.08rem] leading-relaxed">The 3D library stopped working on this device. Everything in it is also on a plain page.</p>
          <p className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-3 text-[1.08rem]">
            <a className="lib-link" href="/">
              Open the library again
            </a>
            <a className="lib-link" href="/?lite">
              Read the plain page
            </a>
          </p>
        </div>
      </main>
    )
  }
}
