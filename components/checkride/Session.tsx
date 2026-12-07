'use client'

/**
 * A study session: one question at a time. Multiple choice grades itself;
 * an oral question is answered OUT LOUD first, then checked against the points
 * a top applicant hits — the checklist comes before the model answer, so the
 * learner grades what they said, not what they just read.
 *
 * Keys: 1–5 pick a choice, Space checks an oral answer, Enter goes on.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { taskOf } from '@/lib/checkride/acs'
import { oralScore, PASS } from '@/lib/checkride/engine'
import type { Question } from '@/lib/checkride/types'
import { Refs } from './ui'

const LEVEL_WORDS = ['', 'Recall', 'Understand', 'Correlate'] as const

function verdict(score: number): { word: string; tone: string } {
  if (score >= PASS) return { word: 'to the standard', tone: 'text-emerald-300' }
  if (score >= 0.5) return { word: 'partial · back tomorrow', tone: 'text-amber-300' }
  return { word: 'missed · back in 10 minutes', tone: 'text-rose-300' }
}

export function Session({ title, questions, onGrade, onDone, flagged, onFlag, note, onNote }: {
  title: string
  questions: Question[]
  onGrade: (id: string, score: number) => void
  /** completed = every question answered (not stopped early). */
  onDone: (completed: boolean) => void
  flagged: (id: string) => boolean
  onFlag: (id: string) => void
  note: (id: string) => string
  onNote: (id: string, text: string) => void
}) {
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [chosen, setChosen] = useState<number | null>(null)
  const [ticks, setTicks] = useState<Set<number>>(new Set())
  const [results, setResults] = useState<{ q: Question; s: number }[]>([])
  const [stopped, setStopped] = useState(false)
  const [showNote, setShowNote] = useState(false)
  const q = questions[i] as Question | undefined
  const done = stopped || i >= questions.length

  const summary = useMemo(() => {
    const right = results.filter((r) => r.s >= PASS).length
    return { right, total: results.length, weak: results.filter((r) => r.s < PASS) }
  }, [results])

  const finish = useCallback((score: number) => {
    if (!q) return
    onGrade(q.id, score)
    setResults((r) => [...r, { q, s: score }])
    setI((x) => x + 1)
    setRevealed(false); setChosen(null); setTicks(new Set()); setShowNote(false)
    window.scrollTo({ top: 0 })
  }, [q, onGrade])

  const score = q?.kind === 'mc' ? (chosen === q.answer ? 1 : 0) : q ? oralScore(q.keyPoints.length, ticks.size) : 0

  useEffect(() => {
    if (done || !q) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const el = e.target as HTMLElement | null
      // A focused control keeps its own keys (Enter on a link, Space on the star); only the page and Next take the shortcuts.
      if (el?.closest('input, textarea, select, a, summary, button, [role="button"]') && !el.closest('[data-next]')) return
      if (q.kind === 'mc' && !revealed && /^[1-5]$/.test(e.key)) {
        const k = Number(e.key) - 1
        if (k < q.choices.length) { setChosen(k); setRevealed(true) }
      } else if (q.kind === 'oral' && !revealed && e.key === ' ') {
        e.preventDefault(); setRevealed(true)
      } else if (revealed && e.key === 'Enter') {
        e.preventDefault(); finish(score)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, q, revealed, score, finish])

  if (questions.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-slate-300">Nothing to study here right now — you’re caught up on this set.</p>
        <button type="button" onClick={() => onDone(false)} className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Back</button>
      </div>
    )
  }

  if (done) {
    const completed = !stopped
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-fuchsia-300">{title} · {completed ? 'done' : 'stopped'}</p>
          <p className="mt-2 text-4xl font-bold text-slate-50 font-mono">{summary.right}/{summary.total}</p>
          <p className="text-slate-400 text-sm">to the standard. Misses come back in ten minutes; partial answers tomorrow. Every answer is saved.</p>
        </div>
        {summary.weak.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-sm font-semibold text-slate-100 mb-2">Go back over these</p>
            <ul className="space-y-1.5 text-[13.5px] text-slate-300">
              {summary.weak.map(({ q }) => <li key={q.id}>· {q.q}</li>)}
            </ul>
          </div>
        )}
        <button type="button" onClick={() => onDone(completed)} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">Done</button>
      </div>
    )
  }

  if (!q) return null
  const task = taskOf(q.codes.find((c) => c.startsWith('PA.')) ?? '')
  const oral = q.kind === 'oral'
  const v = verdict(score)
  const isFlagged = flagged(q.id)
  const myNote = note(q.id)
  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => (results.length ? setStopped(true) : onDone(false))} className="text-slate-300 hover:text-slate-100 text-sm min-h-[44px] px-1">✕ Stop</button>
        <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-label={`${title}: question ${i + 1} of ${questions.length}`} aria-valuenow={i} aria-valuemin={0} aria-valuemax={questions.length}>
          <div className="h-full bg-sky-400" style={{ width: `${(i / questions.length) * 100}%` }} />
        </div>
        <span className="font-mono text-[12px] text-slate-400">{i + 1}/{questions.length}</span>
      </div>
      <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-400">{title}</p>

      <div key={q.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-mono uppercase tracking-[0.12em]">
            <span className="text-fuchsia-300">{task ? `${task.code} · ${task.title}` : q.codes[0].replace('RM.', 'Roadmap · ')}</span>
            <span className={q.level === 3 ? 'text-amber-300' : 'text-slate-400'}>· {LEVEL_WORDS[q.level]}</span>
            {q.poh && <span className="text-sky-300">· your POH</span>}
          </div>
          <button type="button" onClick={() => onFlag(q.id)} aria-pressed={isFlagged} aria-label={isFlagged ? 'Remove from flagged' : 'Flag this question'}
            className={`-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-[20px] ${isFlagged ? 'text-amber-300' : 'text-slate-500 hover:text-slate-300'}`}>{isFlagged ? '★' : '☆'}</button>
        </div>
        {oral && q.setup && <p className="rounded-lg bg-slate-950/70 border-l-2 border-fuchsia-400 px-3 py-2 text-[14px] text-slate-300">{q.setup}</p>}
        <p className="text-[17px] font-semibold leading-snug text-slate-50">{q.q}</p>

        {q.kind === 'mc' && (
          <div className="grid gap-2">
            {q.choices.map((c, k) => {
              const picked = chosen === k
              const right = revealed && k === q.answer
              const wrong = revealed && picked && k !== q.answer
              return (
                <button key={k} type="button" disabled={revealed}
                  onClick={() => { setChosen(k); setRevealed(true) }}
                  className={`text-left rounded-xl border px-3 py-3 text-[14.5px] min-h-[48px] transition-colors ${right ? 'border-emerald-500 bg-emerald-950/50 text-emerald-100' : wrong ? 'border-rose-500 bg-rose-950/40 text-rose-100' : 'border-slate-700 bg-slate-950/40 text-slate-200 hover:border-sky-600'}`}>
                  <span className="font-mono text-slate-400 mr-2">{String.fromCharCode(65 + k)}</span>{c}
                </button>
              )
            })}
          </div>
        )}

        {oral && !revealed && <p className="text-[13px] text-slate-400">Answer out loud, the way you would to the examiner. Then check yourself.</p>}

        {revealed && q.kind === 'mc' && (
          <div className="space-y-2">
            <p className={`text-sm font-semibold ${chosen === q.answer ? 'text-emerald-300' : 'text-rose-300'}`}>{chosen === q.answer ? 'Right.' : `Not quite — it’s ${String.fromCharCode(65 + q.answer)}.`}</p>
            <p className="text-[14px] leading-relaxed text-slate-300">{q.why}</p>
            <Refs refs={q.refs} />
          </div>
        )}

        {revealed && q.kind === 'oral' && (
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-300">Did you say…</p>
                <button type="button" onClick={() => setTicks(new Set(q.keyPoints.map((_, n) => n)))} className="rounded-lg border border-emerald-700 px-3 py-1.5 text-[12.5px] text-emerald-200 min-h-[40px]">Said all of them</button>
              </div>
              <div className="grid gap-1.5">
                {q.keyPoints.map((k, n) => {
                  const on = ticks.has(n)
                  return (
                    <button key={n} type="button" aria-pressed={on}
                      onClick={() => setTicks((t) => { const x = new Set(t); if (x.has(n)) x.delete(n); else x.add(n); return x })}
                      className={`flex items-start gap-2 text-left rounded-lg border px-3 py-2 text-[14px] min-h-[44px] ${on ? 'border-emerald-600 bg-emerald-950/40 text-emerald-100' : 'border-slate-700 text-slate-300'}`}>
                      <span aria-hidden className={`mt-0.5 inline-block h-4 w-4 shrink-0 rounded border ${on ? 'bg-emerald-400 border-emerald-400' : 'border-slate-500'}`} />
                      {k}
                    </button>
                  )
                })}
              </div>
            </div>
            <details className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <summary className="cursor-pointer text-[13px] font-semibold text-slate-200 min-h-[28px]">The model answer</summary>
              <p className="mt-2 text-[14.5px] leading-relaxed text-slate-200">{q.answer}</p>
            </details>
            {q.followUps && q.followUps.length > 0 && (
              <div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-3">
                <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-amber-300 mb-1">The examiner asks next</p>
                <ul className="space-y-1 text-[13.5px] text-amber-100/90">{q.followUps.map((f, n) => <li key={n}>→ {f}</li>)}</ul>
              </div>
            )}
            <Refs refs={q.refs} />
          </div>
        )}

        {revealed && (
          <div>
            {!showNote && !myNote ? (
              <button type="button" onClick={() => setShowNote(true)} className="text-[12.5px] text-slate-400 underline min-h-[36px]">Add a note</button>
            ) : (
              <label className="block text-[12px] text-slate-400">
                Your note
                <textarea defaultValue={myNote} maxLength={500} rows={2} onBlur={(e) => onNote(q.id, e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[16px] sm:text-[14px] text-slate-100" />
              </label>
            )}
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="mx-auto max-w-3xl py-2.5" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
          {!revealed ? (
            oral ? <button type="button" onClick={() => setRevealed(true)} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">Check my answer</button>
              : <p className="py-3 text-center text-[13px] text-slate-400">Pick an answer</p>
          ) : (
            <button type="button" data-next onClick={(e) => { e.preventDefault(); finish(score) }} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">
              Next{oral ? ` · ${ticks.size}/${q.keyPoints.length} — ` : ' · '}<span className="font-normal">{v.word}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
