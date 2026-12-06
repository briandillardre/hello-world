'use client'

/**
 * Log a whole flight lesson at once: every maneuver flown, one tap each —
 * not flown · not yet · to the standard · within half the tolerances — on the
 * day it was flown. One save writes a record per maneuver (the DPE review:
 * logging task by task took 7–11 separate trips into the ACS pages).
 */
import { useState } from 'react'
import { taskOf } from '@/lib/checkride/acs'
import type { FlightRecord } from '@/lib/checkride/types'

type Mark = 'skip' | 'no' | 'yes' | 'tight'
const MARKS: { k: Mark; label: string; on: string }[] = [
  { k: 'skip', label: 'Not flown', on: 'border-slate-500 bg-slate-800 text-slate-100' },
  { k: 'no', label: 'Not yet', on: 'border-rose-500 bg-rose-950/50 text-rose-100' },
  { k: 'yes', label: 'Standard', on: 'border-emerald-500 bg-emerald-950/50 text-emerald-100' },
  { k: 'tight', label: '½ tolerance', on: 'border-fuchsia-400 bg-fuchsia-950/50 text-fuchsia-100' },
]

const pad = (n: number) => String(n).padStart(2, '0')
const ymdLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function LessonLog({ title, tasks, onSave, onClose }: {
  title: string
  tasks: string[]
  onSave: (records: { code: string; rec: FlightRecord }[]) => void
  onClose: () => void
}) {
  const today = ymdLocal(new Date())
  const [day, setDay] = useState(today)
  const [marks, setMarks] = useState<Record<string, Mark>>({})
  const [note, setNote] = useState('')
  const logged = Object.values(marks).filter((m) => m !== 'skip').length

  function save() {
    // Today's lesson is stamped now; an earlier day at local noon (dates only ever go back).
    const at = day === today ? Date.now() : new Date(`${day}T12:00:00`).getTime()
    const records = tasks.flatMap((code) => {
      const m = marks[code] ?? 'skip'
      if (m === 'skip') return []
      const rec: FlightRecord = { at, within: m !== 'no', ...(m === 'tight' ? { tight: true } : {}), ...(note.trim() ? { note: note.trim().slice(0, 280) } : {}) }
      return [{ code, rec }]
    })
    onSave(records)
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={`Log the lesson: ${title}`} className="fixed inset-0 z-40 overflow-y-auto bg-slate-950" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div className="mx-auto max-w-3xl space-y-4 py-4 pb-32" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-fuchsia-300">Log the lesson</p>
            <h2 className="text-xl font-bold text-slate-50">{title}</h2>
            <p className="text-[13px] text-slate-400">Mark what you flew. Half the tolerance (±50 ft on a steep turn, say) is the top-1% margin. Let your instructor call it.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close without saving" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-300 hover:text-slate-100">✕</button>
        </div>
        <label className="flex flex-col gap-1 text-[12px] text-slate-400">
          Flown on
          <input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value || today)}
            className="w-fit rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-[16px] text-slate-100 [color-scheme:dark] min-h-[44px]" />
        </label>
        <ul className="space-y-2">
          {tasks.map((code) => {
            const t = taskOf(code)
            const m = marks[code] ?? 'skip'
            return (
              <li key={code} className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
                <p className="text-[14px] font-semibold text-slate-100"><span className="font-mono text-[11px] text-slate-400 mr-1.5">{code.slice(3)}</span>{t?.title ?? code}</p>
                <div role="radiogroup" aria-label={t?.title ?? code} className="mt-2 grid grid-cols-4 gap-1">
                  {MARKS.map((x) => (
                    <button key={x.k} type="button" role="radio" aria-checked={m === x.k} onClick={() => setMarks((s) => ({ ...s, [code]: x.k }))}
                      className={`rounded-lg border px-1 py-2 text-[12px] min-h-[44px] ${m === x.k ? x.on : 'border-slate-700 text-slate-300'}`}>{x.label}</button>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
        <label className="block text-[12px] text-slate-400">
          A note for next time (optional)
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-[16px] sm:text-[14px] text-slate-100" />
        </label>
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t border-slate-800 bg-slate-950/95" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="mx-auto max-w-3xl py-2.5" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
          <button type="button" onClick={save} disabled={logged === 0} className="w-full rounded-xl bg-sky-500 px-4 py-3 font-semibold text-slate-950 min-h-[48px] disabled:opacity-40">
            {logged ? `Save ${logged} maneuver${logged === 1 ? '' : 's'}` : 'Mark at least one maneuver'}
          </button>
        </div>
      </div>
    </div>
  )
}
