import { useMemo } from 'react'
import { milestones } from '../../data/timeline'
import { speaking } from '../../data/speaking'
import { Armchair, BookStack, Bookshelf, DeskChair, DiningChair, FloorLamp, Mug, OpenBook, Plant, RoundTable, Sofa, Table, TableLamp } from './furniture'
import { Interactable } from './Interactable'
import { CHAIRS, FURNITURE, PLANTS, ROOM, type Chair } from './layout'
import { materials } from './materials'
import { Ball, Cyl, HAND, RBox, SANS, SERIF, useCanvasTexture } from './primitives'
import { PROJECT_RESERVE, ProjectBooks } from './ProjectBooks'
import { WallClock } from './Room'

// Every furnished area of the library, placed from layout.ts. Each interactive area is wrapped in an
// Interactable that opens its content.

const F = FURNITURE

function ChairAt({ c }: { c: Chair }) {
  const rot: [number, number, number] = [0, c.yaw, 0]
  const pos: [number, number, number] = [c.pos[0], 0, c.pos[1]]
  if (c.kind === 'armchair') return <Armchair position={pos} rotation={rot} fabric={c.id === 'lounge_a' ? 'forest' : 'terracotta'} />
  if (c.kind === 'desk') return <DeskChair position={pos} rotation={rot} />
  return <DiningChair position={pos} rotation={rot} cushion={c.kind === 'chess' ? 'terracotta' : 'forest'} />
}

// ---------------------------------------------------------------------------------------------------------------

function Reception({ lights }: { lights: boolean }) {
  const { pos, w, d, h } = F.reception
  const sign = useCanvasTexture(
    640,
    120,
    (ctx, cw, ch) => {
      ctx.fillStyle = '#33493a'
      ctx.fillRect(0, 0, cw, ch)
      ctx.fillStyle = '#e3c48a'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `600 52px ${SERIF}`
      ctx.fillText('The Living Library', cw / 2, ch / 2 - 4)
    },
    [],
  )
  return (
    <Interactable zone="reception" beacon={[pos[0], 1.85, pos[1]]}>
      <group name="reception_desk" position={[pos[0], 0, pos[1]]}>
        {/* visitor-facing front panel and counter */}
        <RBox size={[w, h - 0.05, 0.08]} position={[0, (h - 0.05) / 2, d / 2 - 0.04]} mat="forest" radius={0.03} />
        <RBox size={[0.08, h - 0.05, d]} position={[-w / 2 + 0.04, (h - 0.05) / 2, 0]} mat="forest" radius={0.03} />
        <RBox size={[0.08, h - 0.05, d]} position={[w / 2 - 0.04, (h - 0.05) / 2, 0]} mat="forest" radius={0.03} />
        {[-1, 0, 1].map((i) => (
          <RBox key={i} size={[0.7, 0.62, 0.02]} position={[i * 0.92, 0.48, d / 2 + 0.005]} mat="forestDeep" radius={0.015} cast={false} />
        ))}
        <RBox size={[w + 0.12, 0.06, 0.42]} position={[0, h, d / 2 - 0.12]} mat="woodLight" radius={0.025} />
        {/* staff-side work surface */}
        <RBox size={[w - 0.16, 0.04, d - 0.2]} position={[0, 0.78, -0.06]} mat="wood" radius={0.015} />
        <mesh position={[0, 0.9, d / 2 + 0.05]}>
          <planeGeometry args={[1.5, 0.28]} />
          <meshStandardMaterial map={sign} roughness={0.6} />
        </mesh>
        <TableLamp position={[-1.15, h + 0.03, d / 2 - 0.15]} light={lights} />
        <Plant kind="snake" scale={0.45} position={[1.25, h + 0.03, d / 2 - 0.15]} seed={4} />
        <OpenBook position={[0.35, h + 0.035, d / 2 - 0.12]} rotation={[0, 0.15, 0]} cover="#7a3b2a" />
        {/* service bell */}
        <group position={[-0.55, h + 0.03, d / 2 - 0.1]}>
          <Cyl r={0.06} h={0.012} position={[0, 0.006, 0]} mat="woodDark" />
          <Ball r={0.045} position={[0, 0.02, 0]} scale={[1, 0.75, 1]} mat="brass" />
        </group>
        <BookStack position={[0.9, 0.8, -0.1]} count={4} seed={3} />
        <Mug position={[-0.4, 0.8, -0.12]} />
      </group>
    </Interactable>
  )
}

function MainShelf() {
  const { pos, w, d, h } = F.mainShelf
  return (
    <group>
      <Interactable zone="projects" beacon={[pos[0] - 0.55, 3.45, pos[1] + 0.3]}>
        <Bookshelf position={[pos[0], 0, pos[1]]} w={w} h={h} d={d} rows={6} modules={4} reserve={[PROJECT_RESERVE]} seed={2} />
      </Interactable>
      <ProjectBooks />
      {/* a rolling library ladder leaning on the right-hand bay */}
      <group position={[pos[0] + 2.6, 0, pos[1] + 0.55]} rotation={[-0.2, 0, 0]}>
        <RBox size={[0.05, 3.0, 0.05]} position={[-0.25, 1.5, 0]} mat="woodDark" radius={0.02} />
        <RBox size={[0.05, 3.0, 0.05]} position={[0.25, 1.5, 0]} mat="woodDark" radius={0.02} />
        {Array.from({ length: 8 }, (_, i) => (
          <RBox key={i} size={[0.5, 0.035, 0.06]} position={[0, 0.3 + i * 0.34, 0]} mat="wood" radius={0.012} />
        ))}
      </group>
    </group>
  )
}

function AchievementWall() {
  const { pos, w, d, h } = F.achievementBench
  // Titles come straight from the speaking entries and the hackathon milestone: nothing new is claimed here.
  const items = useMemo(() => {
    const hack = milestones.find((m) => /hackathon/i.test(m.title))
    return [...speaking.map((s) => ({ top: s.kind, bottom: s.org })), ...(hack ? [{ top: 'Hackathon', bottom: hack.title }] : [])].slice(0, 5)
  }, [])
  const frames = [
    { x: -1.05, y: 2.35, w: 0.62, h: 0.78 },
    { x: -0.25, y: 2.55, w: 0.72, h: 0.56 },
    { x: 0.6, y: 2.3, w: 0.62, h: 0.78 },
    { x: -0.5, y: 1.65, w: 0.66, h: 0.5 },
    { x: 0.35, y: 1.52, w: 0.52, h: 0.52 },
  ]
  return (
    <Interactable zone="achievements" beacon={[pos[0], 3.35, pos[1] + 0.1]}>
      <group name="achievement_wall" position={[pos[0], 0, ROOM.minZ + 0.03]}>
        {frames.map((f, i) => (
          <Frame key={i} {...f} item={items[i % items.length]} tone={i} />
        ))}
      </group>
      <group position={[pos[0], 0, pos[1]]}>
        <RBox size={[w, 0.06, d]} position={[0, h, 0]} mat="woodLight" radius={0.025} />
        <RBox size={[0.06, h, d - 0.06]} position={[-w / 2 + 0.12, h / 2, 0]} mat="woodDark" radius={0.02} />
        <RBox size={[0.06, h, d - 0.06]} position={[w / 2 - 0.12, h / 2, 0]} mat="woodDark" radius={0.02} />
        <BookStack position={[0.6, h + 0.03, 0]} count={2} seed={9} />
      </group>
      <WallClock position={[pos[0] + 1.6, 3.4, ROOM.minZ + 0.05]} />
    </Interactable>
  )
}

function Frame({ x, y, w, h, item, tone }: { x: number; y: number; w: number; h: number; item: { top: string; bottom: string }; tone: number }) {
  const tex = useCanvasTexture(
    Math.round(w * 400),
    Math.round(h * 400),
    (ctx, cw, ch) => {
      ctx.fillStyle = '#f4ead6'
      ctx.fillRect(0, 0, cw, ch)
      ctx.strokeStyle = tone % 2 ? '#b9693f' : '#4a6650'
      ctx.lineWidth = 3
      ctx.strokeRect(14, 14, cw - 28, ch - 28)
      // a small emblem
      ctx.fillStyle = tone % 2 ? '#b9693f' : '#4a6650'
      ctx.beginPath()
      ctx.arc(cw / 2, ch * 0.3, Math.min(cw, ch) * 0.1, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#3b3a38'
      ctx.textAlign = 'center'
      ctx.font = `600 ${Math.round(cw * 0.085)}px ${SERIF}`
      fitText(ctx, item.top, cw / 2, ch * 0.56, cw - 50)
      ctx.font = `400 ${Math.round(cw * 0.05)}px ${SANS}`
      fitText(ctx, item.bottom, cw / 2, ch * 0.7, cw - 50)
    },
    [item.top, item.bottom],
  )
  return (
    <group position={[x, y, 0]}>
      <RBox size={[w + 0.08, h + 0.08, 0.04]} position={[0, 0, 0.02]} mat={tone % 3 === 0 ? 'woodDark' : tone % 3 === 1 ? 'brass' : 'wood'} radius={0.012} />
      <mesh position={[0, 0, 0.042]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  )
}

function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number) {
  let t = text
  while (ctx.measureText(t).width > maxW && t.length > 4) t = t.slice(0, -2)
  ctx.fillText(t === text ? t : `${t.trimEnd()}…`, x, y)
}

function ResearchCorner({ lights }: { lights: boolean }) {
  const { pos, w, d, h } = F.researchDesk
  const shelf = F.researchShelf
  const cork = useCanvasTexture(
    512,
    320,
    (ctx, cw, ch) => {
      ctx.fillStyle = '#b48a5e'
      ctx.fillRect(0, 0, cw, ch)
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(90, 60, 30, ${Math.random() * 0.15})`
        ctx.fillRect(Math.random() * cw, Math.random() * ch, 2, 2)
      }
      const notes = [
        { x: 40, y: 34, c: '#f4ead6', t: 'gradient descent' },
        { x: 200, y: 50, c: '#e8c9a8', t: 'pgvector' },
        { x: 350, y: 30, c: '#f4ead6', t: 'Landsat LST' },
        { x: 70, y: 170, c: '#d8e0c8', t: 'heartbeats' },
        { x: 250, y: 180, c: '#f4ead6', t: 'row locks' },
      ]
      for (const n of notes) {
        ctx.save()
        ctx.translate(n.x + 60, n.y + 50)
        ctx.rotate((n.x % 7) * 0.012 - 0.04)
        ctx.fillStyle = 'rgba(0,0,0,0.15)'
        ctx.fillRect(-56, -44, 124, 100)
        ctx.fillStyle = n.c
        ctx.fillRect(-60, -48, 120, 96)
        ctx.fillStyle = '#b9693f'
        ctx.beginPath()
        ctx.arc(0, -38, 6, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#3b3a38'
        ctx.font = `600 24px ${HAND}`
        ctx.textAlign = 'center'
        ctx.fillText(n.t, 0, 8)
        ctx.restore()
      }
    },
    [],
  )
  return (
    <group>
      <Interactable zone="research" beacon={[pos[0] - 0.75, 1.55, pos[1] + 0.2]}>
        <Table position={[pos[0], 0, pos[1]]} w={w} d={d} h={h} top="wood" legs="woodDark" />
        {/* notebooks: the learning log */}
        <BookStack position={[pos[0] - 0.8, h, pos[1] + 0.1]} rotation={[0, 0.3, 0]} count={4} seed={6} />
        <OpenBook position={[pos[0] - 0.25, h, pos[1] + 0.22]} rotation={[0, -0.12, 0]} cover="#33493a" />
        <mesh position={[pos[0], 1.7, ROOM.minZ + 0.03]}>
          <planeGeometry args={[1.7, 1.06]} />
          <meshStandardMaterial map={cork} roughness={1} />
        </mesh>
        <RBox size={[1.78, 1.14, 0.03]} position={[pos[0], 1.7, ROOM.minZ + 0.012]} mat="woodDark" radius={0.01} cast={false} />
        <Bookshelf position={[shelf.pos[0], 0, shelf.pos[1]]} rotation={[0, shelf.yaw, 0]} w={shelf.w} h={shelf.h} d={shelf.d} rows={5} seed={7} />
      </Interactable>
      <Interactable zone="computer" beacon={[pos[0] + 0.45, 1.75, pos[1] - 0.1]}>
        <group position={[pos[0] + 0.45, h, pos[1] - 0.12]}>
          <RBox size={[0.62, 0.4, 0.05]} position={[0, 0.36, 0]} mat="graphite" radius={0.02} />
          <mesh position={[0, 0.36, 0.027]}>
            <planeGeometry args={[0.56, 0.34]} />
            <primitive object={materials().screen} attach="material" />
          </mesh>
          <RBox size={[0.06, 0.14, 0.05]} position={[0, 0.09, -0.02]} mat="graphite" radius={0.015} />
          <RBox size={[0.24, 0.015, 0.16]} position={[0, 0.008, -0.02]} mat="graphite" radius={0.006} />
          <RBox size={[0.46, 0.02, 0.15]} position={[0, 0.01, 0.3]} mat="graphiteSoft" radius={0.008} />
          <RBox size={[0.07, 0.025, 0.1]} position={[0.36, 0.012, 0.3]} mat="graphiteSoft" radius={0.02} />
        </group>
      </Interactable>
      <TableLamp position={[pos[0] + 1.05, h, pos[1] - 0.15]} light={lights} />
      <Mug position={[pos[0] - 0.05, h, pos[1] + 0.32]} />
    </group>
  )
}

function ReadingTables({ lights }: { lights: boolean }) {
  const { pos, w, d, h } = F.readingTable
  return (
    <Interactable zone="reading" beacon={[pos[0], 1.55, pos[1]]}>
      <group name="reading_table">
        <Table position={[pos[0], 0, pos[1]]} w={w} d={d} h={h} />
        <OpenBook position={[pos[0] - 1.2, h, pos[1] + 0.25]} rotation={[0, 3.1, 0]} cover="#9c5b3c" />
        <OpenBook position={[pos[0] + 1.2, h, pos[1] - 0.25]} rotation={[0, 0.05, 0]} cover="#33493a" />
        <BookStack position={[pos[0] + 0.1, h, pos[1] + 0.05]} count={3} seed={12} />
        <TableLamp position={[pos[0] - 0.4, h, pos[1] - 0.1]} light={lights} />
        <TableLamp position={[pos[0] + 0.65, h, pos[1] + 0.12]} />
        <Mug position={[pos[0] + 1.5, h, pos[1] + 0.3]} />
      </group>
    </Interactable>
  )
}

function Lounge({ lights }: { lights: boolean }) {
  const rug = F.loungeRug
  const sofa = F.sofa
  const ct = F.coffeeTable
  const ls = F.literaryShelf
  return (
    <group name="literary_lounge">
      <mesh position={[rug.pos[0], 0.006, rug.pos[1]]} rotation={[-Math.PI / 2, 0, 0]} material={materials().rug} receiveShadow raycast={() => null}>
        <planeGeometry args={[rug.w, rug.d]} />
      </mesh>
      <Sofa position={[sofa.pos[0], 0, sofa.pos[1]]} rotation={[0, sofa.yaw, 0]} w={sofa.w} />
      <FloorLamp position={[-8.4, 0, 1.9]} light={lights} />
      <Interactable zone="lounge" beacon={[ct.pos[0], 1.3, ct.pos[1]]}>
        <RoundTable position={[ct.pos[0], 0, ct.pos[1]]} r={ct.r} h={ct.h} />
        <BookStack position={[ct.pos[0] - 0.15, ct.h, ct.pos[1] - 0.1]} count={3} seed={21} />
        <OpenBook position={[ct.pos[0] + 0.18, ct.h, ct.pos[1] + 0.15]} rotation={[0, 1.2, 0]} cover="#7a3b2a" />
        <Bookshelf position={[ls.pos[0], 0, ls.pos[1]]} rotation={[0, ls.yaw, 0]} w={ls.w} h={ls.h} d={ls.d} rows={2} seed={14} />
        <Plant kind="snake" scale={0.5} position={[ls.pos[0] + 0.05, ls.h, ls.pos[1] + 0.5]} seed={8} />
      </Interactable>
    </group>
  )
}

function ChessCorner({ lights }: { lights: boolean }) {
  const { pos, w, d, h } = F.chessTable
  const board = useCanvasTexture(
    256,
    256,
    (ctx, s) => {
      const c = s / 8
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#4d3122' : '#e7d6b0'
        ctx.fillRect(x * c, y * c, c, c)
      }
    },
    [],
  )
  // A mid-game position, purely decorative.
  const pieces: [number, number, boolean, number][] = [
    [1, 1, true, 0.07],
    [2, 2, true, 0.07],
    [4, 1, true, 0.12],
    [3, 3, true, 0.09],
    [5, 2, true, 0.07],
    [6, 1, true, 0.1],
    [1, 6, false, 0.07],
    [3, 5, false, 0.07],
    [4, 6, false, 0.12],
    [5, 4, false, 0.09],
    [6, 6, false, 0.07],
    [2, 6, false, 0.1],
  ]
  const sq = 0.5 / 8
  return (
    <group name="chess_corner">
      <Interactable zone="chess" beacon={[pos[0], 1.35, pos[1]]}>
        <Table position={[pos[0], 0, pos[1]]} w={w} d={d} h={h} top="woodDark" />
        <mesh position={[pos[0], h + 0.004, pos[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[0.5, 0.5]} />
          <meshStandardMaterial map={board} roughness={0.5} />
        </mesh>
        {pieces.map(([x, z, light, ph], i) => (
          <group key={i} position={[pos[0] - 0.25 + sq * (x + 0.5), h, pos[1] - 0.25 + sq * (z + 0.5)]}>
            <Cyl r={0.017} rb={0.022} h={ph} position={[0, ph / 2, 0]} mat={light ? 'cream' : 'graphite'} seg={10} />
            <Ball r={0.016} position={[0, ph + 0.01, 0]} mat={light ? 'cream' : 'graphite'} />
          </group>
        ))}
      </Interactable>
      <FloorLamp position={[-8.35, 0, 5.6]} light={lights} />
    </group>
  )
}

function WritingDesk() {
  const { pos, w, d, h, yaw } = F.writingDesk
  return (
    <Interactable zone="contact" beacon={[pos[0], 1.5, pos[1]]}>
      <group name="writing_desk" position={[pos[0], 0, pos[1]]} rotation={[0, yaw, 0]}>
        <Table w={w} d={d} h={h} top="wood" legs="woodDark" />
        {/* writing slope with letter paper, inkwell and a stack of envelopes */}
        <RBox size={[0.5, 0.03, 0.36]} position={[0.1, h + 0.04, 0.05]} rotation={[0.18, 0, 0]} mat="woodDark" radius={0.01} />
        <RBox size={[0.3, 0.004, 0.38]} position={[0.1, h + 0.062, 0.06]} rotation={[0.18, 0.04, 0]} mat="cream" radius={0.001} cast={false} />
        <group position={[-0.45, h, 0.1]}>
          <Cyl r={0.04} rb={0.05} h={0.06} position={[0, 0.03, 0]} mat="graphite" seg={12} />
          <Cyl r={0.004} h={0.2} position={[0.01, 0.12, 0]} rotation={[0, 0, -0.3]} mat="cream" seg={6} />
        </group>
        <group position={[0.65, h, 0.05]}>
          {[0, 1, 2].map((i) => (
            <RBox key={i} size={[0.22, 0.008, 0.12]} position={[0, 0.004 + i * 0.009, 0]} rotation={[0, i * 0.12 - 0.1, 0]} mat={i === 1 ? 'parchment' : 'cream'} radius={0.002} cast={false} />
          ))}
        </group>
        <TableLamp position={[-0.7, h, -0.22]} />
      </group>
      {/* postbox */}
      <group position={[F.postbox.pos[0], 0, F.postbox.pos[1]]}>
        <RBox size={[0.36, 1.05, 0.36]} position={[0, 0.52, 0]} mat="terracotta" radius={0.12} />
        <RBox size={[0.42, 0.08, 0.42]} position={[0, 1.07, 0]} mat="woodDark" radius={0.03} />
        <RBox size={[0.2, 0.03, 0.02]} position={[-0.181, 0.8, 0]} rotation={[0, Math.PI / 2, 0]} mat="graphite" radius={0.01} cast={false} />
      </group>
    </Interactable>
  )
}

export function Furnishings({ lights }: { lights: boolean }) {
  return (
    <group name="furnishings">
      <Reception lights={lights} />
      <MainShelf />
      <AchievementWall />
      <ResearchCorner lights={lights} />
      <ReadingTables lights={lights} />
      <Lounge lights={lights} />
      <ChessCorner lights={lights} />
      <WritingDesk />
      {CHAIRS.map((c) => (
        <ChairAt key={c.id} c={c} />
      ))}
      {PLANTS.map((p, i) => (
        <Plant key={i} kind={p.kind} scale={p.scale} position={[p.pos[0], 0, p.pos[1]]} seed={i} />
      ))}
    </group>
  )
}
