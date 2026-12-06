'use client'

/**
 * Checkride prep — the whole app on one page (Dec 6 2026, Brian: "a quiz
 * checker … for getting someone to the top 1% on checkride oral and practical
 * based on ACS … visual and sequential … up to date with links to FAR AIM",
 * then "a breakdown of the entire scope of potential ratings and endorsements
 * that is clickable … Gates", then "I have 1 month. Need plan to get to top 1%").
 *
 * Five tabs: Today (the day's plan and the top-1% bars), Roadmap (every
 * certificate and endorsement with its gates), ACS (the checkride in order),
 * Plan (the month, day by day) and Papers (the day-of checklist and the
 * progress backup). Progress lives on the device; nothing here talks to the
 * HammerTrack database, so the module lifts out into its own app as-is.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ACS_EDITION, ACS_SOURCE, SEQUENCE, taskOf } from '@/lib/checkride/acs'
import { BANKS } from '@/lib/checkride/bank'
import { counts, emptyProgress, grade, nextSession, questionsByElement, readiness } from '@/lib/checkride/engine'
import { PAPERWORK } from '@/lib/checkride/paperwork'
import { buildPlan, FLIGHTS, PHASES, planStatus, type PlanDay, type PlanItem } from '@/lib/checkride/plan'
import { ROADMAP } from '@/lib/checkride/roadmap'
import { exportProgress, importProgress, loadProgress, saveProgress, STORE_KEY } from '@/lib/checkride/store'
import type { FlightRecord, Progress, Question } from '@/lib/checkride/types'
import { AcsMap, codeFromHash, taskHash, TaskView } from './AcsViews'
import { NodeDetail, RoadmapView } from './RoadmapView'
import { Session } from './Session'
import { Bar, Card, Refs, Ring, SectionTitle } from './ui'

type Tab = 'today' | 'roadmap' | 'acs' | 'plan' | 'papers'
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '◉' },
  { key: 'roadmap', label: 'Roadmap', icon: '⟟' },
  { key: 'acs', label: 'ACS', icon: '☰' },
  { key: 'plan', label: 'Plan', icon: '▦' },
  { key: 'papers', label: 'Papers', icon: '✓' },
]
const PAPER_KEYS = PAPERWORK.map((x) => x.key)

const pad = (n: number) => String(n).padStart(2, '0')
function localYmd(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
function addDays(ymd: string, n: number) { const d = new Date(`${ymd}T12:00:00`); d.setDate(d.getDate() + n); return localYmd(d) }
function niceDate(ymd: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, opts)
}

function readHash(): string {
  if (typeof window === 'undefined') return ''
  try { return decodeURIComponent(window.location.hash.slice(1)) } catch { return '' }
}
const dayNum = (ymd: string) => Date.parse(`${ymd}T12:00:00Z`) / 86_400_000

export function CheckrideApp() {
  const [p, setP] = useState<Progress>(emptyProgress)
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState('today')
  const [session, setSession] = useState<{ title: string; questions: Question[] } | null>(null)
  const [today, setToday] = useState(() => localYmd())
  // Ticks once a minute and when the phone comes back to the page: due counts and "today" stay true overnight.
  const [clock, setClock] = useState(() => Date.now())
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    const loaded = loadProgress()
    // A date set before plans remembered their first day starts its plan today.
    if (loaded.checkrideOn && !loaded.planFrom) { loaded.planFrom = localYmd(); saveProgress(loaded) }
    setP(loaded)
    setReady(true)
    const sync = () => { setRoute(readHash() || 'today'); setToday(localYmd()) }
    sync()
    // A link followed mid-session (an ACS chip on a question) ends the session — every answer is already saved.
    const onHash = () => { setSession(null); sync(); window.scrollTo({ top: 0 }) }
    const tick = () => { setClock(Date.now()); setToday(localYmd()) }
    const onVis = () => { if (document.visibilityState === 'visible') tick() }
    // Another tab saved: take its copy rather than overwrite it with ours on the next answer.
    const onStorage = (e: StorageEvent) => { if (e.key === STORE_KEY) setP(loadProgress()) }
    const iv = window.setInterval(tick, 60_000)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(iv)
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setP((prev) => {
      const next = fn(prev)
      if (!saveProgress(next)) queueMicrotask(() => setSaveFailed(true))
      return next
    })
  }, [])

  const go = useCallback((r: string) => {
    if (typeof window !== 'undefined') window.location.hash = r
    setRoute(r)
    window.scrollTo({ top: 0 })
  }, [])

  const now = Date.now()
  const questions = useMemo(() => BANKS.flatMap((b) => b.questions), [])
  const byEl = useMemo(() => questionsByElement(questions), [questions])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const rd = useMemo(() => readiness(BANKS, p, Date.now(), PAPER_KEYS), [p, clock])
  // Laid out from the day the date was set, in a fixed order: a tick stays on the item it was ticked on.
  const plan = useMemo(() => buildPlan(p.planFrom ?? today, p.checkrideOn, null), [p.planFrom, today, p.checkrideOn])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const c = useMemo(() => counts(BANKS, p, Date.now()), [p, clock])
  const daysToRide = p.checkrideOn ? Math.round(dayNum(p.checkrideOn) - dayNum(today)) : null

  function start(title: string, qs: Question[]) { setSession({ title, questions: qs }); window.scrollTo({ top: 0 }) }
  function quizScope(scope: string, title: string) { start(title, nextSession(BANKS, p, now, { scope, size: 15 })) }
  function quizTasks(tasks: string[], title: string) {
    const per = Math.max(3, Math.ceil(14 / Math.max(1, tasks.length)))
    const seen = new Set<string>()
    const out: Question[] = []
    for (const t of tasks) for (const q of nextSession(BANKS, p, now, { scope: t, size: per })) if (!seen.has(q.id)) { seen.add(q.id); out.push(q) }
    start(title, out.slice(0, 18))
  }
  const onGrade = (id: string, score: number) => update((x) => ({ ...x, q: { ...x.q, [id]: grade(x.q[id], score, Date.now()) } }))
  const toggle = (key: string) => update((x) => {
    const checks = { ...x.checks }
    if (checks[key]) delete checks[key]
    else checks[key] = true
    return { ...x, checks }
  })
  const onLog = (code: string, rec: FlightRecord) => update((x) => ({ ...x, flights: { ...x.flights, [code]: [rec, ...(x.flights[code] ?? [])].slice(0, 50) } }))
  /** Set (or clear) the checkride date; returns why it was refused. A new date lays the plan out from today. */
  const setDate = (d: string | null): string | null => {
    if (d === null) { update((x) => ({ ...x, checkrideOn: null, planFrom: null })); return null }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return 'Pick a date.'
    const n = Math.round(dayNum(d) - dayNum(today))
    if (n < 1) return 'Pick a day after today.'
    if (n > 120) return 'Pick a date within 120 days — the plan is built for the final stretch.'
    update((x) => ({ ...x, checkrideOn: d, planFrom: x.checkrideOn === d && x.planFrom ? x.planFrom : today }))
    return null
  }
  const setHere = (id: string) => update((x) => {
    const checks = Object.fromEntries(Object.entries(x.checks).filter(([k]) => !k.startsWith('here-')))
    return { ...x, checks: { ...checks, [`here-${id}`]: true } }
  })

  const tab: Tab = route.startsWith('task-') ? 'acs' : route.startsWith('node-') ? 'roadmap' : (TABS.find((t) => t.key === route)?.key ?? 'today')
  const taskCode = codeFromHash(route)
  const nodeId = route.startsWith('node-') ? route.slice(5) : null
  const node = nodeId ? ROADMAP.find((n) => n.id === nodeId) ?? null : null

  let body: React.ReactNode
  if (session) {
    body = <Session title={session.title} questions={session.questions} onGrade={onGrade} onDone={() => setSession(null)} />
  } else if (taskCode && taskOf(taskCode)) {
    body = <TaskView key={taskCode} code={taskCode} banks={BANKS} p={p} rd={rd} byEl={byEl} onBack={() => go('acs')} onQuiz={quizScope} onLog={onLog} onOpen={(cd) => go(taskHash(cd))} />
  } else if (node) {
    const rq = questions.filter((q) => q.codes.includes(`RM.${node.id}`))
    body = <NodeDetail n={node} p={p} qCount={rq.length} onToggle={toggle} onHere={setHere} onBack={() => go('roadmap')}
      onQuiz={() => start(node.title, nextSession(BANKS, p, now, { scope: `RM.${node.id}`, size: 15 }))} onStudyPrivate={() => go('today')} />
  } else if (tab === 'roadmap') {
    body = (
      <>
        <SectionTitle eyebrow="The whole path" title="Every airplane certificate, rating and endorsement" sub="Tap any step for its gates: age, medical, hours, training, endorsements, the knowledge test and the checkride, each with the rule that sets it. Tick what you’ve cleared." />
        <RoadmapView p={p} onOpen={(id) => go(`node-${id}`)} />
      </>
    )
  } else if (tab === 'acs') {
    body = (
      <>
        <SectionTitle eyebrow={`Private Pilot ACS · ${ACS_EDITION}`} title="The checkride, in order" sub="The day the way most examiners run it. Each tile fills as you master its knowledge and fly it to standard." />
        <AcsMap rd={rd} onOpen={(cd) => go(taskHash(cd))} onPapers={() => go('papers')} />
      </>
    )
  } else if (tab === 'plan') {
    body = <PlanView plan={plan} today={today} p={p} onDate={setDate} onToggle={toggle} onTask={(cd) => go(taskHash(cd))} />
  } else if (tab === 'papers') {
    body = <PapersView p={p} onToggle={toggle} onRestore={(x) => update(() => x)} />
  } else {
    body = <TodayView p={p} rd={rd} plan={plan} today={today} daysToRide={daysToRide} c={c} onDate={setDate} onToggle={toggle}
      onStudy={quizTasks} onReview={() => start('Reviews due', nextSession(BANKS, p, now, { size: 20 }))}
      onMock={() => start('Mock oral', nextSession(BANKS, p, now, { mode: 'mock', size: 15 }))}
      onWeak={() => start('Weak spots', nextSession(BANKS, p, now, { mode: 'weak', size: 15 }))}
      go={go} />
  }

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 antialiased" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <header className="sticky top-0 z-20 border-b border-slate-900 bg-slate-950/95 backdrop-blur" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex max-w-3xl items-center gap-3 py-2.5" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-fuchsia-500 font-black text-slate-950">✈</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-bold text-slate-50">Checkride Ready</p>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-500">Private Pilot · ASEL · {ACS_EDITION}</p>
          </div>
          {ready && <span className="font-mono text-[12px] text-slate-400" title="Overall readiness">{Math.round(rd.overall * 100)}%</span>}
        </div>
      </header>
      <main className="mx-auto max-w-3xl pb-28 pt-4" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
        {saveFailed && <p role="alert" className="mb-3 rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-[13.5px] text-rose-100">This browser isn’t saving your progress (private mode or storage full). Copy a backup from Papers before you close it.</p>}
        {ready ? body : <p className="text-slate-500">Loading…</p>}
        <p className="mt-10 text-[11.5px] leading-relaxed text-slate-600">
          Study aid, not instruction. Your instructor signs you off and your examiner decides; airplane numbers come from your POH.
          Built on the <a className="underline" href={ACS_SOURCE} target="_blank" rel="noreferrer">{ACS_EDITION} ACS</a>; regulation links open today’s eCFR text. Progress stays on this device.
        </p>
      </main>
      {!session && (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="mx-auto grid max-w-3xl grid-cols-5" style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}>
            {TABS.map((t) => (
              <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={tab === t.key ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 min-h-[54px] text-[11px] ${tab === t.key ? 'text-sky-300' : 'text-slate-500 hover:text-slate-300'}`}>
                <span className="text-[17px] leading-none">{t.icon}</span>{t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </div>
  )
}

// ── Today ──────────────────────────────────────────────────────────────────

const KIND_TAG: Record<PlanItem['kind'], string> = {
  study: 'bg-sky-500 text-slate-950', review: 'bg-slate-700 text-slate-100', mock: 'bg-fuchsia-500 text-slate-950',
  flight: 'bg-emerald-500 text-slate-950', gate: 'bg-amber-400 text-slate-950', rest: 'bg-teal-500 text-slate-950',
}

function DateSetter({ value, today, onDate }: { value: string | null | undefined; today: string; onDate: (d: string | null) => string | null }) {
  const [v, setV] = useState(value && value > today ? value : addDays(today, 30))
  const [err, setErr] = useState<string | null>(null)
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[12px] text-slate-400">
        Checkride date
        <input type="date" value={v} min={addDays(today, 1)} max={addDays(today, 120)} onChange={(e) => setV(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-[16px] text-slate-100 [color-scheme:dark] min-h-[44px]" />
      </label>
      <button type="button" onClick={() => setErr(onDate(v || null))} className="rounded-xl bg-sky-500 px-4 py-2 font-semibold text-slate-950 min-h-[44px]">{value && value > today ? 'Change' : 'Build my plan'}</button>
      {value && <button type="button" onClick={() => { setErr(null); onDate(null) }} className="rounded-xl px-3 py-2 text-[13px] text-slate-400 min-h-[44px]">Clear</button>}
      {err && <p role="alert" className="w-full text-[13px] text-rose-300">{err}</p>}
    </div>
  )
}

function ItemRow({ it, done, onToggle, action }: { it: PlanItem; done: boolean; onToggle: () => void; action?: React.ReactNode }) {
  return (
    <li className={`rounded-2xl border p-3 ${done ? 'border-emerald-900 bg-emerald-950/20' : 'border-slate-800 bg-slate-900'}`}>
      <div className="flex items-start gap-3">
        <button type="button" aria-pressed={done} aria-label={done ? 'Mark not done' : 'Mark done'} onClick={onToggle}
          className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${done ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-600'}`}>{done ? '✓' : ''}</button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${KIND_TAG[it.kind]}`}>{it.kind}</span>
            <span className={`font-semibold text-[14.5px] ${done ? 'text-slate-400 line-through' : 'text-slate-50'}`}>{it.title}</span>
            {it.minutes && <span className="font-mono text-[11px] text-slate-500">~{it.minutes} min</span>}
          </div>
          {it.detail && <p className="mt-1 text-[13px] leading-relaxed text-slate-400">{it.detail}</p>}
          {it.tasks && it.tasks.length > 0 && it.kind !== 'flight' && (
            <p className="mt-1 text-[12.5px] text-slate-300">{it.tasks.map((t) => taskOf(t)?.title).filter(Boolean).join(' · ')}</p>
          )}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </div>
    </li>
  )
}

function TodayView({ p, rd, plan, today, daysToRide, c, onDate, onToggle, onStudy, onReview, onMock, onWeak, go }: {
  p: Progress
  rd: ReturnType<typeof readiness>
  plan: PlanDay[]
  today: string
  daysToRide: number | null
  c: ReturnType<typeof counts>
  onDate: (d: string | null) => string | null
  onToggle: (k: string) => void
  onStudy: (tasks: string[], title: string) => void
  onReview: () => void
  onMock: () => void
  onWeak: () => void
  go: (r: string) => void
}) {
  const st = planStatus(plan, today)
  const phase = PHASES.find((x) => x.n === st.phase) ?? PHASES[0]
  const left = daysToRide ?? 0
  // Gates are deadlines: one left unticked on an earlier day stays on Today until it is done.
  const overdue = plan.filter((d) => d.date < today).flatMap((d) => d.items.filter((i) => i.kind === 'gate' && !p.checks[i.key]))
  const top = rd.top
  const bars = [
    { label: 'Oral elements mastered', ...top.oralElements, tone: 'bg-sky-400' },
    { label: 'Scenario questions mastered', ...top.scenarios, tone: 'bg-fuchsia-400' },
    { label: 'Maneuvers flown to standard', ...top.flights, tone: 'bg-emerald-400' },
    { label: 'Paperwork closed', ...top.paperwork, tone: 'bg-amber-400' },
  ]
  const btn = 'rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-left min-h-[64px] hover:border-sky-600 disabled:opacity-40'
  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950">
        <div className="flex items-center gap-4">
          <Ring value={rd.overall} size={76} stroke={7} label="ready" />
          <div className="min-w-0 flex-1">
            {p.checkrideOn ? (
              <>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">{left > 0 ? `Phase ${phase.n} · ${phase.name}` : left === 0 ? 'Checkride day' : 'After the checkride'}</p>
                <p className="text-2xl font-bold text-slate-50">{left > 0 ? `${left} day${left === 1 ? '' : 's'} to the checkride` : left === 0 ? 'Today’s the day' : 'How did it go?'}</p>
                <p className="text-[13px] text-slate-400">
                  {niceDate(p.checkrideOn, { weekday: 'long', month: 'long', day: 'numeric' })}
                  {left > 0 ? ` · ${phase.blurb}` : left === 0 ? ' · No new material. One short review, the bag, the weather and NOTAMs, a real breakfast, and arrive early.' : ' · Set the next date if it moved or a part is left to finish.'}
                </p>
              </>
            ) : (
              <>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">Start here</p>
                <p className="text-xl font-bold text-slate-50">When is the checkride?</p>
                <p className="text-[13px] text-slate-400">Pick the target date and the app lays out the month: what to study each day, which flights to fly, and when the paperwork has to be done.</p>
              </>
            )}
          </div>
        </div>
        {(!p.checkrideOn || left < 0) && <div className="mt-3"><DateSetter value={p.checkrideOn} today={today} onDate={onDate} /></div>}
      </Card>

      {overdue.length > 0 && (
        <section>
          <SectionTitle eyebrow="Still open" title="From earlier days" sub="Deadlines in the plan that aren’t ticked yet." />
          <ul className="space-y-2">
            {overdue.map((it) => <ItemRow key={it.key} it={it} done={false} onToggle={() => onToggle(it.key)} action={<button type="button" onClick={() => go('papers')} className="rounded-lg border border-amber-700 px-3 py-2 text-[13px] text-amber-200 min-h-[40px]">Open the checklist</button>} />)}
          </ul>
        </section>
      )}

      {st.day && (
        <section>
          <SectionTitle eyebrow={`Day ${st.day.dayNum} of ${plan.length}`} title="Today" />
          <ul className="space-y-2">
            {st.day.items.map((it) => {
              const action = it.kind === 'study' && it.tasks ? <button type="button" onClick={() => onStudy(it.tasks!, it.title)} className="rounded-lg bg-sky-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[40px]">Start</button>
                : it.kind === 'review' ? <button type="button" onClick={onReview} disabled={c.due === 0 && c.fresh === 0} className="rounded-lg bg-slate-200 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[40px] disabled:opacity-40">{c.due ? `Review ${c.due} due` : 'Nothing due'}</button>
                : it.kind === 'mock' ? <button type="button" onClick={onMock} className="rounded-lg bg-fuchsia-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[40px]">Start the mock oral</button>
                : it.kind === 'flight' && it.tasks ? <div className="flex flex-wrap gap-1.5">{it.tasks.map((t) => <button key={t} type="button" onClick={() => go(taskHash(t))} className="rounded-full border border-emerald-800 bg-emerald-950/40 px-2 py-1 text-[12px] text-emerald-200 min-h-[32px]">{taskOf(t)?.title}</button>)}</div>
                : it.kind === 'gate' ? <button type="button" onClick={() => go('papers')} className="rounded-lg border border-amber-700 px-3 py-2 text-[13px] text-amber-200 min-h-[40px]">Open the checklist</button>
                : null
              return <ItemRow key={it.key} it={it} done={!!p.checks[it.key]} onToggle={() => onToggle(it.key)} action={action} />
            })}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle title="Study now" sub={`${c.total} questions · ${c.mastered} mastered · ${c.due} due · ${c.fresh} not seen yet`} />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onReview} disabled={c.total === 0} className={btn}><span className="font-semibold text-slate-100">Next set</span><span className="block text-[12px] text-slate-400">Due first, then new in checkride order</span></button>
          <button type="button" onClick={onMock} disabled={c.total === 0} className={btn}><span className="font-semibold text-slate-100">Mock oral</span><span className="block text-[12px] text-slate-400">Walks Area I like an examiner</span></button>
          <button type="button" onClick={onWeak} disabled={c.total === c.fresh} className={btn}><span className="font-semibold text-slate-100">Weak spots</span><span className="block text-[12px] text-slate-400">What you’ve missed, worst first</span></button>
          <button type="button" onClick={() => go('acs')} className={btn}><span className="font-semibold text-slate-100">Pick a task</span><span className="block text-[12px] text-slate-400">The ACS, in checkride order</span></button>
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="The bar" title="Top 1%" sub="Not a score: four things a top applicant has done. Mastered means answered to the standard on three separate days with no miss between. Flown to standard means logged within the ACS on two different days in the last 30." />
        <Card>
          <div className="space-y-3">
            {bars.map((b) => (
              <div key={b.label}>
                <div className="flex justify-between text-[13px]"><span className="text-slate-300">{b.label}</span><span className="font-mono text-slate-400">{b.done}/{b.total}</span></div>
                <div className="mt-1"><Bar done={b.done} total={b.total} tone={b.tone} /></div>
              </div>
            ))}
          </div>
          {top.reached && <p className="mt-3 rounded-lg bg-emerald-950/50 border border-emerald-700 p-2 text-[13.5px] text-emerald-200">Every bar cleared. Ask your instructor for the practical-test endorsements (61.39(a)(6), 61.103(f)) and book the examiner.</p>}
        </Card>
      </section>

      <section>
        <SectionTitle title="The day, in order" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SEQUENCE.map((s) => {
            const sc = rd.stages.find((x) => x.key === s.key)?.score ?? 0
            return (
              <button key={s.key} type="button" onClick={() => go(s.key === 'eligibility' ? 'papers' : 'acs')} className="flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3 text-left min-h-[64px] hover:border-sky-600">
                <Ring value={sc} size={42} stroke={5} />
                <span className="text-[13px] font-semibold leading-snug text-slate-200">{s.title}</span>
              </button>
            )
          })}
        </div>
      </section>

      {p.checkrideOn && left >= 0 && (
        <details className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
          <summary className="cursor-pointer text-[13.5px] text-slate-300 min-h-[32px]">Change the checkride date</summary>
          <div className="mt-2"><DateSetter value={p.checkrideOn} today={today} onDate={onDate} /></div>
        </details>
      )}
    </div>
  )
}

// ── The plan ───────────────────────────────────────────────────────────────

function PlanView({ plan, today, p, onDate, onToggle, onTask }: {
  plan: PlanDay[]
  today: string
  p: Progress
  onDate: (d: string | null) => string | null
  onToggle: (k: string) => void
  onTask: (code: string) => void
}) {
  const [open, setOpen] = useState<string | null>(today)
  if (!p.checkrideOn || plan.length === 0) {
    return (
      <div className="space-y-4">
        <SectionTitle eyebrow="The month" title="Your plan to the checkride" sub="Four phases: foundations, build, correlate, polish. Study every day, fly about twice a week, a full mock checkride at about 70%, endorsements and IACRA right after it, the airplane’s logbooks two days out." />
        <Card><DateSetter value={p.checkrideOn} today={today} onDate={onDate} /></Card>
      </div>
    )
  }
  const flights = plan.flatMap((d) => d.items.filter((i) => i.kind === 'flight')).length
  return (
    <div className="space-y-5">
      <SectionTitle eyebrow={`${plan.length} days · ${flights} flights`} title="Your plan to the checkride" sub={`To ${niceDate(p.checkrideOn, { weekday: 'long', month: 'long', day: 'numeric' })}. Your study sessions put weak spots first. Flight days are suggestions — fly when the airplane, the instructor and the weather line up.`} />
      {PHASES.map((ph) => {
        const days = plan.filter((d) => d.phase === ph.n)
        if (!days.length) return null
        return (
          <section key={ph.n}>
            <div className="mb-2 flex items-baseline gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">Phase {ph.n}</span>
              <h3 className="font-bold text-slate-50">{ph.name}</h3>
            </div>
            <p className="mb-2 text-[12.5px] text-slate-400">{ph.blurb}</p>
            <ul className="space-y-1.5">
              {days.map((d) => {
                const isToday = d.date === today
                const past = d.date < today
                const done = d.items.filter((i) => p.checks[i.key]).length
                const expanded = open === d.date
                const kinds = Array.from(new Set(d.items.map((i) => i.kind)))
                return (
                  <li key={d.date} className={`rounded-2xl border ${isToday ? 'border-sky-500' : 'border-slate-800'} ${past ? 'opacity-60' : ''} bg-slate-900`}>
                    <button type="button" onClick={() => setOpen(expanded ? null : d.date)} aria-expanded={expanded} className="flex w-full items-center gap-3 px-3 py-2.5 text-left min-h-[52px]">
                      <span className="w-10 shrink-0 font-mono text-[11px] text-slate-500">D{d.dayNum}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-slate-100">{niceDate(d.date)}{isToday && <span className="ml-2 text-sky-300">· today</span>}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">{kinds.map((k) => <span key={k} className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase ${KIND_TAG[k]}`}>{k}</span>)}</span>
                      </span>
                      <span className="font-mono text-[12px] text-slate-400">{done}/{d.items.length}</span>
                    </button>
                    {expanded && (
                      <ul className="space-y-1.5 px-3 pb-3">
                        {d.items.map((it) => (
                          <ItemRow key={it.key} it={it} done={!!p.checks[it.key]} onToggle={() => onToggle(it.key)}
                            action={it.tasks && it.tasks.length ? <div className="flex flex-wrap gap-1.5">{it.tasks.map((t) => <button key={t} type="button" onClick={() => onTask(t)} className="rounded-full border border-slate-700 px-2 py-1 text-[12px] text-slate-300 min-h-[32px]">{taskOf(t)?.title}</button>)}</div> : undefined} />
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      <Card>
        <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400 mb-1">Flight lessons in the plan</p>
        <ul className="space-y-1.5 text-[13px] text-slate-300">{FLIGHTS.map((f) => <li key={f.key}><span className="font-semibold text-slate-100">{f.title}.</span> {f.detail}</li>)}</ul>
      </Card>
      <details className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3">
        <summary className="cursor-pointer text-[13.5px] text-slate-300 min-h-[32px]">Change the checkride date</summary>
        <div className="mt-2"><DateSetter value={p.checkrideOn} today={today} onDate={onDate} /></div>
      </details>
    </div>
  )
}

// ── Papers ─────────────────────────────────────────────────────────────────

const GROUP_WORDS = { eligibility: 'Eligibility', endorsements: 'Endorsements in your logbook', airplane: 'The airplane', professional: 'How you show up' } as const

function PapersView({ p, onToggle, onRestore }: { p: Progress; onToggle: (k: string) => void; onRestore: (x: Progress) => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [askReset, setAskReset] = useState(false)
  const backup = exportProgress(p)
  async function copy() {
    try { await navigator.clipboard.writeText(backup); setMsg('Copied. Paste it into a note or an email to yourself.') }
    catch { setMsg('Copy didn’t work here — select the text below and copy it by hand.') }
  }
  function restore() {
    const x = importProgress(paste)
    if (!x) { setMsg('That isn’t a Checkride Ready backup.'); return }
    onRestore(x); setPaste(''); setMsg('Restored.')
  }
  return (
    <div className="space-y-5">
      <SectionTitle eyebrow="Before the examiner starts the clock" title="The day-of checklist" sub="Eligibility, the endorsements in your logbook, the airplane’s paperwork, and the things that make an examiner relax in the first five minutes." />
      {(Object.keys(GROUP_WORDS) as (keyof typeof GROUP_WORDS)[]).map((g) => {
        const items = PAPERWORK.filter((x) => x.group === g)
        if (!items.length) return null
        return (
          <section key={g}>
            <p className="mb-1.5 text-[12px] font-mono uppercase tracking-[0.12em] text-slate-400">{GROUP_WORDS[g]}</p>
            <ul className="space-y-1.5">
              {items.map((it) => {
                const on = !!p.checks[it.key]
                return (
                  <li key={it.key} className={`rounded-2xl border p-3 ${on ? 'border-emerald-900 bg-emerald-950/20' : 'border-slate-800 bg-slate-900'}`}>
                    <div className="flex items-start gap-3">
                      <button type="button" aria-pressed={on} aria-label={on ? 'Mark not done' : 'Mark done'} onClick={() => onToggle(it.key)}
                        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${on ? 'border-emerald-400 bg-emerald-400 text-slate-950' : 'border-slate-600'}`}>{on ? '✓' : ''}</button>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className={`text-[14.5px] font-semibold ${on ? 'text-slate-400' : 'text-slate-100'}`}>{it.text}</p>
                        {it.why && <p className="text-[12.5px] text-slate-400">{it.why}</p>}
                        {it.refs.length > 0 && <Refs refs={it.refs} />}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}

      <section>
        <SectionTitle title="Your progress" sub="It lives on this device only. Copy a backup to move it to another phone or keep it safe." />
        <Card className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Copy backup</button>
            {!askReset ? (
              <button type="button" onClick={() => setAskReset(true)} className="rounded-xl border border-slate-700 px-4 py-2.5 text-slate-300 min-h-[44px]">Start over…</button>
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-rose-200">Erase every answer, flight and tick?</span>
                <button type="button" onClick={() => { onRestore(emptyProgress()); setAskReset(false); setMsg('Erased.') }} className="rounded-xl bg-rose-500 px-3 py-2 font-semibold text-slate-950 min-h-[44px]">Erase</button>
                <button type="button" onClick={() => setAskReset(false)} className="rounded-xl px-3 py-2 text-slate-400 min-h-[44px]">Keep</button>
              </span>
            )}
          </div>
          {msg && <p className="text-[13px] text-slate-300" role="status">{msg}</p>}
          <details>
            <summary className="cursor-pointer text-[13px] text-slate-400 min-h-[32px]">Show the backup text</summary>
            <textarea readOnly value={backup} rows={4} className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-400" onFocus={(e) => e.currentTarget.select()} />
          </details>
          <div>
            <label className="text-[12.5px] text-slate-400" htmlFor="restore">Restore from a backup</label>
            <textarea id="restore" value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} placeholder="Paste a backup here"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[16px] sm:text-[12px] text-slate-200 placeholder:text-slate-600" />
            <button type="button" onClick={restore} disabled={!paste.trim()} className="mt-1 rounded-xl border border-slate-600 px-4 py-2 text-slate-200 min-h-[44px] disabled:opacity-40">Restore</button>
          </div>
        </Card>
      </section>
    </div>
  )
}
