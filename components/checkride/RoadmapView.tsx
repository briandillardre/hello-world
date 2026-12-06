'use client'

/**
 * The roadmap: every certificate, rating and endorsement on the airplane path
 * as one clickable map. The main ladder runs top to bottom; what each step
 * unlocks branches beside it. Every node opens to its gates — age, medical,
 * hours, training, endorsements, knowledge test, checkride — each with the
 * regulation that sets it, and the learner can tick the ones already cleared.
 */
import { useMemo } from 'react'
import { ROADMAP } from '@/lib/checkride/roadmap'
import type { GateKind, Progress, RoadNode } from '@/lib/checkride/types'
import { Refs, Tick } from './ui'

export const GATE_STYLE: Record<GateKind, { tag: string; cls: string; word: string }> = {
  age: { tag: 'AGE', cls: 'bg-slate-800 text-slate-200', word: 'Age' },
  language: { tag: 'ENG', cls: 'bg-slate-800 text-slate-200', word: 'English' },
  medical: { tag: 'MED', cls: 'bg-rose-950 text-rose-200 border border-rose-800', word: 'Medical' },
  hours: { tag: 'HRS', cls: 'bg-sky-950 text-sky-200 border border-sky-800', word: 'Hours' },
  training: { tag: 'TRN', cls: 'bg-sky-950 text-sky-200 border border-sky-800', word: 'Training' },
  endorsement: { tag: 'END', cls: 'bg-amber-950 text-amber-200 border border-amber-800', word: 'Endorsement' },
  knowledge: { tag: 'TEST', cls: 'bg-fuchsia-950 text-fuchsia-200 border border-fuchsia-800', word: 'Knowledge test' },
  practical: { tag: 'RIDE', cls: 'bg-emerald-950 text-emerald-200 border border-emerald-700', word: 'Checkride' },
  certificate: { tag: 'CERT', cls: 'bg-slate-800 text-slate-200', word: 'Certificate' },
  currency: { tag: 'CUR', cls: 'bg-teal-950 text-teal-200 border border-teal-800', word: 'Currency' },
}

const CORE = ['student', 'first-solo', 'solo-xc', 'private-asel', 'instrument-airplane', 'commercial-asel', 'atp-airplane']

/** A gate's tick is keyed by its words (a short hash), so reordering a node's gates never moves a tick. */
export function gateKey(nodeId: string, g: { text: string }) {
  let h = 5381
  for (let i = 0; i < g.text.length; i++) h = ((h * 33) ^ g.text.charCodeAt(i)) >>> 0
  return `gate-${nodeId}-${h.toString(36)}`
}

export function nodeProgress(n: RoadNode, p: Progress): number {
  return n.gates.length ? n.gates.filter((g) => p.checks[gateKey(n.id, g)]).length / n.gates.length : 0
}

function NodeTile({ n, p, onOpen, here, behind }: { n: RoadNode; p: Progress; onOpen: (id: string) => void; here: boolean; behind?: boolean }) {
  const done = nodeProgress(n, p)
  const kinds = Array.from(new Set(n.gates.map((g) => g.kind)))
  return (
    <button type="button" onClick={() => onOpen(n.id)}
      className={`group w-full text-left rounded-2xl border px-3 py-3 min-h-[64px] transition-colors ${here ? 'border-fuchsia-400 bg-fuchsia-950/30' : done === 1 || behind ? 'border-emerald-800 bg-emerald-950/20' : 'border-slate-700 bg-slate-900 hover:border-sky-600'}`}>
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold text-slate-50 text-[15px]">{n.title}</span>
        {n.prep === 'deep' && <span className="rounded-full bg-sky-500 px-2 py-0.5 text-[10.5px] font-bold text-slate-950">STUDY</span>}
      </span>
      <span className="mt-1.5 flex flex-wrap gap-1">
        {kinds.map((k) => <span key={k} className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${GATE_STYLE[k].cls}`}>{GATE_STYLE[k].tag}</span>)}
      </span>
      {done > 0 && <span className="mt-2 block h-1 rounded-full bg-slate-800"><span className="block h-1 rounded-full bg-emerald-400" style={{ width: `${done * 100}%` }} /></span>}
      {here && <span className="mt-1 block font-mono text-[10.5px] uppercase tracking-[0.14em] text-fuchsia-300">You are here</span>}
      {behind && !here && <span className="mt-1 block font-mono text-[10.5px] uppercase tracking-[0.14em] text-emerald-300">Behind you</span>}
    </button>
  )
}

export function RoadmapView({ p, onOpen }: { p: Progress; onOpen: (id: string) => void }) {
  const byId = useMemo(() => new Map(ROADMAP.map((n) => [n.id, n])), [])
  const here = Object.keys(p.checks).find((k) => k.startsWith('here-'))?.slice(5) ?? 'private-asel'
  if (ROADMAP.length === 0) return <p className="text-slate-400">The roadmap is loading its gates.</p>
  const core = CORE.map((id) => byId.get(id)).filter(Boolean) as RoadNode[]
  const lane = (track: RoadNode['track']) => ROADMAP.filter((n) => n.track === track)
  // A side branch hangs under the LAST core step it needs; one that needs no core step (ground instructor) joins the other ways in.
  const branchesOf = (id: string) => ROADMAP.filter((n) => (n.track === 'endorsement' || n.track === 'instructor') && n.requires.includes(id) && n.requires.every((r) => r === id || CORE.indexOf(r) <= CORE.indexOf(id)))
  const placed = new Set(core.flatMap((n) => branchesOf(n.id).map((b) => b.id)))
  const ways = ROADMAP.filter((n) => n.track === 'alt' || ((n.track === 'endorsement' || n.track === 'instructor') && !placed.has(n.id)))
  const hereIdx = CORE.indexOf(here)
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
        <p className="mb-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-300">Reading the map</p>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-[12px] text-slate-300">
          {(Object.keys(GATE_STYLE) as GateKind[]).map((k) => <span key={k} className="flex items-center gap-1"><span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${GATE_STYLE[k].cls}`}>{GATE_STYLE[k].tag}</span>{GATE_STYLE[k].word}</span>)}
          <span className="flex items-center gap-1"><span className="rounded-full bg-sky-500 px-2 py-0.5 text-[10.5px] font-bold text-slate-950">STUDY</span>full prep in this app</span>
        </div>
      </div>
      <ol className="relative space-y-3 before:absolute before:left-[15px] before:top-4 before:bottom-4 before:w-0.5 before:bg-[repeating-linear-gradient(to_bottom,#38bdf8_0_6px,transparent_6px_12px)]">
        {core.map((n, i) => {
          const branches = branchesOf(n.id)
          return (
            <li key={n.id} className="relative pl-10">
              <span aria-hidden className={`absolute left-0 top-3 grid h-8 w-8 place-items-center rounded-full border-2 font-mono text-[12px] font-bold ${here === n.id ? 'border-fuchsia-400 bg-fuchsia-500 text-slate-950' : nodeProgress(n, p) === 1 || (hereIdx > 0 && i < hereIdx) ? 'border-emerald-400 bg-emerald-500 text-slate-950' : 'border-sky-400 bg-slate-950 text-sky-300'}`}>{(hereIdx > 0 && i < hereIdx) ? '✓' : i + 1}</span>
              <NodeTile n={n} p={p} onOpen={onOpen} here={here === n.id} behind={hereIdx > 0 && i < hereIdx} />
              {branches.length > 0 && (
                <div className="mt-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">Unlocks alongside</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{branches.map((b) => <NodeTile key={b.id} n={b} p={p} onOpen={onOpen} here={here === b.id} />)}</div>
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {ways.length > 0 && (
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-slate-400 mb-2">Other ways in, any time</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{ways.map((n) => <NodeTile key={n.id} n={n} p={p} onOpen={onOpen} here={here === n.id} />)}</div>
        </div>
      )}
      {lane('keep').length > 0 && (
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-teal-300 mb-1">Staying legal after you pass</p>
          <p className="text-[12.5px] text-slate-400 mb-2">Medical, flight review and currency. These follow you through every certificate.</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{lane('keep').map((n) => <NodeTile key={n.id} n={n} p={p} onOpen={onOpen} here={here === n.id} />)}</div>
        </div>
      )}
    </div>
  )
}

export function NodeDetail({ n, p, qCount, onToggle, onHere, onQuiz, onStudyPrivate, onBack }: {
  n: RoadNode
  p: Progress
  qCount: number
  onToggle: (key: string) => void
  onHere: (id: string) => void
  onQuiz: () => void
  onStudyPrivate: () => void
  onBack: () => void
}) {
  const needs = n.requires.map((id) => ROADMAP.find((x) => x.id === id)).filter(Boolean) as RoadNode[]
  const isHere = !!p.checks[`here-${n.id}`] || (!Object.keys(p.checks).some((k) => k.startsWith('here-')) && n.id === 'private-asel')
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm text-slate-400 hover:text-slate-200 min-h-[40px]">← Roadmap</button>
      <div>
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-fuchsia-300">{n.kind === 'keep' ? 'Staying legal' : n.kind}</p>
        <h2 className="text-2xl font-bold text-slate-50 [text-wrap:balance]">{n.title}</h2>
        <p className="mt-1 text-[14.5px] text-slate-300">{n.summary}</p>
        {n.typical && <p className="mt-1 text-[12.5px] text-slate-400">Typical: {n.typical.replace(/^typical:?\s*/i, '')}</p>}
        {needs.length > 0 && <p className="mt-2 text-[12.5px] text-slate-400">Comes after: {needs.map((x) => x.title).join(' · ')}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {n.prep === 'deep' && <button type="button" onClick={onStudyPrivate} className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Open the month plan</button>}
        {qCount > 0 && <button type="button" onClick={onQuiz} className="rounded-xl border border-sky-600 px-4 py-2.5 font-semibold text-sky-200 min-h-[44px]">Quiz me · {qCount}</button>}
        {!isHere && <button type="button" onClick={() => onHere(n.id)} className="rounded-xl border border-slate-700 px-4 py-2.5 text-slate-300 min-h-[44px]">I’m working on this</button>}
      </div>
      <ol className="space-y-2">
        {n.gates.map((g, i) => {
          const k = gateKey(n.id, g)
          const on = !!p.checks[k]
          const st = GATE_STYLE[g.kind]
          return (
            <li key={i} className={`rounded-2xl border p-3 ${on ? 'border-emerald-800 bg-emerald-950/20' : 'border-slate-800 bg-slate-900'}`}>
              <div className="flex items-start gap-2">
                <Tick on={on} label={g.text} onToggle={() => onToggle(k)} />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${st.cls}`}>{st.tag}</span>
                    <span className="font-semibold text-slate-100 text-[14.5px]">{g.text}</span>
                  </div>
                  {g.detail && g.detail.length > 0 && <ul className="space-y-0.5 text-[13px] text-slate-300">{g.detail.map((d, j) => <li key={j}>· {d}</li>)}</ul>}
                  <Refs refs={g.refs} />
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      {n.limits && n.limits.length > 0 && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
          <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1">Limits</p>
          <ul className="space-y-1 text-[13.5px] text-slate-300">{n.limits.map((l, j) => <li key={j}>· {l}</li>)}</ul>
        </div>
      )}
      {n.acs && <a href={n.acs.url} target="_blank" rel="noreferrer" className="inline-block text-[13px] text-sky-300 underline">{n.acs.name} ↗</a>}
    </div>
  )
}
