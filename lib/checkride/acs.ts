/**
 * The Private Pilot Airplane ACS as data (pure). `acs-data.json` is extracted
 * from the FAA's own PDF by scripts/checkride/extract-acs.py — re-run it when
 * a new edition is published and the harness names every question it orphans.
 *
 * Also: the checkride SEQUENCE — the order the day actually runs (eligibility,
 * the oral, then the flight in the order examiners usually fly it), which is
 * the order the app teaches in.
 */
import data from './acs-data.json'

export type AcsClass = 'ASEL' | 'AMEL' | 'ASES' | 'AMES'
export type ElementKind = 'K' | 'R' | 'S'

export interface AcsElement {
  code: string
  kind: ElementKind
  n: number
  sub: string | null
  text: string
}

export interface AcsTask {
  /** 'PA.I.A' */
  code: string
  area: string
  areaTitle: string
  letter: string
  title: string
  classes: AcsClass[]
  references: string
  objective: string
  notes: string[]
  elements: AcsElement[]
}

export interface AcsArea {
  roman: string
  num: number
  title: string
  tasks: AcsTask[]
}

interface RawData {
  edition: string
  source: string
  areas: { roman: string; num: number; title: string; tasks: Omit<AcsTask, 'code' | 'area' | 'areaTitle'>[] }[]
}

const raw = data as unknown as RawData

export const ACS_EDITION: string = raw.edition
export const ACS_SOURCE: string = raw.source

/** Every area and task in the ACS, all classes. */
export const ALL_AREAS: AcsArea[] = raw.areas.map((a) => ({
  roman: a.roman,
  num: a.num,
  title: a.title,
  tasks: a.tasks.map((t) => ({ ...t, code: `PA.${a.roman}.${t.letter}`, area: a.roman, areaTitle: a.title, classes: t.classes as AcsClass[] })),
}))

/** The areas and tasks for one class rating (default: airplane single-engine land). */
export function areasFor(cls: AcsClass = 'ASEL'): AcsArea[] {
  return ALL_AREAS.map((a) => ({ ...a, tasks: a.tasks.filter((t) => t.classes.includes(cls)) })).filter((a) => a.tasks.length > 0)
}

export const ASEL_AREAS = areasFor('ASEL')
export const ASEL_TASKS: AcsTask[] = ASEL_AREAS.flatMap((a) => a.tasks)

const taskByCode = new Map(ALL_AREAS.flatMap((a) => a.tasks).map((t) => [t.code, t]))
const elementByCode = new Map(ALL_AREAS.flatMap((a) => a.tasks).flatMap((t) => t.elements.map((e) => [e.code, { el: e, task: t }] as const)))

export function taskOf(code: string): AcsTask | null {
  const m = /^PA\.[IVX]+\.[A-Z]/.exec(code)
  return m ? taskByCode.get(m[0]) ?? null : null
}

export function element(code: string): AcsElement | null {
  return elementByCode.get(code)?.el ?? null
}

/** A code is valid when it names an ACS task or element. */
export function isCode(code: string): boolean {
  return taskByCode.has(code) || elementByCode.has(code)
}

/**
 * The elements a code covers: a task code covers every element of the task;
 * a parent element ('PA.I.B.K1') covers its lettered sub-elements too.
 */
export function coveredBy(code: string): string[] {
  const t = taskByCode.get(code)
  if (t) return t.elements.map((e) => e.code)
  if (!elementByCode.has(code)) return []
  const own = elementByCode.get(code)!
  const kids = own.task.elements.filter((e) => e.sub && e.code.startsWith(code) && e.code.length === code.length + 1)
  return [code, ...kids.map((e) => e.code)]
}

/** Area I is the oral; everywhere else, K and R elements are asked on the ground and S elements are flown. */
export function isOralElement(e: AcsElement, task: AcsTask): boolean {
  return task.area === 'I' || e.kind !== 'S'
}

/** The ACS's own skill lines for a flight task — the tolerances graded in the airplane. */
export function standardsOf(task: AcsTask): AcsElement[] {
  return task.elements.filter((e) => e.kind === 'S')
}

/** Pulls the numeric tolerances out of a skill line, e.g. '±100 feet', '+10/-0 knots', '45°'. */
export function tolerances(text: string): string[] {
  const out = text.match(/(?:[±+]\s?\d+(?:\/[-−]\d+)?\s*(?:feet|knots|°|degrees)|\d+°\s*(?:±\s?\d+°)?|within \d+ feet[^,.;]*|\d+ feet beyond[^,.;]*)/gi)
  return out ? Array.from(new Set(out.map((s) => s.replace(/\s+/g, ' ').trim()))) : []
}

// ── The checkride sequence ────────────────────────────────────────────────

export type StageKey = 'eligibility' | 'oral' | 'flight' | 'after'

export interface Stage {
  key: StageKey
  title: string
  blurb: string
  /** ACS task codes in the order they come up. */
  tasks: string[]
}

/**
 * The order the day usually runs. Examiners plan their own sequence, so this
 * is the common shape, not a rule: a scenario cross-country takes you out of
 * the pattern, hood work and airwork happen en route, and landings close it.
 */
export const SEQUENCE: Stage[] = [
  {
    key: 'eligibility',
    title: 'Eligibility & paperwork',
    blurb: 'Before the examiner starts the clock: hours, endorsements, IACRA, the airplane’s logbooks.',
    tasks: [],
  },
  {
    key: 'oral',
    title: 'The oral',
    blurb: 'Area I in order, usually woven around the cross-country you planned. Knowledge and risk elements from the flight tasks come up here too. The ground portion is passed before the flight starts.',
    tasks: ['PA.I.A', 'PA.I.B', 'PA.I.C', 'PA.I.D', 'PA.I.E', 'PA.I.F', 'PA.I.G', 'PA.I.H', 'PA.XI.A', 'PA.IX.D'],
  },
  {
    key: 'flight',
    title: 'The flight',
    blurb: 'Preflight to shutdown, in the order examiners commonly fly it: one departure, the cross-country with hood work and a diversion, airwork and emergencies, then the landings back in the pattern.',
    tasks: [
      'PA.II.A', 'PA.II.B', 'PA.II.C', 'PA.II.D', 'PA.II.F',
      'PA.III.A', 'PA.IV.E', 'PA.III.B',
      'PA.VI.A', 'PA.VI.B',
      'PA.VIII.A', 'PA.VIII.B', 'PA.VIII.C', 'PA.VIII.D', 'PA.VIII.E', 'PA.VIII.F',
      'PA.VI.C', 'PA.VI.D',
      'PA.VII.A', 'PA.VII.B', 'PA.VII.C', 'PA.VII.D',
      'PA.V.A', 'PA.IX.A', 'PA.IX.C', 'PA.IX.B', 'PA.V.B',
      'PA.IV.D', 'PA.IV.C', 'PA.IV.F', 'PA.IV.A', 'PA.IV.M', 'PA.IV.N', 'PA.IV.B',
    ],
  },
  {
    key: 'after',
    title: 'After landing',
    blurb: 'Parking, securing, and the debrief.',
    tasks: ['PA.XII.A'],
  },
]

/** Position of a task in the checkride sequence (oral first) — the teaching order. */
export function sequenceIndex(taskCode: string): number {
  let i = 0
  for (const s of SEQUENCE) for (const t of s.tasks) { if (t === taskCode) return i; i++ }
  return 999
}
