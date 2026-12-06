'use client'

/**
 * A study session: one question at a time. Multiple choice grades itself;
 * an oral question is answered OUT LOUD first, then checked against the
 * points a top applicant hits — the learner ticks what they actually said.
 */
import { useMemo, useState } from 'react'
import { taskOf } from '@/lib/checkride/acs'
import { oralScore, PASS } from '@/lib/checkride/engine'
import type { Question } from '@/lib/checkride/types'
import { Refs } from './ui'

const LEVEL_WORDS = ['', 'Recall', 'Understand', 'Correlate'] as const

export function Session({ title, questions, onGrade, onDone }: {
  title: string
  questions: Question[]
  onGrade: (id: string, score: number) => void
  onDone: () => void
}) {
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [chosen, setChosen] = useState<number | null>(null)
  const [ticks, setTicks] = useState<Set<number>>(new Set())
  const [results, setResults] = useState<{ q: Question; s: number }[]>([])
  const q = questions[i]
  const done = i >= questions.length

  const summary = useMemo(() => {
    const right = results.filter((r) => r.s >= PASS).length
    return { right, total: results.length, weak: results.filter((r) => r.s < PASS) }
  }, [results])

  function finish(score: number) {
    onGrade(q.id, score)
    setResults((r) => [...r, { q, s: score }])
    setI((x) => x + 1)
    setRevealed(false); setChosen(null); setTicks(new Set())
    window.scrollTo({ top: 0 })
  }

  if (questions.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-slate-300">Nothing to study here yet — you’re caught up, or this part of the bank is still being written.</p>
        <button type="button" onClick={onDone} className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Back</button>
      </div>
    )
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-fuchsia-300">{title} · done</p>
          <p className="mt-2 text-4xl font-bold text-slate-50 font-mono">{summary.right}/{summary.total}</p>
          <p className="text-slate-400 text-sm">to the standard. Misses come back in ten minutes; partial answers tomorrow.</p>
        </div>
        {summary.weak.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <p className="text-sm font-semibold text-slate-100 mb-2">Go back over these</p>
            <ul className="space-y-1.5 text-[13.5px] text-slate-300">
              {summary.weak.map(({ q }) => <li key={q.id}>· {q.kind === 'oral' ? q.q : q.q}</li>)}
            </ul>
          </div>
        )}
        <button type="button" onClick={onDone} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">Done</button>
      </div>
    )
  }

  const task = taskOf(q.codes.find((c) => c.startsWith('PA.')) ?? '')
  const oral = q.kind === 'oral'
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onDone} className="text-slate-400 hover:text-slate-200 text-sm min-h-[40px]">✕ Stop</button>
        <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-sky-400" style={{ width: `${(i / questions.length) * 100}%` }} /></div>
        <span className="font-mono text-[12px] text-slate-400">{i + 1}/{questions.length}</span>
      </div>

      <div key={q.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em]">
          <span className="text-fuchsia-300">{task ? `${task.code} · ${task.title}` : q.codes[0].replace('RM.', 'Roadmap · ')}</span>
          <span className={q.level === 3 ? 'text-amber-300' : 'text-slate-500'}>· {LEVEL_WORDS[q.level]}</span>
          {q.poh && <span className="text-sky-300">· POH</span>}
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
                  <span className="font-mono text-slate-500 mr-2">{String.fromCharCode(65 + k)}</span>{c}
                </button>
              )
            })}
          </div>
        )}

        {oral && !revealed && (
          <div className="space-y-2">
            <p className="text-[13px] text-slate-400">Answer out loud, the way you would to the examiner. Then check yourself.</p>
            <button type="button" onClick={() => setRevealed(true)} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">Show the model answer</button>
          </div>
        )}

        {revealed && q.kind === 'mc' && (
          <div className="space-y-2">
            <p className={`text-sm font-semibold ${chosen === q.answer ? 'text-emerald-300' : 'text-rose-300'}`}>{chosen === q.answer ? 'Right.' : `Not quite — it’s ${String.fromCharCode(65 + q.answer)}.`}</p>
            <p className="text-[14px] leading-relaxed text-slate-300">{q.why}</p>
            <Refs refs={q.refs} />
            <button type="button" onClick={() => finish(chosen === q.answer ? 1 : 0)} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">Next</button>
          </div>
        )}

        {revealed && oral && q.kind === 'oral' && (
          <div className="space-y-3">
            <p className="text-[14.5px] leading-relaxed text-slate-200">{q.answer}</p>
            <div>
              <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1.5">Tick what you actually said</p>
              <div className="grid gap-1.5">
                {q.keyPoints.map((k, n) => {
                  const on = ticks.has(n)
                  return (
                    <button key={n} type="button" aria-pressed={on}
                      onClick={() => setTicks((t) => { const x = new Set(t); if (x.has(n)) x.delete(n); else x.add(n); return x })}
                      className={`flex items-start gap-2 text-left rounded-lg border px-3 py-2 text-[14px] min-h-[44px] ${on ? 'border-emerald-600 bg-emerald-950/40 text-emerald-100' : 'border-slate-700 text-slate-300'}`}>
                      <span className={`mt-0.5 inline-block h-4 w-4 shrink-0 rounded border ${on ? 'bg-emerald-400 border-emerald-400' : 'border-slate-500'}`} />
                      {k}
                    </button>
                  )
                })}
              </div>
            </div>
            {q.followUps && q.followUps.length > 0 && (
              <div className="rounded-lg border border-amber-900/60 bg-amber-950/20 p-3">
                <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-amber-300 mb-1">The examiner asks next</p>
                <ul className="space-y-1 text-[13.5px] text-amber-100/90">{q.followUps.map((f, n) => <li key={n}>→ {f}</li>)}</ul>
              </div>
            )}
            <Refs refs={q.refs} />
            <button type="button" onClick={() => finish(oralScore(q.keyPoints.length, ticks.size))} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px]">
              Next · {ticks.size}/{q.keyPoints.length} points
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
