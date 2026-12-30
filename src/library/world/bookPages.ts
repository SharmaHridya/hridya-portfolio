import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { Project } from '../../data/projects'
import { workNotes } from '../../data/workNotes'
import { PLATES } from './caseShelf'
import { profile } from '../../data/profile'
import { fontsReady, SERIF } from './primitives'

// What is printed on the case books: the cloth spine, the cover, and the two pages it opens at.

const TITLE = '"Fraunces Variable", "EB Garamond Variable", Georgia, serif'
const INK = '#2b1d14'
const SOFT = '#6f5d4a'
const PAPER = '#f3ead6'
const GILT = '#f1d596'

const CHARTS = new Set(['urban-heat-simulator'])

type Ctx = CanvasRenderingContext2D
type Draw = (g: Ctx, w: number, h: number, pictures: HTMLImageElement[]) => void

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const i = new Image()
    i.onload = () => done(i)
    i.onerror = () => done(null)
    i.src = src
  })

/** A printed texture. It is drawn once `wanted`, again when the fonts are in, and once more with its pictures. */
export function usePrint(w: number, h: number, wanted: boolean, draw: Draw, pictures: string[] = []) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [])
  useEffect(() => {
    if (!wanted) return
    let on = true
    const canvas = tex.image as HTMLCanvasElement
    const paint = (shots: HTMLImageElement[]) => {
      if (!on) return
      if (canvas.width !== w) {
        // A texture can't change size once it is on the GPU.
        tex.dispose()
        canvas.width = w
        canvas.height = h
      }
      const g = canvas.getContext('2d')!
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.clearRect(0, 0, w, h)
      draw(g, w, h, shots)
      tex.needsUpdate = true
    }
    paint([])
    void Promise.all([Promise.all(pictures.map(load)), fontsReady(), document.fonts.load(`600 40px ${TITLE}`)]).then(([shots]) => paint(shots.filter((s) => s !== null)))
    return () => {
      on = false
    }
    // The drawing never changes for a given book.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, wanted, w, h])
  useEffect(() => () => tex.dispose(), [tex])
  return tex
}

/** Sets a paragraph and returns the y of the line after it. */
function set(g: Ctx, text: string, x: number, y: number, width: number, lead: number, font: string, max = 99) {
  g.font = font
  let line = ''
  let n = 1
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && g.measureText(next).width > width) {
      if (n++ === max) {
        g.fillText(`${line}…`, x, y)
        return y + lead
      }
      g.fillText(line, x, y)
      line = word
      y += lead
    } else line = next
  }
  g.fillText(line, x, y)
  return y + lead
}

/** Woven cloth, with the light falling across it. */
function cloth(g: Ctx, w: number, h: number, colour: string, round: boolean) {
  g.fillStyle = colour
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < h; y += 3) {
    g.fillStyle = `rgba(${y % 6 ? '255,240,214' : '40,20,8'},${0.025 + Math.random() * 0.03})`
    g.fillRect(0, y, w, 1.5)
  }
  for (let x = 0; x < w; x += 3) {
    g.fillStyle = `rgba(40,20,8,${Math.random() * 0.04})`
    g.fillRect(x, 0, 1.5, h)
  }
  if (!round) return
  const s = g.createLinearGradient(0, 0, w, 0)
  s.addColorStop(0, 'rgba(40,18,6,0.4)')
  s.addColorStop(0.25, 'rgba(255,240,214,0.12)')
  s.addColorStop(0.6, 'rgba(255,240,214,0)')
  s.addColorStop(1, 'rgba(40,18,6,0.42)')
  g.fillStyle = s
  g.fillRect(0, 0, w, h)
}

export const spine =
  (p: Project, colour: string): Draw =>
  (g, w, h) => {
    cloth(g, w, h, colour, true)
    g.fillStyle = 'rgba(43,29,20,0.28)'
    g.fillRect(0, h * 0.022, w, 3)
    g.fillRect(0, h * 0.975, w, 3)
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.fillStyle = 'rgba(43,29,20,0.55)'
    g.fillRect(w * 0.26, h * 0.044, w * 0.48, 4)
    g.fillRect(w * 0.26, h * 0.15, w * 0.48, 4)
    g.fillStyle = INK
    g.font = `600 ${w * 0.32}px ${TITLE}`
    g.fillText(p.index, w / 2, h * 0.124)
    // The title runs down the spine, with what it is about after it if there is room.
    g.save()
    g.translate(w / 2, h * 0.19)
    g.rotate(Math.PI / 2)
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillStyle = INK
    const room = h * 0.76
    const fit = (text: string, size: number) => {
      do g.font = `600 ${(size -= 2)}px ${TITLE}`
      while (g.measureText(text).width > room)
      return size
    }
    const size = fit(p.title, w * 0.46)
    if (size < w * 0.3) {
      // Too long for one line: broken near the middle, where there's a space.
      const cut = p.title.lastIndexOf(' ', p.title.length * 0.55)
      const lines = [p.title.slice(0, cut), p.title.slice(cut + 1)]
      const small = Math.min(...lines.map((l) => fit(l, w * 0.36)))
      g.font = `600 ${small}px ${TITLE}`
      lines.forEach((l, i) => g.fillText(l, 0, (i ? 0.55 : -0.55) * small))
      g.restore()
      return
    }
    const used = g.measureText(p.title).width
    g.fillText(p.title, 0, 0)
    g.font = `italic 500 ${w * 0.25}px ${SERIF}`
    g.globalAlpha = 0.72
    if (used + w * 0.24 + g.measureText(p.kicker).width < room) g.fillText(p.kicker, used + w * 0.24, w * 0.03)
    g.restore()
  }

export const cover =
  (p: Project, colour: string): Draw =>
  (g, w, h) => {
    cloth(g, w, h, colour, false)
    g.fillStyle = 'rgba(40,18,6,0.16)'
    g.fillRect(w * 0.035, 0, w * 0.02, h)
    g.fillStyle = INK
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
    const y = set(g, p.title, w * 0.12, h * 0.17, w * 0.76, w * 0.13, `600 ${w * 0.12}px ${TITLE}`)
    g.globalAlpha = 0.75
    set(g, p.kicker, w * 0.12, y - w * 0.03, w * 0.76, w * 0.07, `italic 500 ${w * 0.058}px ${SERIF}`)
    g.globalAlpha = 1
    g.fillStyle = GILT
    g.fillRect(w * 0.12, h * 0.885, w * 0.12, 4)
    g.font = `600 ${w * 0.075}px ${TITLE}`
    g.fillText(p.index, w * 0.12, h * 0.945)
  }

/** Paper, a little darker down in the fold. */
function paper(g: Ctx, w: number, h: number, fold: 'left' | 'right') {
  g.fillStyle = PAPER
  g.fillRect(0, 0, w, h)
  shade(g, w, h, fold)
}
function shade(g: Ctx, w: number, h: number, fold: 'left' | 'right') {
  const s = fold === 'left' ? g.createLinearGradient(0, 0, w * 0.16, 0) : g.createLinearGradient(w, 0, w * 0.84, 0)
  s.addColorStop(0, 'rgba(58,34,16,0.42)')
  s.addColorStop(0.35, 'rgba(58,34,16,0.12)')
  s.addColorStop(1, 'rgba(58,34,16,0)')
  g.fillStyle = s
  g.fillRect(0, 0, w, h)
}

export const leftPage =
  (p: Project): Draw =>
  (g, w, h) => {
    paper(g, w, h, 'right')
    const m = w * 0.1
    const width = w - m * 2
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    g.fillStyle = SOFT
    g.font = `italic 500 ${w * 0.036}px ${SERIF}`
    g.fillText(profile.library, m, h * 0.075)
    g.textAlign = 'right'
    g.fillText(p.index, w - m, h * 0.075)
    g.textAlign = 'left'
    g.fillStyle = INK
    const long = p.title.length > 18
    const size = w * (long ? 0.094 : 0.125)
    let y = set(g, p.title, m, h * 0.2, width, size * 1.05, `600 ${size}px ${TITLE}`)
    g.fillStyle = SOFT
    y = set(g, p.subtitle ?? p.kicker, m, y - size * 0.3, width, w * 0.055, `italic 500 ${w * 0.046}px ${SERIF}`)
    g.fillStyle = INK
    // With no figures to show, there's room to set it larger.
    const body = w * (p.facts?.length ? 0.043 : 0.054)
    y = set(g, p.summary, m, y + w * 0.045, width, body * 1.34, `450 ${body}px ${SERIF}`)
    if (p.facts?.length) {
      const facts = p.facts.slice(0, 3)
      const top = Math.max(y + w * 0.03, h * 0.72)
      facts.forEach((f, i) => {
        const x = m + (width / facts.length) * i
        g.fillStyle = '#8d3f27'
        set(g, f.value, x, top + w * 0.05, width / facts.length, w * 0.06, `600 ${w * 0.062}px ${TITLE}`, 1)
        g.fillStyle = SOFT
        set(g, f.label, x, top + w * 0.093, width / facts.length - w * 0.03, w * 0.037, `500 ${w * 0.032}px ${SERIF}`, 2)
      })
    }
    g.fillStyle = 'rgba(43,29,20,0.25)'
    g.fillRect(m, h * 0.9, width, 2)
    g.fillStyle = SOFT
    g.font = `italic 500 ${w * 0.034}px ${SERIF}`
    g.fillText(p.period, m, h * 0.94)
    g.textAlign = 'right'
    const free = width - g.measureText(p.period).width - w * 0.05
    let n = 3
    while (n > 1 && g.measureText(p.stack.slice(0, n).join(', ')).width > free) n--
    g.fillText(p.stack.slice(0, n).join(', '), w - m, h * 0.94)
  }

export const rightPage =
  (p: Project): Draw =>
  (g, w, h, shots) => {
    if (!PLATES[p.slug]) {
      paper(g, w, h, 'left')
      const line = workNotes.find((n) => n.slug === p.slug)?.line ?? p.summary
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
      g.fillStyle = '#8d3f27'
      g.font = `600 ${w * 0.34}px ${TITLE}`
      g.fillText('“', w * 0.1, h * 0.3)
      g.fillStyle = INK
      set(g, line, w * 0.12, h * 0.36, w * 0.76, w * 0.105, `500 ${w * 0.086}px ${TITLE}`)
      return
    }
    // Full-bleed, one above the other: each fills its half, whatever its own shape.
    g.fillStyle = '#e9e3d6'
    g.fillRect(0, 0, w, h)
    if (CHARTS.has(p.slug)) {
      // Printed on the page itself, whole: a chart without its axes says nothing.
      paper(g, w, h, 'left')
      g.globalCompositeOperation = 'multiply'
      shots.forEach((s, i) => {
        const k = Math.min((w * 0.84) / s.width, (h * 0.44) / s.height)
        g.drawImage(s, w * 0.53 - (s.width * k) / 2, h * (i ? 0.74 : 0.27) - (s.height * k) / 2, s.width * k, s.height * k)
      })
      g.globalCompositeOperation = 'source-over'
      return
    }
    shots.forEach((s, i) => {
      const k = Math.max(w / s.width, h / 2 / s.height)
      const [sw, sh] = [w / k, h / 2 / k]
      const [y, fold] = [(s.height - sh) * 0.2, w * 0.05]
      g.drawImage(s, 0, y, sw * 0.95, sh, fold, (h / 2) * i, w - fold, h / 2)
      // Nothing worth seeing goes down the fold: the picture's edge is drawn out into it.
      g.drawImage(s, 0, y, 2, sh, 0, (h / 2) * i, fold + 1, h / 2)
    })
    shade(g, w, h, 'left')
  }
