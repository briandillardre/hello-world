/**
 * The countdown plan (pure): from today to the checkride date, what to study,
 * what to fly, and which gates to clear, day by day. Built for a month, works
 * from 10 days to 90.
 *
 * Shape of a month (days are scaled to the time you actually have):
 *   Phase 1  Foundations   (first ~25%)  Area I regs, airworthiness, airspace, weather
 *   Phase 2  Build         (next ~25%)   the cross-country, performance, systems, human factors, night
 *   Phase 3  Correlate     (next ~25%)   every flight task's knowledge and risk, scenarios, a mock checkride
 *   Phase 4  Polish        (the rest)    mock orals, review only, final paperwork; the last day is light
 * Flights: about two a week, each built around a group of flight tasks, the
 * weakest groups first; one full mock checkride with the instructor at ~70%.
 */
import { SEQUENCE } from './acs'
import type { Readiness } from './engine'

export type PlanItemKind = 'study' | 'review' | 'mock' | 'flight' | 'gate' | 'rest'

export interface PlanItem {
  kind: PlanItemKind
  title: string
  /** What to do, one line. */
  detail?: string
  /** ACS task codes to study or fly, or a study scope. */
  tasks?: string[]
  /** Minutes, roughly. */
  minutes?: number
  /** Stable key so a tick can be stored. */
  key: string
}

export interface PlanDay {
  date: string // YYYY-MM-DD
  dayNum: number // 1-based
  phase: 1 | 2 | 3 | 4
  items: PlanItem[]
}

export const PHASES = [
  { n: 1, name: 'Foundations', blurb: 'The rules, the airplane’s paperwork, the airspace and the weather: what the oral opens with.' },
  { n: 2, name: 'Build', blurb: 'Plan the checkride cross-country and learn the airplane, performance and you.' },
  { n: 3, name: 'Correlate', blurb: 'Tie every maneuver to its why and its risks. Scenarios only. Fly a full mock checkride.' },
  { n: 4, name: 'Polish', blurb: 'Mock orals, review only, paperwork closed. Rest before the day.' },
] as const

/** Flight lesson profiles, each a group of ACS flight tasks flown together. */
export const FLIGHTS: { key: string; title: string; tasks: string[]; detail: string }[] = [
  { key: 'airwork', title: 'Airwork', detail: 'Steep turns, slow flight, power-off and power-on stalls, ground reference, emergency descent, simulated engine failure.', tasks: ['PA.V.A', 'PA.VII.A', 'PA.VII.B', 'PA.VII.C', 'PA.V.B', 'PA.IX.A', 'PA.IX.B'] },
  { key: 'pattern', title: 'Takeoffs & landings', detail: 'Normal, short-field and soft-field takeoffs and landings, forward slip, go-around, pattern work and radio.', tasks: ['PA.IV.A', 'PA.IV.B', 'PA.IV.C', 'PA.IV.D', 'PA.IV.E', 'PA.IV.F', 'PA.IV.M', 'PA.IV.N', 'PA.III.A', 'PA.III.B'] },
  { key: 'xc', title: 'Cross-country & hood', detail: 'Fly the checkride cross-country: pilotage, flight following, a diversion, lost procedure, hood work and unusual attitudes, a systems malfunction.', tasks: ['PA.VI.A', 'PA.VI.B', 'PA.VI.C', 'PA.VI.D', 'PA.VIII.A', 'PA.VIII.B', 'PA.VIII.C', 'PA.VIII.D', 'PA.VIII.E', 'PA.VIII.F', 'PA.IX.C'] },
  { key: 'mock', title: 'Mock checkride', detail: 'The instructor plays the examiner: full oral, then preflight to shutdown in checkride order. Debrief against the ACS.', tasks: SEQUENCE.find((s) => s.key === 'flight')!.tasks.concat('PA.XII.A') },
]

const ORAL_BLOCKS: string[][] = [
  ['PA.I.A'], ['PA.I.B'], ['PA.I.E'], ['PA.I.C'], ['PA.I.C'], // phase 1: regs, airworthiness, airspace, weather ×2
  ['PA.I.D'], ['PA.I.D'], ['PA.I.F'], ['PA.I.G'], ['PA.I.H'], ['PA.XI.A', 'PA.IX.D'], // phase 2
]
const FLIGHT_TASK_BLOCKS: string[][] = [
  ['PA.II.A', 'PA.II.B', 'PA.II.C', 'PA.II.D', 'PA.II.F'],
  ['PA.III.A', 'PA.III.B'],
  ['PA.IV.A', 'PA.IV.C', 'PA.IV.E'],
  ['PA.IV.B', 'PA.IV.D', 'PA.IV.F', 'PA.IV.M', 'PA.IV.N'],
  ['PA.V.A', 'PA.V.B'],
  ['PA.VI.A', 'PA.VI.B', 'PA.VI.C', 'PA.VI.D'],
  ['PA.VII.A', 'PA.VII.B', 'PA.VII.C', 'PA.VII.D'],
  ['PA.VIII.A', 'PA.VIII.B', 'PA.VIII.C', 'PA.VIII.D', 'PA.VIII.E', 'PA.VIII.F'],
  ['PA.IX.A', 'PA.IX.B', 'PA.IX.C'],
  ['PA.XII.A'],
]

const DAY = 86_400_000
const ymd = (ms: number) => new Date(ms).toISOString().slice(0, 10)
const at = (d: string) => Date.parse(`${d}T12:00:00Z`)

/** The weakest first, but never reorder away the checkride sequence entirely: ties keep the order. */
function weakestFirst<T extends { tasks: string[] }>(blocks: T[], rd: Readiness | null): T[] {
  if (!rd) return blocks
  const score = (b: T) => b.tasks.reduce((a, t) => a + (rd.tasks[t]?.score ?? 0), 0) / Math.max(1, b.tasks.length)
  return blocks.map((b, i) => ({ b, i, s: score(b) })).sort((x, y) => (x.s - y.s) || (x.i - y.i)).map((x) => x.b)
}

/**
 * Lay blocks across days so every block lands somewhere: with more days than
 * blocks a block spans several days; with fewer, a day takes several blocks.
 */
function spread(blocks: string[][], dayIdx: number[], i: number): string[] {
  const pos = dayIdx.indexOf(i)
  if (pos < 0 || !blocks.length) return []
  const n = dayIdx.length
  if (blocks.length <= n) return blocks[Math.min(blocks.length - 1, Math.floor((pos * blocks.length) / n))]
  const from = Math.floor((pos * blocks.length) / n), to = Math.floor(((pos + 1) * blocks.length) / n)
  return Array.from(new Set(blocks.slice(from, Math.max(from + 1, to)).flat()))
}

/**
 * Build the plan from today to the checkride. Returns [] when the date is
 * missing, in the past, or more than 120 days out.
 */
export function buildPlan(today: string, checkrideOn: string | null | undefined, rd: Readiness | null, opts: { flightsPerWeek?: number } = {}): PlanDay[] {
  if (!checkrideOn || !/^\d{4}-\d{2}-\d{2}$/.test(checkrideOn) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return []
  const total = Math.round((at(checkrideOn) - at(today)) / DAY) // days before the ride (the ride itself is day total+1)
  if (!(total >= 1 && total <= 120)) return []
  const perWeek = Math.max(1, Math.min(4, opts.flightsPerWeek ?? 2))
  const phaseOf = (i: number): 1 | 2 | 3 | 4 => {
    const f = i / total
    return f < 0.25 ? 1 : f < 0.5 ? 2 : f < 0.75 ? 3 : 4
  }

  // Which study block lands on which day: phase 1 & 2 walk the oral blocks,
  // phase 3 walks the flight-task blocks (weakest first), phase 4 is mocks + review.
  const p12 = Array.from({ length: total }, (_, i) => i).filter((i) => phaseOf(i) <= 2)
  const p3 = Array.from({ length: total }, (_, i) => i).filter((i) => phaseOf(i) === 3)
  const oralBlocks = ORAL_BLOCKS
  const flightBlocks = weakestFirst(FLIGHT_TASK_BLOCKS.map((tasks) => ({ tasks })), rd).map((b) => b.tasks)

  // Flights: spread perWeek per 7 days, never on day 0 or the last day before the ride.
  const flightDays = new Set<number>()
  const nFlights = Math.max(1, Math.round((total / 7) * perWeek))
  for (let k = 0; k < nFlights; k++) {
    const d = Math.min(total - 2, Math.max(1, Math.round(((k + 0.5) * total) / nFlights)))
    flightDays.add(d)
  }
  const mockDay = Math.max(1, Math.min(total - 3, Math.round(total * 0.7)))
  flightDays.add(mockDay)
  const fd = Array.from(flightDays).sort((a, b) => a - b)
  const others = weakestFirst(FLIGHTS.filter((f) => f.key !== 'mock'), rd)

  const days: PlanDay[] = []
  for (let i = 0; i < total; i++) {
    const date = ymd(at(today) + i * DAY)
    const phase = phaseOf(i)
    const items: PlanItem[] = []
    const last = i === total - 1

    if (last) {
      items.push({ kind: 'rest', key: `${date}:rest`, title: 'Light day', detail: 'One short review session, pack the bag, check the weather and NOTAMs, sleep 8 hours. No new material.', minutes: 20 })
    } else {
      items.push({ kind: 'review', key: `${date}:review`, title: 'Reviews due', detail: 'Everything the app has queued for today. Do these first.', minutes: phase === 4 ? 45 : 20 })
      if (phase <= 2) {
        const block = spread(oralBlocks, p12, i)
        items.push({ kind: 'study', key: `${date}:study`, title: 'New ground', tasks: block, detail: 'Read the primer, then the new questions in order. Say every oral answer out loud.', minutes: 45 })
      } else if (phase === 3) {
        const block = spread(flightBlocks, p3, i)
        items.push({ kind: 'study', key: `${date}:study`, title: 'Correlate', tasks: block, detail: 'Knowledge and risk for these maneuvers, then chair-fly each drill with the callouts.', minutes: 40 })
      } else {
        items.push({ kind: 'mock', key: `${date}:mock`, title: 'Mock oral', detail: 'An examiner-style oral in the app (14 questions), out loud. Time yourself, then run Weak spots.', minutes: 60 })
      }
      if (fd.includes(i)) {
        const idx = fd.indexOf(i)
        const f = i === mockDay ? FLIGHTS.find((x) => x.key === 'mock')! : others[idx % others.length]
        items.push({ kind: 'flight', key: `${date}:flight:${f.key}`, title: `Fly: ${f.title}`, detail: f.detail + ' Log each maneuver in the app afterwards.', tasks: f.tasks, minutes: f.key === 'mock' ? 240 : 150 })
      }
      if (i > 0 && i % 7 === 6 && phase < 4) {
        items.push({ kind: 'mock', key: `${date}:weekly-mock`, title: 'Weekly mock oral', detail: 'Fourteen examiner-style questions: one per oral task, then four flight scenarios.', minutes: 40 })
      }
    }
    days.push({ date, dayNum: i + 1, phase, items })
  }

  // Gates: the paperwork milestones, pinned to the day they must be done by.
  const gate = (dayIdx: number, key: string, title: string, detail: string) => {
    const d = days[Math.max(0, Math.min(days.length - 1, dayIdx))]
    d.items.unshift({ kind: 'gate', key: `${d.date}:gate:${key}`, title, detail })
  }
  gate(0, 'hours', 'Audit your hours with your instructor', 'Every §61.109(a) line totalled and tabbed. Anything short gets scheduled now, not in week 4.')
  gate(0, 'date', 'Hold the examiner date', 'Ask for the date in writing, plus a weather backup.')
  gate(Math.round(total * 0.35), 'knowledge-review', 'Knowledge-test review endorsement', 'Go over the missed areas on your test report with your instructor and get the §61.39 endorsement.')
  gate(mockDay, 'mock-debrief', 'Mock checkride debrief', 'Write down every item that was not to standard. Those become the next study sessions.')
  gate(Math.min(total - 2, mockDay + 2), 'endorse-iacra', 'Endorsements and IACRA', 'Practical-test endorsement (3 hours of prep in the last 2 calendar months), §61.105/107 endorsements, IACRA signed by your instructor.')
  gate(total - 2, 'airplane', 'Airplane logbooks tabbed', 'Annual, 100-hour, transponder, ELT, ADs. Book the airplane for the whole day.')
  gate(total - 1, 'bag', 'Bag packed', 'ID, medical, student certificate, logbook, test report, POH, charts or EFB, the planned cross-country, fee.')
  return days
}

/** The phase and progress the home screen shows. */
export function planStatus(days: PlanDay[], today: string): { day: PlanDay | null; daysLeft: number; phase: number } {
  const day = days.find((d) => d.date === today) ?? null
  const lastDay = days.at(-1)
  const daysLeft = lastDay ? Math.round((at(lastDay.date) - at(today)) / DAY) + 1 : 0
  return { day, daysLeft, phase: day?.phase ?? (daysLeft <= 0 ? 4 : 1) }
}
