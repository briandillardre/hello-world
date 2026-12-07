/**
 * The checkride engine (pure): spaced review, mastery per ACS element, readiness
 * per task / area / stage, the "top 1%" bar, and what to study next.
 *
 * Rules, in plain words:
 *  - A question climbs one box when you get it (score ≥ 0.8), holds when you get
 *    part of it, and drops to box 0 when you miss it. Box n is due again after
 *    INTERVAL_DAYS[n]. Box ≥ 3 with the last answer right = mastered.
 *  - An ACS knowledge or risk element is mastered when at least one question
 *    past recall (level 2 or 3) that proves it is mastered and none of its
 *    questions is currently missed. A sample, not every question: the bank has
 *    up to 40 questions on one element, and a month allows one solid proof of
 *    each element, not all forty (the Dec 6 review: requiring every question
 *    left the bar at about a third after a perfect month).
 *  - A flight task's skill elements are mastered by flying: logged within the
 *    standards on two different days in the last 30, the latest one clean, and
 *    at least one of them within HALF the tolerances — passing is the standard,
 *    the margin is what top 1% looks like (the DPE review).
 *  - Top 1% = every oral element mastered, a scenario (level 3) mastered in
 *    every ACS task, every flown task mastered, two full mock checkrides with
 *    no unsatisfactory task, and the paperwork done.
 *  - Study order: reviews when due, then new questions chosen to cover the
 *    elements nobody has started yet (greedy, checkride order), so a month of
 *    "Continue" reaches the bar; `pace` says how many new ones a day it takes.
 */
import { ASEL_TASKS, SEQUENCE, coveredBy, isOralElement, sequenceIndex, taskOf, type AcsTask } from './acs'
import type { Bank, FlightDrill, FlightRecord, Progress, QRecord, Question } from './types'

export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35]
const DAY = 86_400_000
const RELEARN_MS = 10 * 60_000
export const PASS = 0.8
export const FLIGHT_WINDOW_DAYS = 30
/** The two mock checkrides of the top-1% bar (progress.checks keys). */
export const MOCK_KEYS = ['mock1-clean', 'mock2-clean']
const BEHIND_CAP = 30

export function emptyProgress(): Progress {
  return { v: 1, q: {}, flights: {}, checks: {}, checkrideOn: null }
}

/** Record one answer. Score 0..1 (mc: 0 or 1; oral: share of key points said). */
export function grade(rec: QRecord | undefined, score: number, now: number): QRecord {
  const s = Math.max(0, Math.min(1, Number.isFinite(score) ? score : 0))
  const box0 = rec?.box ?? 0
  // A pass before the question is due (a mock or weak-spots set) proves nothing new: it keeps its box,
  // so mastery really takes passes on separate days (day 0, then ≥ 1 day, then ≥ 3 more).
  const early = !!rec && now < rec.due
  const box = s >= PASS ? (early ? Math.max(1, box0) : Math.min(INTERVAL_DAYS.length - 1, box0 + 1)) : s >= 0.5 ? Math.max(1, box0) : 0
  // A partial answer holds its box but comes back tomorrow; a miss comes back in ten minutes.
  const due = s >= PASS ? now + INTERVAL_DAYS[box] * DAY : s >= 0.5 ? now + DAY : now + RELEARN_MS
  const hist = [{ s, at: now }, ...(rec?.hist ?? [])].slice(0, 8)
  return { box, due, hist }
}

export function isMastered(rec: QRecord | undefined): boolean {
  return !!rec && rec.box >= 3 && (rec.hist[0]?.s ?? 0) >= PASS
}

export type Status = 'new' | 'learning' | 'solid' | 'mastered'
export const STATUS_SCORE: Record<Status, number> = { new: 0, learning: 0.33, solid: 0.67, mastered: 1 }

export function qStatus(rec: QRecord | undefined): Status {
  if (!rec || rec.hist.length === 0) return 'new'
  if (isMastered(rec)) return 'mastered'
  return (rec.hist[0]?.s ?? 0) >= PASS ? 'solid' : 'learning'
}

const INDEX = new WeakMap<Bank[], { questions: Question[]; byEl: Map<string, Question[]> }>()
/** The bank's questions and element index, built once per bank array (every answer used to rebuild it). */
function indexOf(bank: Bank[]) {
  let hit = INDEX.get(bank)
  if (!hit) { const questions = bank.flatMap((b) => b.questions); hit = { questions, byEl: questionsByElement(questions) }; INDEX.set(bank, hit) }
  return hit
}

/** Index: element code → the questions that prove it (a task or parent code counts for every element it covers). */
export function questionsByElement(questions: Question[]): Map<string, Question[]> {
  const m = new Map<string, Question[]>()
  for (const q of questions) {
    const seen = new Set<string>()
    for (const c of q.codes) for (const e of coveredBy(c)) {
      if (seen.has(e)) continue
      seen.add(e)
      const list = m.get(e)
      if (list) list.push(q)
      else m.set(e, [q])
    }
  }
  return m
}

export function flightStatus(records: FlightRecord[] | undefined, now: number): Status {
  const recent = (records ?? []).filter((r) => now - r.at <= FLIGHT_WINDOW_DAYS * DAY).sort((a, b) => b.at - a.at)
  if (!records?.length) return 'new'
  // Two clean flights means two different days — saving the same flight twice is not two flights.
  const cleanDays = new Set(recent.filter((r) => r.within).map((r) => localDay(r.at)))
  if (recent[0]?.within && cleanDays.size >= 2 && recent.some((r) => r.within && r.tight)) return 'mastered'
  if (recent.some((r) => r.within)) return 'solid'
  return 'learning'
}

export function elementStatus(code: string, task: AcsTask, byEl: Map<string, Question[]>, p: Progress, now: number): Status {
  const el = task.elements.find((e) => e.code === code)
  if (!el) return 'new'
  if (!isOralElement(el, task)) return flightStatus(p.flights[task.code], now)
  const qs = byEl.get(code) ?? []
  if (qs.length === 0) return 'new'
  const st = qs.map((q) => qStatus(p.q[q.id]))
  if (st.every((s) => s === 'new')) return 'new'
  if (st.includes('learning')) return 'learning'
  if (qs.some((q, i) => q.level >= 2 && st[i] === 'mastered')) return 'mastered'
  return 'solid'
}

export interface TaskReadiness {
  task: AcsTask
  score: number
  oral: { mastered: number; total: number }
  flown: Status | null
  byElement: Record<string, Status>
}

export function taskReadiness(task: AcsTask, byEl: Map<string, Question[]>, p: Progress, now: number): TaskReadiness {
  const byElement: Record<string, Status> = {}
  let sum = 0, oralTotal = 0, oralMastered = 0
  for (const e of task.elements) {
    const s = elementStatus(e.code, task, byEl, p, now)
    byElement[e.code] = s
    sum += STATUS_SCORE[s]
    if (isOralElement(e, task)) { oralTotal++; if (s === 'mastered') oralMastered++ }
  }
  const flies = task.area !== 'I' && task.elements.some((e) => e.kind === 'S') && !['PA.XI.A', 'PA.IX.D'].includes(task.code)
  return {
    task,
    score: task.elements.length ? sum / task.elements.length : 0,
    oral: { mastered: oralMastered, total: oralTotal },
    flown: flies ? flightStatus(p.flights[task.code], now) : null,
    byElement,
  }
}

export interface Readiness {
  tasks: Record<string, TaskReadiness>
  stages: { key: string; title: string; score: number }[]
  overall: number
  top: TopBar
}

export interface TopBar {
  /** True only when every bar below is cleared. */
  reached: boolean
  oralElements: { done: number; total: number }
  scenarios: { done: number; total: number }
  flights: { done: number; total: number }
  /** Full mock checkrides (oral + flight) with no unsatisfactory task — self-reported after the debrief. */
  mocks: { done: number; total: number }
  paperwork: { done: number; total: number }
}

export function readiness(bank: Bank[], p: Progress, now: number, paperworkKeys: string[]): Readiness {
  const { questions, byEl } = indexOf(bank)
  const tasks: Record<string, TaskReadiness> = {}
  for (const t of ASEL_TASKS) tasks[t.code] = taskReadiness(t, byEl, p, now)

  const paperDone = paperworkKeys.filter((k) => p.checks[k]).length
  const stages = SEQUENCE.map((s) => {
    if (s.key === 'eligibility') return { key: s.key, title: s.title, score: paperworkKeys.length ? paperDone / paperworkKeys.length : 0 }
    const rs = s.tasks.map((c) => tasks[c]).filter(Boolean)
    return { key: s.key, title: s.title, score: rs.length ? rs.reduce((a, r) => a + r.score, 0) / rs.length : 0 }
  })

  let oralDone = 0, oralTotal = 0, flyDone = 0, flyTotal = 0
  for (const r of Object.values(tasks)) {
    oralDone += r.oral.mastered
    oralTotal += r.oral.total
    if (r.flown) { flyTotal++; if (r.flown === 'mastered') flyDone++ }
  }
  // A scenario mastered in every task: the examiner correlates every task, not every scenario in the bank.
  const scenTasks = new Set(questions.filter((q) => q.level === 3).flatMap((q) => q.codes.map((c) => taskOf(c)?.code).filter((c): c is string => !!c)))
  const scenMastered = new Set(questions.filter((q) => q.level === 3 && isMastered(p.q[q.id])).flatMap((q) => q.codes.map((c) => taskOf(c)?.code).filter((c): c is string => !!c)))
  const scenTotal = ASEL_TASKS.filter((t) => scenTasks.has(t.code)).length
  const scenDone = ASEL_TASKS.filter((t) => scenMastered.has(t.code)).length
  const top: TopBar = {
    oralElements: { done: oralDone, total: oralTotal },
    scenarios: { done: scenDone, total: scenTotal },
    flights: { done: flyDone, total: flyTotal },
    mocks: { done: MOCK_KEYS.filter((k) => p.checks[k]).length, total: MOCK_KEYS.length },
    paperwork: { done: paperDone, total: paperworkKeys.length },
    reached: false,
  }
  top.reached = oralDone === oralTotal && scenDone === scenTotal && flyDone === flyTotal && top.mocks.done === top.mocks.total && paperDone === paperworkKeys.length && oralTotal > 0
  // Weighted the way the day is: the oral and the flight carry it; paperwork is a gate.
  const w = { eligibility: 0.1, oral: 0.45, flight: 0.4, after: 0.05 } as Record<string, number>
  const overall = stages.reduce((a, s) => a + (w[s.key] ?? 0) * s.score, 0)
  return { tasks, stages, overall, top }
}

// ── What to study next ─────────────────────────────────────────────────────

export interface SessionOpts {
  /** Limit to one task ('PA.I.C') or one area ('PA.I'); omit for everything. */
  scope?: string
  size?: number
  /** 'mock' = a DPE-style oral walk; otherwise due reviews first, then new in checkride order. */
  mode?: 'study' | 'mock' | 'weak'
  seed?: number
  /** Task codes to take new questions from first (today's plan block). */
  focus?: string[]
  /** How many NEW questions at most (study mode); reviews fill the rest. */
  newCap?: number
  /** Keep only questions on these task codes (a plan day's "Study these"). */
  only?: string[]
}

function inScope(q: Question, scope?: string): boolean {
  if (!scope) return true
  // A task or parent-element code proves the elements under it, so an element scope takes those too.
  return q.codes.some((c) => c === scope || c.startsWith(scope + '.') || coveredBy(c).includes(scope))
}

function taskOrder(q: Question): number {
  return Math.min(...q.codes.map((c) => { const t = taskOf(c); return t ? sequenceIndex(t.code) : 999 }))
}

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296 }
}

/** The next batch of questions. Never returns the same question twice. */
export function nextSession(bank: Bank[], p: Progress, now: number, opts: SessionOpts = {}): Question[] {
  const size = Math.max(1, Math.min(200, opts.size ?? 12))
  const all = indexOf(bank).questions.filter((q) => inScope(q, opts.scope) && (!opts.only?.length || opts.only.some((t) => inScope(q, t))))
  // A mock re-run the same evening asks a different set; study order stays stable through the day.
  const rand = rng(opts.seed ?? (opts.mode === 'mock' ? Math.floor(now / 1000) : Math.floor(now / DAY)))

  if (opts.mode === 'mock') {
    // One question per oral task in order, weakest first within each task, then
    // a scenario from the flight tasks — the way an examiner walks the oral.
    const out: Question[] = []
    const oralTasks = SEQUENCE.find((s) => s.key === 'oral')!.tasks
    const flightTasks = SEQUENCE.find((s) => s.key === 'flight')!.tasks
    const pick = (pool: Question[]) => {
      const ranked = pool
        .filter((q) => !out.includes(q))
        .map((q) => ({ q, w: (isMastered(p.q[q.id]) ? 1 : 0) + rand() * 0.9 - (q.level === 3 ? 0.3 : 0) }))
        .sort((a, b) => a.w - b.w)
      return ranked[0]?.q
    }
    // A long mock (the full-oral button, ~40) walks Area I several times over, the way a real
    // 1.5–3 hour oral digs into each task; a short one asks one per task.
    const nFlight = size >= 30 ? 8 : 4
    const rounds = Math.max(1, Math.ceil((size - nFlight) / oralTasks.length))
    // Round by round, so a cut at the end drops the last round, never the last tasks (night, emergency equipment).
    for (let r = 0; r < rounds; r++) {
      for (const t of oralTasks) {
        const q = pick(all.filter((x) => x.kind === 'oral' && x.codes.some((c) => c.startsWith(t))))
        if (q) out.push(q)
      }
    }
    const oral = out.splice(0, Math.max(0, size - nFlight))
    // Then back into checkride order, as the examiner walks it.
    oral.sort((a, b) => taskOrder(a) - taskOrder(b))
    out.length = 0
    out.push(...oral)
    for (let i = 0; i < nFlight; i++) {
      const t = flightTasks[Math.floor(rand() * flightTasks.length)]
      const q = pick(all.filter((x) => x.codes.some((c) => c.startsWith(t))))
      if (q) out.push(q)
    }
    return out.slice(0, size)
  }

  if (opts.mode === 'weak') {
    return all
      .filter((q) => p.q[q.id] && !isMastered(p.q[q.id]))
      .sort((a, b) => (p.q[a.id]!.hist[0]?.s ?? 0) - (p.q[b.id]!.hist[0]?.s ?? 0) || taskOrder(a) - taskOrder(b))
      .slice(0, size)
  }

  const due = all
    .filter((q) => p.q[q.id] && p.q[q.id]!.due <= now)
    .sort((a, b) => p.q[a.id]!.due - p.q[b.id]!.due)
  // Mostly reviews when they are piling up, but always some new ground.
  let nNew = due.length >= size ? Math.ceil(size / 4) : size - due.length
  if (opts.newCap !== undefined) nNew = Math.min(nNew, Math.max(0, opts.newCap))
  const fresh = freshInOrder(all, bank, p, now, opts.focus ?? [], nNew)
  return [...due.slice(0, size - fresh.length), ...fresh].slice(0, size)
}

/** Oral elements not yet mastered and not already on their way (a level-2+ question passed and climbing). */
function openWork(bank: Bank[], p: Progress, now: number) {
  const { questions, byEl } = indexOf(bank)
  const open = new Set<string>()
  for (const t of ASEL_TASKS) for (const e of t.elements) {
    if (!isOralElement(e, t)) continue
    if (elementStatus(e.code, t, byEl, p, now) === 'mastered') continue
    const onTheWay = (byEl.get(e.code) ?? []).some((q) => q.level >= 2 && qStatus(p.q[q.id]) === 'solid')
    if (!onTheWay) open.add(e.code)
  }
  const scenOpen = new Set<string>()
  for (const t of ASEL_TASKS) {
    const scen = questions.filter((q) => q.level === 3 && q.codes.some((c) => taskOf(c)?.code === t.code))
    if (scen.length && !scen.some((q) => ['solid', 'mastered'].includes(qStatus(p.q[q.id])))) scenOpen.add(t.code)
  }
  return { open, scenOpen }
}

const LEVEL_RANK: Record<number, number> = { 2: 0, 3: 1, 1: 2 }

/**
 * New questions in the order that covers the most ground: questions that start an
 * element (or a task's scenario) nobody has started, today's focus tasks first,
 * then checkride order — greedily, so two picks never chase the same element.
 * Then the rest (recall questions, second proofs) in checkride order.
 */
function freshInOrder(pool: Question[], bank: Bank[], p: Progress, now: number, focus: string[], n: number): Question[] {
  if (n <= 0) return []
  const { open, scenOpen } = openWork(bank, p, now)
  const inFocus = (q: Question) => q.codes.some((c) => { const t = taskOf(c); return !!t && focus.includes(t.code) })
  const fresh = pool.filter((q) => !p.q[q.id])
    .sort((a, b) => Number(inFocus(b)) - Number(inFocus(a)) || taskOrder(a) - taskOrder(b) || LEVEL_RANK[a.level] - LEVEL_RANK[b.level])
  const out: Question[] = []
  const taken = new Set<string>()
  for (const q of fresh) {
    if (out.length >= n) break
    const els = q.level >= 2 ? q.codes.flatMap((c) => coveredBy(c)).filter((e) => open.has(e)) : []
    const tasks = q.level === 3 ? q.codes.map((c) => taskOf(c)?.code).filter((t): t is string => !!t && scenOpen.has(t)) : []
    if (!els.length && !tasks.length) continue
    out.push(q); taken.add(q.id)
    for (const e of els) open.delete(e)
    for (const t of tasks) scenOpen.delete(t)
  }
  for (const q of fresh) { if (out.length >= n) break; if (!taken.has(q.id)) out.push(q) }
  return out
}

/** How many new questions it takes to start every open element and task scenario (greedy cover). */
export function workLeft(bank: Bank[], p: Progress, now: number): number {
  const all = bank.flatMap((b) => b.questions)
  const { open, scenOpen } = openWork(bank, p, now)
  let n = 0
  for (const q of all.filter((x) => !p.q[x.id]).sort((a, b) => taskOrder(a) - taskOrder(b) || LEVEL_RANK[a.level] - LEVEL_RANK[b.level])) {
    if (!open.size && !scenOpen.size) break
    const els = q.level >= 2 ? q.codes.flatMap((c) => coveredBy(c)).filter((e) => open.has(e)) : []
    const tasks = q.level === 3 ? q.codes.map((c) => taskOf(c)?.code).filter((t): t is string => !!t && scenOpen.has(t)) : []
    if (!els.length && !tasks.length) continue
    n++
    for (const e of els) open.delete(e)
    for (const t of tasks) scenOpen.delete(t)
  }
  return n
}

/** Local calendar day (YYYY-MM-DD) of an epoch ms. */
export function localDay(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Answers given today, new questions started today, and the run of study days ending today (or yesterday). */
export function dayStats(p: Progress, now: number): { answeredToday: number; newToday: number; streak: number } {
  const today = localDay(now)
  let answeredToday = 0, newToday = 0
  const days = new Set<string>()
  for (const rec of Object.values(p.q)) {
    for (const h of rec.hist) { const d = localDay(h.at); days.add(d); if (d === today) answeredToday++ }
    // First seen today = every answer on record is today's (history keeps 8; a question met before today has an older one).
    if (rec.hist.length && rec.hist.every((h) => localDay(h.at) === today)) newToday++
  }
  let streak = 0
  const cur = new Date(now)
  if (!days.has(today)) cur.setDate(cur.getDate() - 1)
  while (days.has(localDay(cur.getTime()))) { streak++; cur.setDate(cur.getDate() - 1) }
  return { answeredToday, newToday, streak }
}

/** Questions due now, and new ones not yet seen — for the home screen. */
export function counts(bank: Bank[], p: Progress, now: number) {
  const all = bank.flatMap((b) => b.questions)
  return {
    total: all.length,
    due: all.filter((q) => p.q[q.id] && p.q[q.id]!.due <= now).length,
    fresh: all.filter((q) => !p.q[q.id]).length,
    mastered: all.filter((q) => isMastered(p.q[q.id])).length,
  }
}

/**
 * The pace to the checkride date: the new questions it takes to start every open
 * element and task scenario, spread over the days that still leave room to master
 * them (a question needs three passes: day 0, day 1, day 4 — so the last new ones
 * go in five days before the ride). Reviews come on top, about two per new one.
 */
export interface Pace { daysLeft: number; newPerDay: number; workLeft: number; answersPerDay: number; behind: boolean }
export function pace(bank: Bank[], p: Progress, now: number): Pace | null {
  if (!p.checkrideOn || !/^\d{4}-\d{2}-\d{2}$/.test(p.checkrideOn)) return null
  const ride = Date.parse(`${p.checkrideOn}T12:00:00Z`)
  if (!Number.isFinite(ride)) return null
  // Whole calendar days, so the number changes at midnight, not at noon.
  const daysLeft = Math.round((ride - Date.parse(`${localDay(now)}T12:00:00Z`)) / DAY)
  const left = workLeft(bank, p, now)
  const room = daysLeft - 5
  // The last day and the ride day are review only; behind schedule, new material is capped so a day stays doable.
  const newPerDay = left === 0 || daysLeft <= 1 ? 0 : room >= 1 ? Math.ceil(left / room) : Math.min(left, BEHIND_CAP)
  return { daysLeft, newPerDay, workLeft: left, answersPerDay: newPerDay * 3, behind: room < 1 && left > 0 }
}

/** The drill for a task, if the bank has one. */
export function drillFor(bank: Bank[], task: string): FlightDrill | null {
  for (const b of bank) for (const d of b.drills ?? []) if (d.task === task) return d
  return null
}

/** Score an oral answer from the key points ticked. */
export function oralScore(keyPoints: number, ticked: number): number {
  return keyPoints > 0 ? Math.max(0, Math.min(1, ticked / keyPoints)) : 0
}

/** Defensive read of stored progress (a device can hold anything). */
export function cleanProgress(input: unknown): Progress {
  const p = emptyProgress()
  if (!input || typeof input !== 'object') return p
  const o = input as Record<string, unknown>
  if (o.q && typeof o.q === 'object') {
    for (const [id, r] of Object.entries(o.q as Record<string, unknown>)) {
      if (!/^[a-z0-9-]{1,80}$/.test(id) || !r || typeof r !== 'object') continue
      const rr = r as Record<string, unknown>
      const box = Number(rr.box), due = Number(rr.due)
      const hist = Array.isArray(rr.hist)
        ? (rr.hist as unknown[]).slice(0, 8).flatMap((h) => {
            const hh = h as Record<string, unknown>
            const s = Number(hh?.s), at = Number(hh?.at)
            return Number.isFinite(s) && Number.isFinite(at) ? [{ s: Math.max(0, Math.min(1, s)), at }] : []
          })
        : []
      if (Number.isInteger(box) && box >= 0 && box <= 5 && Number.isFinite(due)) p.q[id] = { box, due, hist }
    }
  }
  if (o.flights && typeof o.flights === 'object') {
    for (const [task, list] of Object.entries(o.flights as Record<string, unknown>)) {
      if (!/^PA\.[IVX]+\.[A-Z]$/.test(task) || !Array.isArray(list)) continue
      p.flights[task] = (list as unknown[]).slice(0, 50).flatMap((r) => {
        const rr = r as Record<string, unknown>
        const at = Number(rr?.at)
        if (!Number.isFinite(at)) return []
        const slipped = Array.isArray(rr.slipped) ? (rr.slipped as unknown[]).filter((x): x is string => typeof x === 'string' && /^PA\.[IVX]+\.[A-Z]\.S\d+[a-z]?$/.test(x)).slice(0, 20) : undefined
        const note = typeof rr.note === 'string' ? rr.note.slice(0, 280) : undefined
        return [{ at, within: rr.within === true, ...(rr.within === true && rr.tight === true ? { tight: true } : {}), ...(slipped?.length ? { slipped } : {}), ...(note ? { note } : {}) }]
      })
    }
  }
  if (o.checks && typeof o.checks === 'object') {
    for (const [k, v] of Object.entries(o.checks as Record<string, unknown>)) if (/^[a-z0-9:-]{1,80}$/.test(k) && v === true) p.checks[k] = true
  }
  if (typeof o.checkrideOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.checkrideOn)) p.checkrideOn = o.checkrideOn
  if (o.notes && typeof o.notes === 'object') {
    const notes: Record<string, string> = {}
    for (const [id, v] of Object.entries(o.notes as Record<string, unknown>).slice(0, 2000)) {
      if (/^[a-z0-9-]{1,80}$/.test(id) && typeof v === 'string' && v.trim()) notes[id] = v.slice(0, 500)
    }
    if (Object.keys(notes).length) p.notes = notes
  }
  if (typeof o.planFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.planFrom)) p.planFrom = o.planFrom
  return p
}
