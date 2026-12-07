'use client'

/**
 * The ACS as a sequence: the checkride day in order (paperwork → oral →
 * flight → after landing), every task a tile coloured by how ready you are,
 * and each task opening to its primer, its elements, the drill that flies it
 * to the top of the standard, and a log of real flights against it.
 */
import { useMemo, useState } from 'react'
import { ASEL_TASKS, SEQUENCE, standardsOf, taskOf, tolerances, type AcsTask } from '@/lib/checkride/acs'
import { drillFor, flightStatus, type Readiness, type Status } from '@/lib/checkride/engine'
import { parseAcsReferences } from '@/lib/checkride/refs'
import type { Bank, FlightRecord, Primer, Progress, Question } from '@/lib/checkride/types'
import { Bar, Card, Refs, Ring, STATUS_STYLE } from './ui'

const KIND_WORDS = { K: 'Knowledge', R: 'Risk management', S: 'Skills — the standard you fly to' } as const

export function taskHash(code: string) { return `task-${code.replace(/\./g, '-')}` }
export function codeFromHash(h: string): string | null {
  const m = /^task-(PA-[IVX]+-[A-Z])$/.exec(h)
  return m ? m[1].replace(/-/g, '.') : null
}

export function primerFor(banks: Bank[], task: string): Primer | null {
  for (const b of banks) for (const p of b.primers ?? []) if (p.task === task) return p
  return null
}

function tone(score: number): string {
  return score >= 0.9 ? 'border-emerald-600 bg-emerald-950/30' : score >= 0.6 ? 'border-amber-600/70 bg-amber-950/20' : score > 0 ? 'border-sky-700 bg-sky-950/30' : 'border-slate-800 bg-slate-900'
}

export function AcsMap({ rd, onOpen, onPapers }: { rd: Readiness; onOpen: (code: string) => void; onPapers: () => void }) {
  return (
    <div className="space-y-6">
      {SEQUENCE.map((s, si) => {
        const st = rd.stages.find((x) => x.key === s.key)
        return (
          <section key={s.key}>
            <div className="flex items-center gap-3 mb-2">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-500 font-mono text-[12px] font-bold text-slate-950">{si + 1}</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-slate-50">{s.title}</h3>
                <p className="text-[12.5px] text-slate-400">{s.blurb}</p>
              </div>
              <span className="font-mono text-[13px] text-slate-300">{Math.round((st?.score ?? 0) * 100)}%</span>
            </div>
            {s.key === 'eligibility' ? (
              <button type="button" onClick={onPapers} className="w-full rounded-2xl border border-slate-700 bg-slate-900 p-3 text-left min-h-[56px] hover:border-sky-600">
                <span className="font-semibold text-slate-100">Hours, endorsements, IACRA, logbooks</span>
                <span className="block text-[12.5px] text-slate-400">The checklist the examiner opens with. Tap to tick it off.</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {s.tasks.map((code, i) => {
                  const r = rd.tasks[code]
                  if (!r) return null
                  return (
                    <button key={code} type="button" onClick={() => onOpen(code)}
                      className={`relative rounded-2xl border p-3 text-left min-h-[84px] transition-colors hover:border-sky-500 ${tone(r.score)}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-fuchsia-300">{i + 1}. {code.slice(3)}</span>
                        {r.flown && <span title={`Flown: ${STATUS_STYLE[r.flown].label}`} className={`h-2.5 w-2.5 rounded-full ${STATUS_STYLE[r.flown].dot}`}><span className="sr-only">Flown: {STATUS_STYLE[r.flown].label}</span></span>}
                      </span>
                      <span className="mt-1 block text-[13.5px] font-semibold leading-snug text-slate-100">{r.task.title}</span>
                      <span className="mt-2 block"><Bar done={r.score} total={1} tone={r.score >= 0.9 ? 'bg-emerald-400' : r.score >= 0.6 ? 'bg-amber-400' : 'bg-sky-400'} /></span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Dot({ s }: { s: Status }) {
  return <span title={STATUS_STYLE[s].label} className={`mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_STYLE[s].dot}`}><span className="sr-only">{STATUS_STYLE[s].label}: </span></span>
}

export function TaskView({ code, banks, p, rd, byEl, onBack, onQuiz, onLog, onDeleteLog, onOpen }: {
  code: string
  banks: Bank[]
  p: Progress
  rd: Readiness
  byEl: Map<string, Question[]>
  onBack: () => void
  onQuiz: (scope: string, title: string) => void
  onLog: (code: string, rec: FlightRecord) => void
  onDeleteLog: (code: string, index: number) => void
  onOpen: (code: string) => void
}) {
  const task = taskOf(code) as AcsTask
  const r = rd.tasks[code]
  const primer = primerFor(banks, code)
  const drill = drillFor(banks, code)
  const qCount = useMemo(() => new Set(task.elements.flatMap((e) => (byEl.get(e.code) ?? []).map((q) => q.id))).size, [task, byEl])
  const groups = (['K', 'R', 'S'] as const).map((k) => ({ k, els: task.elements.filter((e) => e.kind === k) })).filter((g) => g.els.length)
  const idx = ASEL_TASKS.findIndex((t) => t.code === code)
  const order = SEQUENCE.flatMap((s) => s.tasks)
  const pos = order.indexOf(code)
  const prev = pos > 0 ? order[pos - 1] : null
  const next = pos >= 0 && pos < order.length - 1 ? order[pos + 1] : null
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm text-slate-400 hover:text-slate-200 min-h-[40px]">← The checkride, in order</button>
      <div className="flex items-start gap-4">
        <Ring value={r?.score ?? 0} size={64} />
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">{code} · {task.areaTitle}</p>
          <h2 className="text-2xl font-bold text-slate-50 [text-wrap:balance]">{task.title}</h2>
          <p className="text-[12.5px] text-slate-400">
            Oral {r?.oral.mastered ?? 0}/{r?.oral.total ?? 0} mastered
            {r?.flown && <> · Flown: <span className={STATUS_STYLE[r.flown].text}>{STATUS_STYLE[r.flown].label}</span></>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={qCount === 0} onClick={() => onQuiz(code, `${code.slice(3)} · ${task.title}`)}
          className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px] disabled:opacity-40">Quiz this task{qCount ? <span className="font-normal"> · {qCount} in the bank</span> : ''}</button>
        {r?.flown && <button type="button" onClick={() => document.getElementById('log')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })} className="rounded-xl border border-slate-700 px-4 py-2.5 text-slate-200 min-h-[44px]">Log a flight</button>}
      </div>

      <Card>
        <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1">The objective</p>
        <p className="text-[14px] leading-relaxed text-slate-300">{task.objective}</p>
      </Card>

      {primer && (
        <Card className="border-sky-900">
          <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-sky-300 mb-2">What it all hangs on</p>
          <ol className="space-y-2 text-[14.5px] leading-relaxed text-slate-100 list-decimal pl-5">{primer.ideas.map((x, i) => <li key={i}>{x}</li>)}</ol>
          {primer.misconceptions && primer.misconceptions.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-900/60 bg-amber-950/20 p-3">
              <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-amber-300 mb-1">Commonly gotten wrong</p>
              <ul className="space-y-1 text-[13.5px] text-amber-100/90">{primer.misconceptions.map((x, i) => <li key={i}>· {x}</li>)}</ul>
            </div>
          )}
          <div className="mt-3"><Refs refs={primer.refs} /></div>
        </Card>
      )}

      {groups.map(({ k, els }) => (
        <section key={k}>
          <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1.5">{KIND_WORDS[k]}</p>
          <ul className="space-y-1">
            {els.map((e) => {
              const s = r?.byElement[e.code] ?? 'new'
              const n = byEl.get(e.code)?.length ?? 0
              const tol = e.kind === 'S' ? tolerances(e.text) : []
              const body = (
                <>
                  <Dot s={s} />
                  <span className="min-w-0 flex-1">
                    <span className="font-mono text-[11px] text-slate-400 mr-1.5">{e.kind}{e.n}{e.sub ?? ''}</span>
                    <span className="text-[13.5px] text-slate-200">{e.text}</span>
                    {tol.length > 0 && <span className="mt-1 flex flex-wrap gap-1">{tol.map((t, i) => <span key={i} className="rounded bg-emerald-950 border border-emerald-800 px-1.5 py-0.5 font-mono text-[11px] text-emerald-200">{t}</span>)}</span>}
                  </span>
                  {n > 0 && <span className="font-mono text-[11px] text-sky-300">{n}q ›</span>}
                </>
              )
              return (
                <li key={e.code}>
                  {n > 0 ? (
                    <button type="button" onClick={() => onQuiz(e.code, `${e.code.slice(3)} · ${task.title}`)} className="flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-slate-900 min-h-[44px]">{body}</button>
                  ) : <div className="flex items-start gap-2 px-2 py-2">{body}</div>}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {drill && (
        <Card className="border-emerald-900">
          <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-emerald-300 mb-2">Fly it to the top of the standard{drill.poh ? ' · numbers from your POH' : ''}</p>
          <ol className="space-y-1.5 text-[14px] leading-relaxed text-slate-100 list-decimal pl-5">{drill.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-rose-900/60 bg-rose-950/20 p-3">
              <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-rose-300 mb-1">Where applicants slip</p>
              <ul className="space-y-1 text-[13.5px] text-rose-100/90">{drill.traps.map((x, i) => <li key={i}>· {x}</li>)}</ul>
            </div>
            <div className="rounded-lg border border-fuchsia-900/60 bg-fuchsia-950/20 p-3">
              <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-fuchsia-300 mb-1">Top-1% polish</p>
              <ul className="space-y-1 text-[13.5px] text-fuchsia-100/90">{drill.polish.map((x, i) => <li key={i}>· {x}</li>)}</ul>
            </div>
          </div>
          <div className="mt-3"><Refs refs={drill.refs} /></div>
        </Card>
      )}

      {r?.flown && <FlightLog code={code} task={task} records={p.flights[code] ?? []} onLog={onLog} onDelete={onDeleteLog} />}

      <Card>
        <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1.5">The ACS lists these references</p>
        <div className="flex flex-wrap gap-1.5">
          {parseAcsReferences(task.references).map((x, i) => x.url
            ? <a key={i} href={x.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center rounded-full border border-sky-800 bg-sky-950/60 px-2.5 py-1 text-[11.5px] font-mono text-sky-300">{x.label} ↗</a>
            : <span key={i} className="inline-flex min-h-[36px] items-center rounded-full border border-slate-700 px-2.5 py-1 text-[11.5px] font-mono text-slate-300">{x.label}</span>)}
        </div>
        {task.notes.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-[13px] text-slate-300 min-h-[32px]">The ACS notes for this task</summary>
            <ul className="mt-1 space-y-1 text-[13px] text-slate-400">{task.notes.map((x, i) => <li key={i}>· {x}</li>)}</ul>
          </details>
        )}
      </Card>

      <div className="flex justify-between gap-2">
        {prev ? <button type="button" onClick={() => onOpen(prev)} className="rounded-xl border border-slate-800 px-3 py-2 text-[13px] text-slate-300 min-h-[44px]">‹ {taskOf(prev)?.title}</button> : <span />}
        {next ? <button type="button" onClick={() => onOpen(next)} className="rounded-xl border border-slate-800 px-3 py-2 text-[13px] text-slate-300 min-h-[44px] text-right">{taskOf(next)?.title} ›</button> : <span />}
      </div>
      <p className="sr-only">Task {idx + 1} of {ASEL_TASKS.length}</p>
    </div>
  )
}

type Mark = 'no' | 'yes' | 'tight'

function FlightLog({ code, task, records, onLog, onDelete }: { code: string; task: AcsTask; records: FlightRecord[]; onLog: (code: string, rec: FlightRecord) => void; onDelete: (code: string, index: number) => void }) {
  const [mark, setMark] = useState<Mark | null>(null)
  const [slipped, setSlipped] = useState<Set<string>>(new Set())
  const [note, setNote] = useState('')
  const today = new Date().toLocaleDateString('en-CA')
  const [day, setDay] = useState(today)
  const status = flightStatus(records, Date.now())
  const standards = standardsOf(task)
  const words = (c: string) => standards.find((e) => e.code === c)?.text ?? c.split('.').pop()
  function save() {
    if (mark === null) return
    const at = day === today ? Date.now() : new Date(`${day}T12:00:00`).getTime()
    onLog(code, { at, within: mark !== 'no', ...(mark === 'tight' ? { tight: true } : {}), ...(mark === 'no' && slipped.size ? { slipped: Array.from(slipped) } : {}), ...(note.trim() ? { note: note.trim().slice(0, 280) } : {}) })
    setMark(null); setSlipped(new Set()); setNote(''); setDay(today)
  }
  const opt = (k: Mark, label: string, on: string) => (
    <button type="button" role="radio" aria-checked={mark === k} onClick={() => setMark(k)} className={`rounded-xl border px-2 py-2.5 min-h-[44px] text-[13.5px] ${mark === k ? on : 'border-slate-700 text-slate-300'}`}>{label}</button>
  )
  return (
    <div id="log" className="scroll-mt-4">
      <Card>
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-300">Your flights on this task</p>
          <span className={`text-[12px] ${STATUS_STYLE[status].text}`}>{STATUS_STYLE[status].label}</span>
        </div>
        <p className="text-[12.5px] text-slate-300 mb-2">Ready means flown to the standard on two different days in the last 30, the newest flight included, and at least once inside half the tolerances. Let your instructor call it.</p>
        <div role="radiogroup" aria-label="How did it go?" className="grid grid-cols-3 gap-2">
          {opt('no', 'Not yet', 'border-rose-500 bg-rose-950/40 text-rose-100')}
          {opt('yes', 'Standard', 'border-emerald-500 bg-emerald-950/50 text-emerald-100')}
          {opt('tight', '½ tolerance', 'border-fuchsia-400 bg-fuchsia-950/50 text-fuchsia-100')}
        </div>
        {mark === 'no' && standards.length > 0 && (
          <div className="mt-2">
            <p className="text-[12px] text-slate-300 mb-1">What slipped?</p>
            <div className="flex flex-wrap gap-1.5">
              {standards.map((e) => {
                const on = slipped.has(e.code)
                return (
                  <button key={e.code} type="button" aria-pressed={on} onClick={() => setSlipped((s) => { const x = new Set(s); if (x.has(e.code)) x.delete(e.code); else x.add(e.code); return x })}
                    className={`rounded-lg border px-2 py-1.5 text-left text-[12.5px] max-w-full min-h-[40px] ${on ? 'border-rose-500 bg-rose-950/40 text-rose-100' : 'border-slate-700 text-slate-300'}`}>
                    <span className="font-mono text-slate-400 mr-1">S{e.n}{e.sub ?? ''}</span>{e.text.length > 70 ? e.text.slice(0, 68) + '…' : e.text}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        {mark !== null && (
          <>
            <label className="mt-2 flex flex-col gap-1 text-[12px] text-slate-300">
              Flown on
              <input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value || today)}
                className="w-fit rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-[16px] text-slate-100 [color-scheme:dark] min-h-[44px]" />
            </label>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2} placeholder="A note for next time (optional)" aria-label="Note"
              className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[16px] sm:text-[14px] text-slate-100 placeholder:text-slate-400" />
            <button type="button" onClick={save} className="mt-2 w-full rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Save this flight</button>
          </>
        )}
        {records.length > 0 && (
          <ul className="mt-3 space-y-1 text-[12.5px] text-slate-300">
            {records.slice(0, 8).map((x, i) => (
              <li key={`${x.at}-${i}`} className="flex items-start gap-2">
                <span className="min-w-0 flex-1">
                  <span className={x.tight ? 'text-fuchsia-300' : x.within ? 'text-emerald-300' : 'text-rose-300'}>{x.tight ? '½' : x.within ? '✓' : '✕'}</span>{' '}
                  {new Date(x.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  {x.slipped?.length ? ` · slipped: ${x.slipped.map(words).join('; ')}` : ''}
                  {x.note ? ` · ${x.note}` : ''}
                </span>
                <button type="button" onClick={() => onDelete(code, i)} aria-label={`Delete the ${new Date(x.at).toLocaleDateString()} entry`} className="-my-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:text-rose-300">✕</button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
