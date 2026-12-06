/**
 * The checkride engine (pure): spaced review, mastery per ACS element, readiness
 * per task / area / stage, the "top 1%" bar, and what to study next.
 *
 * Rules, in plain words:
 *  - A question climbs one box when you get it (score ≥ 0.8), holds when you get
 *    part of it, and drops to box 0 when you miss it. Box n is due again after
 *    INTERVAL_DAYS[n]. Box ≥ 3 with the last answer right = mastered.
 *  - An ACS knowledge or risk element is mastered when every question that
 *    proves it is mastered and at least one of them is level 2 or 3.
 *  - A flight task's skill elements are mastered by flying: two logged
 *    attempts within the standards in the last 30 days, the latest one clean.
 *  - Top 1% = every oral element mastered, every scenario (level 3) question
 *    mastered, every flown task mastered, and the paperwork done.
 */
import { ASEL_TASKS, SEQUENCE, coveredBy, isOralElement, sequenceIndex, taskOf, type AcsTask } from './acs'
import type { Bank, FlightDrill, FlightRecord, Progress, QRecord, Question } from './types'

export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35]
const DAY = 86_400_000
const RELEARN_MS = 10 * 60_000
export const PASS = 0.8
export const FLIGHT_WINDOW_DAYS = 30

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

function qStatus(rec: QRecord | undefined): Status {
  if (!rec || rec.hist.length === 0) return 'new'
  if (isMastered(rec)) return 'mastered'
  return (rec.hist[0]?.s ?? 0) >= PASS ? 'solid' : 'learning'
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
  const cleanDays = new Set(recent.filter((r) => r.within).map((r) => Math.floor(r.at / DAY)))
  if (recent[0]?.within && cleanDays.size >= 2) return 'mastered'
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
  if (st.every((s) => s === 'mastered') && qs.some((q) => q.level >= 2)) return 'mastered'
  if (st.every((s) => s === 'mastered' || s === 'solid')) return 'solid'
  return 'learning'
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
  paperwork: { done: number; total: number }
}

export function readiness(bank: Bank[], p: Progress, now: number, paperworkKeys: string[]): Readiness {
  const questions = bank.flatMap((b) => b.questions)
  const byEl = questionsByElement(questions)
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
  const scen = questions.filter((q) => q.level === 3)
  const scenDone = scen.filter((q) => isMastered(p.q[q.id])).length
  const top: TopBar = {
    oralElements: { done: oralDone, total: oralTotal },
    scenarios: { done: scenDone, total: scen.length },
    flights: { done: flyDone, total: flyTotal },
    paperwork: { done: paperDone, total: paperworkKeys.length },
    reached: false,
  }
  top.reached = oralDone === oralTotal && scenDone === scen.length && flyDone === flyTotal && paperDone === paperworkKeys.length && oralTotal > 0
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
  const size = Math.max(1, Math.min(40, opts.size ?? 12))
  const all = bank.flatMap((b) => b.questions).filter((q) => inScope(q, opts.scope))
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
    for (const t of oralTasks) {
      const q = pick(all.filter((x) => x.kind === 'oral' && x.codes.some((c) => c.startsWith(t))))
      if (q) out.push(q)
    }
    for (let i = 0; i < 4; i++) {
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
  const fresh = all
    .filter((q) => !p.q[q.id])
    .sort((a, b) => taskOrder(a) - taskOrder(b) || a.level - b.level)
  // Mostly reviews when they are piling up, but always some new ground.
  const nNew = due.length >= size ? Math.ceil(size / 4) : size - due.length
  return [...due.slice(0, size - Math.min(nNew, fresh.length)), ...fresh.slice(0, nNew)].slice(0, size)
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
 * The pace to the checkride date: questions not yet mastered spread over the
 * days left, with the last two days kept for review only.
 */
export function pace(bank: Bank[], p: Progress, now: number): { daysLeft: number; perDay: number } | null {
  if (!p.checkrideOn || !/^\d{4}-\d{2}-\d{2}$/.test(p.checkrideOn)) return null
  const day = Date.parse(`${p.checkrideOn}T12:00:00`)
  if (!Number.isFinite(day)) return null
  const daysLeft = Math.ceil((day - now) / DAY)
  const left = bank.flatMap((b) => b.questions).filter((q) => !isMastered(p.q[q.id])).length
  const studyDays = Math.max(1, daysLeft - 2)
  return { daysLeft, perDay: daysLeft <= 0 ? 0 : Math.ceil(left / studyDays) }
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
        return [{ at, within: rr.within === true, ...(slipped?.length ? { slipped } : {}), ...(note ? { note } : {}) }]
      })
    }
  }
  if (o.checks && typeof o.checks === 'object') {
    for (const [k, v] of Object.entries(o.checks as Record<string, unknown>)) if (/^[a-z0-9:-]{1,80}$/.test(k) && v === true) p.checks[k] = true
  }
  if (typeof o.checkrideOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.checkrideOn)) p.checkrideOn = o.checkrideOn
  if (typeof o.planFrom === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.planFrom)) p.planFrom = o.planFrom
  return p
}
