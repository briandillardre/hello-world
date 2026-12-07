'use client'

/**
 * Checkride prep — the whole app on one page (Dec 6 2026, Brian: "a quiz
 * checker … for getting someone to the top 1% on checkride oral and practical
 * based on ACS … visual and sequential … up to date with links to FAR AIM",
 * then "a breakdown of the entire scope of potential ratings and endorsements
 * that is clickable … Gates", then "I have 1 month. Need plan to get to top 1%").
 *
 * Five tabs: Today (one Continue button paced to the checkride date, the day's
 * plan, the top-1% bars), Roadmap (every certificate and endorsement with its
 * gates), ACS (the checkride in order, with search), Plan (the month, day by
 * day) and Papers (the day-of checklist and the progress backup). Progress lives
 * on the device; nothing here talks to the HammerTrack database, so the module
 * lifts out into its own app as-is.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ACS_EDITION, ACS_SOURCE, ASEL_TASKS, SEQUENCE, isOralElement, taskOf } from '@/lib/checkride/acs'
import { BANKS } from '@/lib/checkride/bank'
import { counts, dayStats, emptyProgress, grade, MOCK_KEYS, nextSession, pace, questionsByElement, readiness, type Status } from '@/lib/checkride/engine'
import { PAPERWORK } from '@/lib/checkride/paperwork'
import { buildPlan, FLIGHTS, PHASES, planStatus, type PlanDay, type PlanItem } from '@/lib/checkride/plan'
import { refLabel } from '@/lib/checkride/refs'
import { ROADMAP } from '@/lib/checkride/roadmap'
import { exportProgress, importProgress, loadProgress, saveProgress, STORE_KEY } from '@/lib/checkride/store'
import type { FlightRecord, Progress, Question } from '@/lib/checkride/types'
import { AcsMap, codeFromHash, taskHash, TaskView } from './AcsViews'
import { LessonLog } from './LessonLog'
import { NodeDetail, RoadmapView } from './RoadmapView'
import { Session } from './Session'
import { Bar, Card, Refs, Ring, SectionTitle, STATUS_STYLE, Tick } from './ui'

type Tab = 'today' | 'roadmap' | 'acs' | 'plan' | 'papers'
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '◉' },
  { key: 'roadmap', label: 'Roadmap', icon: '⟟' },
  { key: 'acs', label: 'ACS', icon: '☰' },
  { key: 'plan', label: 'Plan', icon: '▦' },
  { key: 'papers', label: 'Papers', icon: '✓' },
]
const PAPER_KEYS = PAPERWORK.map((x) => x.key)
const PAPER_SET = new Set(PAPER_KEYS)
const DEFAULT_NEW = 12 // new questions a day before a checkride date is set
const CHUNK = 30 // the most one Continue session asks; Continue again picks up the rest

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
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** A plan item's papers that actually exist on the checklist. */
const itemPapers = (it: PlanItem) => (it.papers ?? []).filter((k) => PAPER_SET.has(k))

interface Ctx {
  p: Progress
  today: string
  goalMet: boolean
}
/** Done = ticked, or every checklist item it stands for ticked, or (today's study/review) the day's goal met. */
function itemDone(it: PlanItem, date: string, c: Ctx): boolean {
  const papers = itemPapers(it)
  // A deadline that stands for checklist items is done exactly when they are — one fact, one place.
  if (papers.length) return papers.every((k) => c.p.checks[k])
  if (c.p.checks[it.key]) return true
  return (it.kind === 'review' || it.kind === 'study') && date === c.today && c.goalMet
}

export function CheckrideApp() {
  const [p, setP] = useState<Progress>(emptyProgress)
  const [ready, setReady] = useState(false)
  const [route, setRoute] = useState('today')
  const [session, setSession] = useState<{ title: string; questions: Question[]; tick?: string[] } | null>(null)
  const [lesson, setLesson] = useState<{ title: string; tasks: string[]; tick?: string } | null>(null)
  const [anchor, setAnchor] = useState<string | null>(null)
  const [today, setToday] = useState(() => localYmd())
  // Ticks once a minute and when the phone comes back to the page: due counts and "today" stay true overnight.
  const [clock, setClock] = useState(() => Date.now())
  const [saveFailed, setSaveFailed] = useState(false)
  const routeRef = useRef('')

  useEffect(() => {
    const loaded = loadProgress()
    // A date set before plans remembered their first day starts its plan today.
    if (loaded.checkrideOn && !loaded.planFrom) { loaded.planFrom = localYmd(); saveProgress(loaded) }
    setP(loaded)
    setReady(true)
    const sync = () => { setRoute(readHash() || 'today'); setToday(localYmd()) }
    sync()
    // A link followed mid-session (an ACS chip on a question) ends the session — every answer is already saved.
    const onHash = () => {
      // Our own go() already handled this one (and may have scrolled to an item since) — leave it alone.
      if (readHash() === routeRef.current) return
      setSession(null); setLesson(null); sync(); window.scrollTo({ top: 0 })
    }
    const tick = () => { setClock(Date.now()); setToday(localYmd()) }
    const onVis = () => { if (document.visibilityState === 'visible') tick() }
    // Another tab saved: take its copy rather than overwrite it with ours on the next answer.
    const onStorage = (e: StorageEvent) => { if (e.key === STORE_KEY) setP(loadProgress()) }
    const iv = window.setInterval(tick, 60_000)
    window.addEventListener('hashchange', onHash)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVis)
    // Offline: a small service worker keeps this page and its scripts for the ramp and the airport.
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/checkride-sw.js', { scope: '/checkride' }).catch(() => {})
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

  const go = useCallback((r: string, keepAnchor = false) => {
    routeRef.current = r
    if (!keepAnchor) setAnchor(null)
    if (typeof window !== 'undefined') window.location.hash = r
    setRoute(r)
    window.scrollTo({ top: 0 })
  }, [])

  const now = Date.now()
  const questions = useMemo(() => BANKS.flatMap((b) => b.questions), [])
  const byEl = useMemo(() => questionsByElement(questions), [questions])
  // While a session is on screen none of this shows; it catches up when the session ends.
  const studying = !!session
  const rdRef = useRef<ReturnType<typeof readiness> | null>(null)
  const pzRef = useRef<ReturnType<typeof pace>>(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const rd = useMemo(() => (studying && rdRef.current) ? rdRef.current : (rdRef.current = readiness(BANKS, p, Date.now(), PAPER_KEYS)), [p, clock, studying])
  // Laid out from the day the date was set, in a fixed order: a tick stays on the item it was ticked on.
  const plan = useMemo(() => buildPlan(p.planFrom ?? today, p.checkrideOn, null), [p.planFrom, today, p.checkrideOn])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const c = useMemo(() => counts(BANKS, p, Date.now()), [p, clock])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const pz = useMemo(() => (studying && rdRef.current) ? pzRef.current : (pzRef.current = pace(BANKS, p, Date.now())), [p, clock, studying])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- clock re-runs these once a minute
  const ds = useMemo(() => dayStats(p, Date.now()), [p, clock])
  const daysToRide = p.checkrideOn ? Math.round(dayNum(p.checkrideOn) - dayNum(today)) : null
  const st = planStatus(plan, today)
  const focus = st.day?.items.find((i) => i.kind === 'study')?.tasks ?? []
  const newTarget = pz ? pz.newPerDay : DEFAULT_NEW
  const newLeft = Math.max(0, newTarget - ds.newToday)
  const goal = ds.answeredToday + c.due + newLeft
  const goalMet = goal > 0 && c.due === 0 && newLeft === 0 && ds.answeredToday > 0
  const ctx: Ctx = { p, today, goalMet }

  function start(title: string, qs: Question[], tick?: string[]) { setSession({ title, questions: qs, tick }); window.scrollTo({ top: 0 }) }
  function continueToday() {
    const size = Math.min(CHUNK, c.due + newLeft) || Math.min(CHUNK, 10)
    start('Today', nextSession(BANKS, p, now, { size, newCap: c.due + newLeft > 0 ? newLeft : 10, focus }))
  }
  function quizScope(scope: string, title: string) { start(title, nextSession(BANKS, p, now, { scope, size: 15 })) }
  function quizTasks(tasks: string[], title: string) { start(title, nextSession(BANKS, p, now, { size: 15, newCap: 12, only: tasks, focus: tasks })) }
  const flaggedIds = Object.keys(p.checks).filter((k) => k.startsWith('flag:')).map((k) => k.slice(5))
  function startFlagged() { start('Flagged', questions.filter((q) => flaggedIds.includes(q.id)).slice(0, 40)) }

  const onGrade = (id: string, score: number) => update((x) => ({ ...x, q: { ...x.q, [id]: grade(x.q[id], score, Date.now()) } }))
  const setChecks = (keys: string[], on: boolean) => update((x) => {
    const checks = { ...x.checks }
    for (const k of keys) { if (on) checks[k] = true; else delete checks[k] }
    return { ...x, checks }
  })
  const toggle = (key: string) => setChecks([key], !p.checks[key])
  /** A plan item's tick also ticks (or clears) the checklist items it stands for — one fact, one tick. */
  const toggleItem = (it: PlanItem, date: string) => {
    const papers = itemPapers(it)
    if (!papers.length) { setChecks([it.key], !itemDone(it, date, ctx)); return }
    // Ticking a deadline ticks its checklist items; unticking goes to the checklist, so items ticked one by one are never wiped.
    if (!itemDone(it, date, ctx)) setChecks(papers, true)
    else openPapers(papers)
  }
  const onLog = (code: string, rec: FlightRecord) => update((x) => ({ ...x, flights: { ...x.flights, [code]: [rec, ...(x.flights[code] ?? [])].slice(0, 50) } }))
  const onDeleteLog = (code: string, index: number) => update((x) => ({ ...x, flights: { ...x.flights, [code]: (x.flights[code] ?? []).filter((_, i) => i !== index) } }))
  const onNote = (id: string, text: string) => update((x) => {
    const notes = { ...(x.notes ?? {}) }
    if (text.trim()) notes[id] = text.slice(0, 500)
    else delete notes[id]
    return { ...x, notes }
  })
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
  const openPapers = (keys: string[]) => {
    setAnchor(keys.find((k) => !p.checks[k]) ?? keys[0] ?? null)
    go('papers', true)
  }
  const logLesson = (title: string, tasks: string[], tick?: string) => { setLesson({ title, tasks, tick }); window.scrollTo({ top: 0 }) }

  const tab: Tab = route.startsWith('task-') ? 'acs' : route.startsWith('node-') ? 'roadmap' : (TABS.find((t) => t.key === route)?.key ?? 'today')
  const taskCode = codeFromHash(route)
  const nodeId = route.startsWith('node-') ? route.slice(5) : null
  const node = nodeId ? ROADMAP.find((n) => n.id === nodeId) ?? null : null

  const itemAction = (it: PlanItem, date: string): React.ReactNode => {
    const live = date <= today
    if (it.kind === 'study' && it.tasks && live) return <button type="button" onClick={() => quizTasks(it.tasks!, it.title)} className="rounded-lg bg-sky-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[44px]">Study these</button>
    if (it.kind === 'mock' && live) return <button type="button" onClick={() => start(it.title, nextSession(BANKS, p, now, { mode: 'mock', size: 14 }), [it.key])} className="rounded-lg bg-fuchsia-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[44px]">Start the mock oral</button>
    if (it.kind === 'flight' && it.tasks) return (
      <div className="space-y-2">
        {live && <button type="button" onClick={() => logLesson(it.title.replace(/^Fly: /, ''), it.tasks!, it.key)} className="rounded-lg bg-emerald-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[44px]">Log this lesson</button>}
        <div className="flex flex-wrap gap-1.5">{it.tasks.map((t) => <button key={t} type="button" onClick={() => go(taskHash(t))} className="rounded-full border border-emerald-800 bg-emerald-950/40 px-2.5 py-1 text-[12px] text-emerald-200 min-h-[36px]">{taskOf(t)?.title}</button>)}</div>
      </div>
    )
    if (it.kind === 'gate') return <button type="button" onClick={() => openPapers(itemPapers(it))} className="rounded-lg border border-amber-700 px-3 py-2 text-[13px] text-amber-200 min-h-[44px]">{itemPapers(it).length ? 'Open on the checklist' : 'Open the checklist'}</button>
    return null
  }

  let body: React.ReactNode
  if (session) {
    body = <Session title={session.title} questions={session.questions} onGrade={onGrade}
      onDone={(completed) => { if (completed && session.tick?.length) setChecks(session.tick, true); setSession(null) }}
      flagged={(id) => !!p.checks[`flag:${id}`]} onFlag={(id) => toggle(`flag:${id}`)}
      note={(id) => p.notes?.[id] ?? ''} onNote={onNote} />
  } else if (taskCode && taskOf(taskCode)) {
    body = <TaskView key={taskCode} code={taskCode} banks={BANKS} p={p} rd={rd} byEl={byEl} onBack={() => go('acs')} onQuiz={quizScope} onLog={onLog} onDeleteLog={onDeleteLog} onOpen={(cd) => go(taskHash(cd))} />
  } else if (node) {
    const rq = questions.filter((q) => q.codes.includes(`RM.${node.id}`))
    body = <NodeDetail n={node} p={p} qCount={rq.length} onToggle={toggle} onHere={setHere} onBack={() => go('roadmap')}
      onQuiz={() => start(node.title, nextSession(BANKS, p, now, { scope: `RM.${node.id}`, size: 15 }))} onStudyPrivate={() => go('plan')} />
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
        <Search questions={questions} onTask={(cd) => go(taskHash(cd))} onStudy={(qs, t) => start(t, qs)} />
        <AcsMap rd={rd} onOpen={(cd) => go(taskHash(cd))} onPapers={() => go('papers')} />
      </>
    )
  } else if (tab === 'plan') {
    body = <PlanView plan={plan} today={today} p={p} ctx={ctx} onDate={setDate} onToggle={toggleItem} action={itemAction} />
  } else if (tab === 'papers') {
    body = <PapersView p={p} anchor={anchor} onToggle={toggle} onRestore={(x) => update(() => x)} />
  } else {
    body = <TodayView p={p} rd={rd} plan={plan} today={today} daysToRide={daysToRide} c={c} ctx={ctx} st={st}
      pz={pz} ds={ds} newLeft={newLeft} goal={goal} goalMet={goalMet} flagged={flaggedIds.length}
      onDate={setDate} onToggle={toggleItem} onCheck={toggle} action={itemAction} onContinue={continueToday}
      onMock={(n) => start(n > 20 ? 'Full oral' : 'Mock oral', nextSession(BANKS, p, now, { mode: 'mock', size: n }))}
      onWeak={() => start('Weak spots', nextSession(BANKS, p, now, { mode: 'weak', size: 15 }))}
      onFlagged={startFlagged} go={go} />
  }

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-slate-100 antialiased" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <header className="sticky top-0 z-20 border-b border-slate-900 bg-slate-950/95 backdrop-blur" style={{ top: 'env(safe-area-inset-top, 0px)' }}>
        <div className="mx-auto flex max-w-3xl items-center gap-3 py-2.5" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sky-400 to-fuchsia-500 font-black text-slate-950">✈</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-bold text-slate-50">Checkride Ready</p>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-slate-400">Private Pilot · ASEL · ACS {ACS_EDITION.replace(/^FAA-S-ACS-/, "")}</p>
          </div>
          {ready && <span className="font-mono text-[12px] text-slate-300">{Math.round(rd.overall * 100)}% ready</span>}
        </div>
      </header>
      <main className="mx-auto max-w-3xl pb-28 pt-4" style={{ paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))', paddingRight: 'max(16px, env(safe-area-inset-right, 0px))' }}>
        {saveFailed && <p role="alert" className="mb-3 rounded-xl border border-rose-800 bg-rose-950/40 p-3 text-[13.5px] text-rose-100">This browser isn’t saving your progress (private mode or storage full). Copy a backup from Papers before you close it.</p>}
        {ready ? body : <Skeleton />}
        <p className="mt-10 text-[11.5px] leading-relaxed text-slate-400">
          Study aid, not instruction. Your instructor signs you off and your examiner decides; airplane numbers come from your POH.
          Built on the <a className="underline" href={ACS_SOURCE} target="_blank" rel="noreferrer">{ACS_EDITION} ACS</a>; regulation links open today’s eCFR text. Progress stays on this device and works offline after the first visit.
        </p>
      </main>
      {!session && (
        <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="mx-auto grid max-w-3xl grid-cols-5" style={{ paddingLeft: 'env(safe-area-inset-left, 0px)', paddingRight: 'env(safe-area-inset-right, 0px)' }}>
            {TABS.map((t) => (
              <button key={t.key} type="button" onClick={() => go(t.key)} aria-current={tab === t.key ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 min-h-[54px] text-[11px] ${tab === t.key ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'}`}>
                <span aria-hidden className="text-[17px] leading-none">{t.icon}</span>{t.label}
              </button>
            ))}
          </div>
        </nav>
      )}
      {lesson && <LessonLog title={lesson.title} tasks={lesson.tasks} onClose={() => setLesson(null)}
        onSave={(records) => {
          update((x) => {
            const flights = { ...x.flights }
            for (const { code, rec } of records) flights[code] = [rec, ...(flights[code] ?? [])].slice(0, 50)
            const checks = lesson.tick ? { ...x.checks, [lesson.tick]: true } : x.checks
            return { ...x, flights, checks }
          })
          setLesson(null)
        }} />}
    </div>
  )
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-4">
      <div className="h-40 animate-pulse rounded-2xl bg-slate-900 motion-reduce:animate-none" />
      <div className="h-14 animate-pulse rounded-2xl bg-slate-900 motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-900 motion-reduce:animate-none" />
    </div>
  )
}

// ── Today ──────────────────────────────────────────────────────────────────

const KIND_TAG: Record<PlanItem['kind'], string> = {
  study: 'bg-sky-500 text-slate-950', review: 'bg-slate-700 text-slate-100', mock: 'bg-fuchsia-500 text-slate-950',
  flight: 'bg-emerald-500 text-slate-950', gate: 'bg-amber-400 text-slate-950', rest: 'bg-teal-500 text-slate-950',
}
const KIND_WORD: Record<PlanItem['kind'], string> = { study: 'study', review: 'review', mock: 'mock', flight: 'fly', gate: 'deadline', rest: 'rest' }

function DateSetter({ value, today, onDate }: { value: string | null | undefined; today: string; onDate: (d: string | null) => string | null }) {
  const [v, setV] = useState(value && value > today ? value : addDays(today, 30))
  const [err, setErr] = useState<string | null>(null)
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-[12px] text-slate-300">
        Checkride date
        <input type="date" value={v} min={addDays(today, 1)} max={addDays(today, 120)} onChange={(e) => setV(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-[16px] text-slate-100 [color-scheme:dark] min-h-[44px]" />
      </label>
      <button type="button" onClick={() => setErr(onDate(v || null))} className="rounded-xl bg-sky-500 px-4 py-2 font-semibold text-slate-950 min-h-[44px]">{value && value > today ? 'Change' : 'Build my plan'}</button>
      {value && <button type="button" onClick={() => { setErr(null); onDate(null) }} className="rounded-xl px-3 py-2 text-[13px] text-slate-300 min-h-[44px]">Clear</button>}
      {err && <p role="alert" className="w-full text-[13px] text-rose-300">{err}</p>}
    </div>
  )
}

function ItemRow({ it, done, onToggle, action, compact }: { it: PlanItem; done: boolean; onToggle: () => void; action?: React.ReactNode; compact?: boolean }) {
  return (
    <li className={`rounded-2xl border p-2.5 ${done ? 'border-emerald-900 bg-emerald-950/20' : 'border-slate-800 bg-slate-900'}`}>
      <div className="flex items-start gap-2">
        <Tick on={done} label={it.title} onToggle={onToggle} />
        <div className="min-w-0 flex-1 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${KIND_TAG[it.kind]}`}>{KIND_WORD[it.kind]}</span>
            <span className={`font-semibold text-[14.5px] ${done ? 'text-slate-400 line-through' : 'text-slate-50'}`}>{it.title}</span>
            {it.minutes && !compact && <span className="font-mono text-[11px] text-slate-400">~{it.minutes} min</span>}
          </div>
          {it.detail && !compact && <p className="mt-1 text-[13px] leading-relaxed text-slate-300">{it.detail}</p>}
          {it.kind === 'study' && it.tasks && it.tasks.length > 0 && (
            <p className="mt-1 text-[12.5px] text-slate-300">{it.tasks.map((t) => taskOf(t)?.title).filter(Boolean).join(' · ')}</p>
          )}
          {action && !done && <div className="mt-2">{action}</div>}
        </div>
      </div>
    </li>
  )
}

const DIST: { s: Status; tone: string }[] = [
  { s: 'mastered', tone: 'bg-emerald-400' }, { s: 'solid', tone: 'bg-amber-400' }, { s: 'learning', tone: 'bg-rose-400' }, { s: 'new', tone: 'bg-slate-700' },
]

function TodayView(props: {
  p: Progress
  rd: ReturnType<typeof readiness>
  plan: PlanDay[]
  today: string
  daysToRide: number | null
  c: ReturnType<typeof counts>
  ctx: Ctx
  st: ReturnType<typeof planStatus>
  pz: ReturnType<typeof pace>
  ds: ReturnType<typeof dayStats>
  newLeft: number
  goal: number
  goalMet: boolean
  flagged: number
  onDate: (d: string | null) => string | null
  onToggle: (it: PlanItem, date: string) => void
  onCheck: (key: string) => void
  action: (it: PlanItem, date: string) => React.ReactNode
  onContinue: () => void
  onMock: (n: number) => void
  onWeak: () => void
  onFlagged: () => void
  go: (r: string) => void
}) {
  const { p, rd, plan, today, daysToRide, c, ctx, st, pz, ds, newLeft, goal, goalMet, flagged } = props
  const phase = PHASES.find((x) => x.n === st.phase) ?? PHASES[0]
  const left = daysToRide ?? 0
  // Deadlines are deadlines: one left unticked on an earlier day stays on Today until it is done.
  const overdue = plan.filter((d) => d.date < today).flatMap((d) => d.items.filter((i) => i.kind === 'gate' && !itemDone(i, d.date, ctx)).map((i) => ({ it: i, date: d.date })))
  const top = rd.top
  const bars = [
    { label: 'Oral elements mastered', ...top.oralElements, tone: 'bg-sky-400' },
    { label: 'Tasks with a scenario mastered', ...top.scenarios, tone: 'bg-fuchsia-400' },
    { label: 'Maneuvers flown inside half the tolerances', ...top.flights, tone: 'bg-emerald-400' },
    { label: 'Mock checkrides with no unsatisfactory task', ...top.mocks, tone: 'bg-violet-400' },
    { label: 'Day-of checklist closed', ...top.paperwork, tone: 'bg-amber-400' },
  ]
  const dist = useMemo(() => {
    const n: Record<Status, number> = { new: 0, learning: 0, solid: 0, mastered: 0 }
    for (const t of ASEL_TASKS) for (const e of t.elements) if (isOralElement(e, t)) n[rd.tasks[t.code]?.byElement[e.code] ?? 'new']++
    return n
  }, [rd])
  const distTotal = Object.values(dist).reduce((a, b) => a + b, 0) || 1
  const queued = c.due + newLeft
  const minutes = Math.max(5, Math.round(queued * 1.1))
  const btn = 'rounded-xl border border-slate-700 bg-slate-900 px-3 py-3 text-left min-h-[64px] hover:border-sky-600 disabled:opacity-40'
  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-slate-900 to-slate-950">
        <div className="flex items-center gap-4">
          <Ring value={rd.overall} size={72} stroke={7} label="ready" />
          <div className="min-w-0 flex-1">
            {p.checkrideOn ? (
              <>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">{left > 0 ? `Phase ${phase.n} · ${phase.name}` : left === 0 ? 'Checkride day' : 'After the checkride'}</p>
                <p className="text-2xl font-bold text-slate-50">{left > 0 ? `${left} day${left === 1 ? '' : 's'} to the checkride` : left === 0 ? 'Today’s the day' : 'How did it go?'}</p>
                <p className="text-[13px] text-slate-300">
                  {niceDate(p.checkrideOn, { weekday: 'long', month: 'long', day: 'numeric' })}
                  {left === 0 ? ' · No new material. One short review, both logbooks and the IACRA login, the weather and NOTAMs, a real breakfast, arrive early. Your go/no-go call is part of the test.' : left < 0 ? ' · Set the next date if it moved or a part is left to finish.' : ''}
                </p>
              </>
            ) : (
              <>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">Start here</p>
                <p className="text-xl font-bold text-slate-50">When is the checkride?</p>
                <p className="text-[13px] text-slate-300">Pick the date and the app paces the month: how many new questions a day, which flights, and when each piece of paperwork is due. Book the examiner first — wait lists often run weeks.</p>
              </>
            )}
          </div>
        </div>
        {(!p.checkrideOn || left < 0) && <div className="mt-3"><DateSetter value={p.checkrideOn} today={today} onDate={props.onDate} /></div>}

        {c.total > 0 && left >= 0 && (
          <div className="mt-4 space-y-2">
            {queued > 0 ? (
              <button type="button" onClick={props.onContinue} className="w-full rounded-2xl bg-sky-500 px-4 py-3.5 text-left text-slate-950 min-h-[60px] hover:bg-sky-400">
                <span className="block text-[17px] font-bold">{ds.answeredToday ? 'Continue today' : 'Start today'}</span>
                <span className="block text-[13px] font-medium">{c.due ? `${c.due} review${c.due === 1 ? '' : 's'}` : ''}{c.due && newLeft ? ' + ' : ''}{newLeft ? `${newLeft} new` : ''} · about {minutes} min{queued > CHUNK ? ` · in sets of ${CHUNK}` : ''}</span>
              </button>
            ) : (
              <div className="rounded-2xl border border-emerald-700 bg-emerald-950/30 px-4 py-3">
                <p className="font-semibold text-emerald-200">{goalMet ? 'Today’s goal is done.' : 'Nothing due right now.'}</p>
                <button type="button" onClick={props.onContinue} className="mt-1 text-[13px] text-emerald-300 underline min-h-[36px]">Get ahead: 10 more new questions</button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-slate-300">
              <span className="flex items-center gap-2">
                <Ring value={goal ? ds.answeredToday / goal : 0} size={28} stroke={4} label="of today's goal" tone="#38bdf8" />
                {ds.answeredToday}/{goal} today
              </span>
              {ds.streak > 0 && <span>{ds.streak}-day streak</span>}
              {pz && left > 0 && <span className={pz.behind ? 'text-amber-300' : ''}>{pz.workLeft === 0 ? 'Every element started — reviews from here.' : pz.behind ? `Behind: ${pz.workLeft} elements still to start` : `${pz.newPerDay} new a day starts everything 5 days out`}</span>}
            </div>
          </div>
        )}
      </Card>

      {overdue.length > 0 && (
        <section>
          <p className="mb-1.5 text-[12px] font-mono uppercase tracking-[0.12em] text-amber-300">Deadlines still open · {overdue.length}</p>
          <ul className="space-y-1.5">
            {overdue.map(({ it, date }) => <ItemRow key={it.key} it={it} compact done={false} onToggle={() => props.onToggle(it, date)} action={props.action(it, date)} />)}
          </ul>
        </section>
      )}

      {st.day && (
        <section>
          <SectionTitle eyebrow={`Day ${st.day.dayNum} of ${plan.length} · ${phase.name}`} title="Today’s plan" sub={phase.blurb} />
          <ul className="space-y-1.5">
            {st.day.items.map((it) => {
              const done = itemDone(it, today, ctx)
              // Reviews and new questions both run through Start/Continue above.
              const action = it.kind === 'review' ? null : props.action(it, today)
              return <ItemRow key={it.key} it={it} done={done} onToggle={() => props.onToggle(it, today)} action={action} />
            })}
          </ul>
        </section>
      )}

      <section>
        <SectionTitle title="More ways to study" />
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => props.onMock(14)} disabled={c.total === 0} className={btn}><span className="font-semibold text-slate-100">Mock oral</span><span className="block text-[12px] text-slate-300">14 questions, Area I like an examiner</span></button>
          <button type="button" onClick={() => props.onMock(40)} disabled={c.total === 0} className={btn}><span className="font-semibold text-slate-100">Full oral</span><span className="block text-[12px] text-slate-300">40 questions, about 90 minutes</span></button>
          <button type="button" onClick={props.onWeak} disabled={c.total === c.fresh} className={btn}><span className="font-semibold text-slate-100">Weak spots</span><span className="block text-[12px] text-slate-300">{c.total === c.fresh ? 'Answer some questions first' : 'What you’ve missed, worst first'}</span></button>
          <button type="button" onClick={props.onFlagged} disabled={!flagged} className={btn}><span className="font-semibold text-slate-100">Flagged{flagged ? ` · ${flagged}` : ''}</span><span className="block text-[12px] text-slate-300">{flagged ? 'The questions you starred' : 'Star a question to keep it here'}</span></button>
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Progress" title="The oral, element by element" sub={`${distTotal} knowledge and risk elements. An element is mastered when a question past recall on it has been answered to the standard on three separate days, with nothing on it missed since.`} />
        <Card>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800" role="img" aria-label={DIST.map((d) => `${dist[d.s]} ${STATUS_STYLE[d.s].label.toLowerCase()}`).join(', ')}>
            {DIST.map((d) => <div key={d.s} className={d.tone} style={{ width: `${(dist[d.s] / distTotal) * 100}%` }} />)}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-slate-300">
            {DIST.map((d) => <span key={d.s} className="flex items-center gap-1.5"><span aria-hidden className={`inline-block h-2.5 w-2.5 rounded-full ${d.tone}`} />{STATUS_STYLE[d.s].label} {dist[d.s]}</span>)}
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle eyebrow="The bar" title="Top 1%" sub="What the app can measure, not a score. Passing is flying to the ACS; top 1% is the margin, the scenarios, and two clean mock checkrides." />
        <Card>
          <div className="space-y-3">
            {bars.map((b) => (
              <div key={b.label}>
                <div className="flex justify-between gap-2 text-[13px]"><span className="text-slate-200">{b.label}</span><span className="font-mono text-slate-300">{b.done}/{b.total}</span></div>
                <div className="mt-1"><Bar done={b.done} total={b.total} tone={b.tone} /></div>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1.5">
            {MOCK_KEYS.map((k, i) => (
              <div key={k} className="flex items-center gap-2 text-[13px] text-slate-200">
                <Tick on={!!p.checks[k]} label={i === 0 ? 'Mock checkride 1 passed' : 'Mock checkride 2 passed'} onToggle={() => props.onCheck(k)} />
                {i === 0 ? 'Mock checkride 1: no unsatisfactory task' : 'Mock checkride 2, a different instructor, within 10 days of the ride'}
              </div>
            ))}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-[13px] text-slate-300 min-h-[32px]">What the app can’t measure — your instructor watches for these</summary>
            <ul className="mt-1 space-y-1 text-[13px] text-slate-300">
              <li>· Clearing turns before every maneuver, without being asked</li>
              <li>· Checklists read out loud; briefings, including the positive exchange of flight controls</li>
              <li>· Correcting out loud before the examiner sees it (“120 high, correcting”)</li>
              <li>· No instructor or examiner ever has to take the controls</li>
              <li>· Sterile cockpit below 1,000 ft and in the pattern</li>
              <li>· Holding the standard while the examiner distracts you on purpose</li>
            </ul>
          </details>
          {top.reached && <p className="mt-3 rounded-lg bg-emerald-950/50 border border-emerald-700 p-2 text-[13.5px] text-emerald-200">Every bar cleared. Last step: your instructor’s A.1, A.2 and A.37 endorsements and the IACRA recommendation. Your examiner should already be booked.</p>}
        </Card>
      </section>

      <section>
        <SectionTitle title="The day, in order" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SEQUENCE.map((s) => {
            const sc = rd.stages.find((x) => x.key === s.key)?.score ?? 0
            return (
              <button key={s.key} type="button" onClick={() => props.go(s.key === 'eligibility' ? 'papers' : 'acs')} className="flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3 text-left min-h-[64px] hover:border-sky-600">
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
          <div className="mt-2"><DateSetter value={p.checkrideOn} today={today} onDate={props.onDate} /></div>
        </details>
      )}
    </div>
  )
}

// ── Search (ACS tab) ─────────────────────────────────────────────────────────

function Search({ questions, onTask, onStudy }: { questions: Question[]; onTask: (code: string) => void; onStudy: (qs: Question[], title: string) => void }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const res = useMemo(() => {
    if (needle.length < 2) return null
    const tasks = ASEL_TASKS.filter((t) => t.title.toLowerCase().includes(needle) || t.code.toLowerCase() === needle || t.elements.some((e) => e.text.toLowerCase().includes(needle)))
    const qs = questions.filter((x) => x.q.toLowerCase().includes(needle) || (x.kind === 'oral' ? x.answer : x.why).toLowerCase().includes(needle)
      || x.refs.some((r) => refLabel(r).toLowerCase().includes(needle)) || x.codes.some((c) => c.toLowerCase() === needle))
    return { tasks: tasks.slice(0, 8), qs }
  }, [needle, questions])
  return (
    <div className="mb-5">
      <label className="sr-only" htmlFor="cr-search">Search the ACS and the questions</label>
      <input id="cr-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: VFR minimums, 91.155, carb ice, PA.I.C…"
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-[16px] text-slate-100 placeholder:text-slate-500 min-h-[48px]" />
      {res && (
        <div className="mt-2 space-y-2 rounded-2xl border border-slate-800 bg-slate-900 p-3">
          {res.tasks.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {res.tasks.map((t) => <button key={t.code} type="button" onClick={() => onTask(t.code)} className="rounded-full border border-sky-800 bg-sky-950/50 px-2.5 py-1 text-[12.5px] text-sky-200 min-h-[36px]">{t.code.slice(3)} · {t.title}</button>)}
            </div>
          )}
          {res.qs.length > 0 ? (
            <>
              <button type="button" onClick={() => onStudy(res.qs.slice(0, 40), `Search: ${q.trim()}`)} className="rounded-lg bg-sky-500 px-3 py-2 text-[13.5px] font-semibold text-slate-950 min-h-[44px]">Study {Math.min(40, res.qs.length)} matching question{res.qs.length === 1 ? '' : 's'}</button>
              <ul className="space-y-1 text-[13px] text-slate-300">{res.qs.slice(0, 6).map((x) => <li key={x.id}>· {x.q}</li>)}</ul>
            </>
          ) : <p className="text-[13px] text-slate-400">No questions match.</p>}
        </div>
      )}
    </div>
  )
}

// ── The plan ───────────────────────────────────────────────────────────────

function dayTopic(d: PlanDay): string {
  const study = d.items.find((i) => i.kind === 'study')
  const flight = d.items.find((i) => i.kind === 'flight')
  const parts: string[] = []
  if (study?.tasks?.length) parts.push(study.tasks.slice(0, 2).map((t) => taskOf(t)?.title).filter(Boolean).join(', ') + (study.tasks.length > 2 ? ` +${study.tasks.length - 2}` : ''))
  else if (d.items.some((i) => i.kind === 'mock')) parts.push('Mock oral')
  else if (d.items.some((i) => i.kind === 'rest')) parts.push('Light day')
  if (flight) parts.push(flight.title)
  return parts.join(' · ')
}

function PlanView({ plan, today, p, ctx, onDate, onToggle, action }: {
  plan: PlanDay[]
  today: string
  p: Progress
  ctx: Ctx
  onDate: (d: string | null) => string | null
  onToggle: (it: PlanItem, date: string) => void
  action: (it: PlanItem, date: string) => React.ReactNode
}) {
  const [open, setOpen] = useState<string | null>(today)
  const todayRef = useRef<HTMLLIElement>(null)
  useEffect(() => { todayRef.current?.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' }) }, [])
  if (!p.checkrideOn || plan.length === 0) {
    return (
      <div className="space-y-4">
        <SectionTitle eyebrow="The month" title="Your plan to the checkride" sub="Four phases: foundations, build, correlate, polish. Study every day, fly about twice a week, a first mock checkride a little past halfway and a second near the end, the paperwork deadlines pinned to their days." />
        <Card><DateSetter value={p.checkrideOn} today={today} onDate={onDate} /></Card>
      </div>
    )
  }
  const flights = plan.flatMap((d) => d.items.filter((i) => i.kind === 'flight')).length
  return (
    <div className="space-y-5">
      <SectionTitle eyebrow={`${plan.length} days · ${flights} flights`} title="Your plan to the checkride" sub={`To ${niceDate(p.checkrideOn, { weekday: 'long', month: 'long', day: 'numeric' })}. Anything you skip comes back first when you press Start on Today. Flight days are suggestions — fly when the airplane, the instructor and the weather line up, and move the mock checkrides last.`} />
      {PHASES.map((ph) => {
        const days = plan.filter((d) => d.phase === ph.n)
        if (!days.length) return null
        return (
          <section key={ph.n}>
            <div className="mb-2 flex items-baseline gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">Phase {ph.n}</span>
              <h3 className="font-bold text-slate-50">{ph.name}</h3>
            </div>
            <p className="mb-2 text-[12.5px] text-slate-300">{ph.blurb}</p>
            <ul className="space-y-1.5">
              {days.map((d) => {
                const isToday = d.date === today
                const past = d.date < today
                const done = d.items.filter((i) => itemDone(i, d.date, ctx)).length
                const expanded = open === d.date
                const kinds = Array.from(new Set(d.items.map((i) => i.kind)))
                return (
                  <li key={d.date} ref={isToday ? todayRef : undefined} className={`rounded-2xl border ${isToday ? 'border-sky-500' : 'border-slate-800'} ${past ? 'opacity-70' : ''} bg-slate-900`}>
                    <button type="button" onClick={() => setOpen(expanded ? null : d.date)} aria-expanded={expanded} className="flex w-full items-center gap-3 px-3 py-2.5 text-left min-h-[56px]">
                      <span className="w-9 shrink-0 font-mono text-[11px] text-slate-400">D{d.dayNum}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold text-slate-100">{niceDate(d.date)}{isToday && <span className="ml-2 text-sky-300">· today</span>}</span>
                        <span className="block truncate text-[12.5px] text-slate-300">{dayTopic(d)}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">{kinds.map((k) => <span key={k} className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase ${KIND_TAG[k]}`}>{KIND_WORD[k]}</span>)}</span>
                      </span>
                      <span className="font-mono text-[12px] text-slate-300" aria-label={`${done} of ${d.items.length} done`}>{done}/{d.items.length}</span>
                    </button>
                    {expanded && (
                      <ul className="space-y-1.5 px-3 pb-3">
                        {d.items.map((it) => <ItemRow key={it.key} it={it} done={itemDone(it, d.date, ctx)} onToggle={() => onToggle(it, d.date)} action={action(it, d.date)} />)}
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
        <p className="text-[12px] font-mono uppercase tracking-[0.12em] text-slate-300 mb-1">Flight lessons in the plan</p>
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

function PapersView({ p, anchor, onToggle, onRestore }: { p: Progress; anchor: string | null; onToggle: (k: string) => void; onRestore: (x: Progress) => void }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [paste, setPaste] = useState('')
  const [askReset, setAskReset] = useState(false)
  const backup = exportProgress(p)
  useEffect(() => {
    if (!anchor) return
    document.getElementById(`paper-${anchor}`)?.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' })
  }, [anchor])
  async function copy() {
    try { await navigator.clipboard.writeText(backup); setMsg('Copied. Paste it into a note or an email to yourself.') }
    catch { setMsg('Copy didn’t work here — open “Show the backup text” and copy it by hand.') }
  }
  function restore() {
    const x = importProgress(paste)
    if (!x) { setMsg('That isn’t a Checkride Ready backup.'); return }
    onRestore(x); setPaste(''); setMsg('Restored.')
  }
  const done = PAPERWORK.filter((x) => p.checks[x.key]).length
  return (
    <div className="space-y-5">
      <SectionTitle eyebrow={`Before the examiner starts the clock · ${done}/${PAPERWORK.length}`} title="The day-of checklist" sub="Eligibility, the endorsements in your logbook, the airplane’s paperwork, and the things that make an examiner relax in the first five minutes. The plan’s deadlines tick these too." />
      {(Object.keys(GROUP_WORDS) as (keyof typeof GROUP_WORDS)[]).map((g) => {
        const items = PAPERWORK.filter((x) => x.group === g)
        if (!items.length) return null
        return (
          <section key={g}>
            <p className="mb-1.5 text-[12px] font-mono uppercase tracking-[0.12em] text-slate-300">{GROUP_WORDS[g]}</p>
            <ul className="space-y-1.5">
              {items.map((it) => {
                const on = !!p.checks[it.key]
                return (
                  <li key={it.key} id={`paper-${it.key}`} className={`scroll-mt-24 rounded-2xl border p-2.5 ${anchor === it.key ? 'border-amber-500' : on ? 'border-emerald-900 bg-emerald-950/20' : 'border-slate-800 bg-slate-900'}`}>
                    <div className="flex items-start gap-2">
                      <Tick on={on} label={it.text} onToggle={() => onToggle(it.key)} />
                      <div className="min-w-0 flex-1 space-y-1 pt-1">
                        <p className={`text-[14.5px] font-semibold ${on ? 'text-slate-400' : 'text-slate-100'}`}>{it.text}</p>
                        {it.why && <p className="text-[12.5px] text-slate-300">{it.why}</p>}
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
        <SectionTitle title="Your progress" sub="It lives on this device only. Copy a backup to move it to another phone or keep it safe — a phone that clears site data, or a week away in Safari, can lose it." />
        <Card className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copy} className="rounded-xl bg-sky-500 px-4 py-2.5 font-semibold text-slate-950 min-h-[44px]">Copy backup</button>
            {!askReset ? (
              <button type="button" onClick={() => setAskReset(true)} className="rounded-xl border border-slate-700 px-4 py-2.5 text-slate-300 min-h-[44px]">Start over…</button>
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-rose-200">Erase every answer, flight and tick?</span>
                <button type="button" onClick={() => { onRestore(emptyProgress()); setAskReset(false); setMsg('Erased.') }} className="rounded-xl bg-rose-500 px-3 py-2 font-semibold text-slate-950 min-h-[44px]">Erase</button>
                <button type="button" onClick={() => setAskReset(false)} className="rounded-xl px-3 py-2 text-slate-300 min-h-[44px]">Keep</button>
              </span>
            )}
          </div>
          {msg && <p className="text-[13px] text-slate-300" role="status">{msg}</p>}
          <details>
            <summary className="cursor-pointer text-[13px] text-slate-300 min-h-[32px]">Show the backup text</summary>
            <textarea readOnly value={backup} rows={4} aria-label="Backup text" className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-2 font-mono text-[11px] text-slate-300" onFocus={(e) => e.currentTarget.select()} />
          </details>
          <div>
            <label className="text-[12.5px] text-slate-300" htmlFor="restore">Restore from a backup</label>
            <textarea id="restore" value={paste} onChange={(e) => setPaste(e.target.value)} rows={3} placeholder="Paste a backup here"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-2 font-mono text-[16px] sm:text-[12px] text-slate-200 placeholder:text-slate-500" />
            <button type="button" onClick={restore} disabled={!paste.trim()} className="mt-1 rounded-xl border border-slate-600 px-4 py-2 text-slate-200 min-h-[44px] disabled:opacity-40">Restore</button>
          </div>
        </Card>
      </section>
    </div>
  )
}
