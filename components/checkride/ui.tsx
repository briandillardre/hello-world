'use client'

/**
 * Small shared pieces for the checkride module: the readiness ring, status
 * dots, and citation chips that open the live regulation text. Plain Tailwind
 * palette only (no HammerTrack theme tokens) so the module lifts into its own app.
 */
import { useEffect, useRef, useState } from 'react'
import { hasLiveText, refLabel, refUrl } from '@/lib/checkride/refs'
import { liveSection, type LiveText } from '@/lib/checkride/live'
import type { Ref } from '@/lib/checkride/types'
import type { Status } from '@/lib/checkride/engine'

export const STATUS_STYLE: Record<Status, { dot: string; label: string; text: string }> = {
  new: { dot: 'bg-slate-600', label: 'Not started', text: 'text-slate-400' },
  learning: { dot: 'bg-rose-400', label: 'Learning', text: 'text-rose-300' },
  solid: { dot: 'bg-amber-400', label: 'Solid', text: 'text-amber-300' },
  mastered: { dot: 'bg-emerald-400', label: 'Mastered', text: 'text-emerald-300' },
}

export function Ring({ value, size = 56, stroke = 6, label, tone }: { value: number; size?: number; stroke?: number; label?: string; tone?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value || 0))
  const color = tone ?? (v >= 0.9 ? '#34d399' : v >= 0.6 ? '#fbbf24' : v > 0 ? '#38bdf8' : '#475569')
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${Math.round(v * 100)}%${label ? ' ' + label : ''}`} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#1e293b" strokeWidth={stroke} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
        strokeDasharray={`${c * v} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="#e2e8f0" fontSize={size * 0.26} fontWeight={700} fontFamily="ui-monospace, monospace">
        {Math.round(v * 100)}
      </text>
    </svg>
  )
}

export function Bar({ done, total, tone = 'bg-sky-400' }: { done: number; total: number; tone?: string }) {
  const v = total > 0 ? done / total : 0
  return (
    <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden" role="progressbar" aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${v * 100}%` }} />
    </div>
  )
}

/** One citation. Regulations get a "Read" toggle that pulls today's text from eCFR. */
export function RefChip({ r }: { r: Ref }) {
  const url = refUrl(r)
  const live = hasLiveText(r)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState<LiveText | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const box = useRef<HTMLSpanElement>(null)
  // The paragraph the citation points at, e.g. '(c)' of 61.56(c): the box opens scrolled to it.
  const para = (r.k === 'cfr' || r.k === 'ntsb') ? /^\d+\.\d+(\([a-z0-9]+\))/i.exec(r.s)?.[1] ?? null : null
  const target = text && para ? text.paragraphs.findIndex((x) => x.startsWith(para)) : -1
  useEffect(() => {
    if (!open || target < 0 || !box.current) return
    const el = box.current.querySelector<HTMLElement>(`[data-i="${target}"]`)
    if (el) box.current.scrollTop = el.offsetTop - box.current.offsetTop - 8
  }, [open, target])
  function toggle() {
    const next = !open
    setOpen(next)
    if (!next || text) return
    setErr(null)
    if (r.k === 'cfr') liveSection(r.s, 14).then(setText, () => setErr('eCFR didn’t answer — open the link instead.'))
    if (r.k === 'ntsb') liveSection(r.s, 49).then(setText, () => setErr('eCFR didn’t answer — open the link instead.'))
  }
  return (
    <span className="inline-flex flex-col max-w-full">
      <span className="inline-flex items-center gap-2">
        {r.k === 'acs' && /^PA\.[IVX]+\.[A-Z]/.test(r.code) ? (
          <a href={`#task-${r.code.split('.').slice(0, 3).join('-')}`} className="inline-flex min-h-[36px] items-center rounded-full border border-fuchsia-800 bg-fuchsia-950/50 px-2.5 py-1 text-[11.5px] font-mono text-fuchsia-300 hover:bg-fuchsia-900/50">{refLabel(r)} ›</a>
        ) : url ? (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-h-[36px] items-center rounded-full border border-sky-800 bg-sky-950/60 px-2.5 py-1 text-[11.5px] font-mono text-sky-300 hover:bg-sky-900/60">{refLabel(r)} ↗</a>
        ) : (
          <span className="inline-flex min-h-[36px] items-center rounded-full border border-fuchsia-800 bg-fuchsia-950/50 px-2.5 py-1 text-[11.5px] font-mono text-fuchsia-300">{refLabel(r)}</span>
        )}
        {(live || open) && (
          <button type="button" onClick={toggle} aria-expanded={open} aria-label={`${open ? 'Hide' : 'Read'} ${refLabel(r)}`} className="rounded-full px-2.5 py-1 text-[11.5px] text-slate-300 hover:text-slate-100 min-h-[36px]">
            {open ? 'Hide' : 'Read'}
          </button>
        )}
      </span>
      {open && (
        <span ref={box} className="relative mt-1 block rounded-lg border border-slate-800 bg-slate-900 p-2 text-[12.5px] leading-relaxed text-slate-300 max-h-72 overflow-auto">
          {err ? <span className="text-rose-300">{err}</span> : !text ? <span className="text-slate-400">Loading today’s text from eCFR…</span> : (
            <>
              <span className="block font-semibold text-slate-100">{text.title}</span>
              {text.paragraphs.map((p, i) => <span key={i} data-i={i} className={`mt-1 block ${i === target ? 'rounded bg-sky-950/70 px-1 text-slate-100' : ''}`}>{p}</span>)}
              {text.more && <a href={text.url} target="_blank" rel="noreferrer" className="mt-1 block text-sky-300 underline">The section continues on eCFR ↗</a>}
              <span className="mt-2 block text-[11px] text-slate-400">eCFR, current as of {text.asOf}</span>
            </>
          )}
        </span>
      )}
    </span>
  )
}

export function Refs({ refs }: { refs: Ref[] }) {
  return <div className="flex flex-wrap gap-1.5">{refs.map((r, i) => <RefChip key={`${i}:${JSON.stringify(r)}`} r={r} />)}</div>
}

/** A done-checkbox with a 44 px hit area and a name that says what it ticks. */
export function Tick({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`${on ? 'Done' : 'Not done'}: ${label}`} onClick={onToggle}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-xl">
      <span aria-hidden className={`grid h-7 w-7 place-items-center rounded-lg border ${on ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-500'}`}>{on ? '✓' : ''}</span>
    </button>
  )
}

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-4 ${className}`}>{children}</div>
}

export function SectionTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div className="mb-3">
      {eyebrow && <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-fuchsia-300">{eyebrow}</p>}
      <h2 className="text-xl font-bold text-slate-50 [text-wrap:balance]">{title}</h2>
      {sub && <p className="mt-1 text-[13px] text-slate-400">{sub}</p>}
    </div>
  )
}
