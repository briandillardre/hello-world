/**
 * Checkride prep — the shapes every part of the module shares (Dec 6 2026).
 *
 * The module is self-contained on purpose: `lib/checkride/*` imports nothing
 * from the rest of HammerTrack, progress lives on the device, and the page at
 * /checkride wraps it — so it can be lifted into its own app (the Brain Ball
 * pattern: one route, its own Capacitor shell later) without untangling it.
 */

/** A citation the reader can open. URLs are built by `refUrl` in refs.ts. */
export type Ref =
  | { k: 'cfr'; s: string }            // 14 CFR section, e.g. '61.113' or '91.155(a)' — links to eCFR (always current)
  | { k: 'cfrPart'; p: string }        // a whole part, e.g. '91'
  | { k: 'aim'; p: string }            // AIM paragraph, e.g. '3-2-4' — links to faa.gov AIM HTML at that paragraph
  | { k: 'hb'; id: HandbookId; ch?: string } // FAA handbook (+ chapter words, shown, not linked)
  | { k: 'ac'; id: string }            // advisory circular number, e.g. '61-67' or '91-92'
  | { k: 'ntsb'; s: string }           // 49 CFR part 830 section, e.g. '830.5'
  | { k: 'acs'; code: string }         // another ACS element or task, e.g. 'PA.I.B.K3' or 'PA.V.A'
  | { k: 'poh' }                       // the airplane's POH/AFM — the only source for airplane numbers
  | { k: 'cs' }                        // Chart Supplement
  | { k: 'pcg' }                       // Pilot/Controller Glossary

export type HandbookId =
  | 'FAA-H-8083-25' // Pilot's Handbook of Aeronautical Knowledge
  | 'FAA-H-8083-3'  // Airplane Flying Handbook
  | 'FAA-H-8083-2'  // Risk Management Handbook
  | 'FAA-H-8083-28' // Aviation Weather Handbook
  | 'FAA-H-8083-15' // Instrument Flying Handbook
  | 'FAA-H-8083-1'  // Weight & Balance Handbook

/**
 * Bloom-ish depth, the way DPEs push in an oral:
 * 1 = recall (what is it), 2 = understand (why / how), 3 = correlate
 * (apply it to a scenario, tie two areas together). A top-1% applicant
 * answers level 3 without being led there.
 */
export type Level = 1 | 2 | 3

interface QBase {
  /** Stable, unique, kebab-case — progress is keyed on it. Never reuse or rename one. */
  id: string
  /**
   * ACS element codes this question proves, e.g. ['PA.I.A.K2']. Task codes
   * ('PA.I.A') are allowed for whole-task scenarios. Roadmap questions that sit
   * outside the ACS (student pilot solo rules, endorsements, currency) use the
   * roadmap node: 'RM.student', 'RM.end-complex'.
   */
  codes: string[]
  level: Level
  refs: Ref[]
  /** True when the right answer depends on the airplane's own POH (speeds, limits, systems). */
  poh?: boolean
}

/** Multiple choice — fast recall and the classic traps. */
export interface McQuestion extends QBase {
  kind: 'mc'
  q: string
  choices: string[]
  answer: number
  /** Why the answer is right AND why the tempting wrong one is wrong. */
  why: string
}

/**
 * Oral — the DPE asks, you answer out loud, then check yourself against the
 * points a top-1% answer hits. `setup` makes it a scenario.
 */
export interface OralQuestion extends QBase {
  kind: 'oral'
  setup?: string
  q: string
  /** The model answer in plain words, the way you'd say it to the examiner. */
  answer: string
  /** 2–6 checkable points; self-graded by ticking the ones you actually said. */
  keyPoints: string[]
  /** What the DPE asks next when the answer is good — the correlation chain. */
  followUps?: string[]
}

export type Question = McQuestion | OralQuestion

/** How to fly one ACS flight task to the top of the standard. */
export interface FlightDrill {
  /** ACS task code, e.g. 'PA.V.A'. The tolerances come from the ACS skill elements themselves. */
  task: string
  /** Ordered steps from setup to completion, with the callouts you say out loud. */
  steps: string[]
  /** Errors examiners see most, phrased as what to do instead. */
  traps: string[]
  /** What a polished applicant does that an average one doesn't. */
  polish: string[]
  /** True when the numbers to fly come from the POH (they always do for speeds). */
  poh?: boolean
  refs: Ref[]
}

/** The "understanding" for a task: the few ideas everything else hangs on. */
export interface Primer {
  /** ACS task code ('PA.I.C') or roadmap node ('RM.student'). */
  task: string
  /** 3–7 short ideas, each a sentence a top applicant could teach. */
  ideas: string[]
  /** What applicants commonly get wrong, phrased as the correct idea. */
  misconceptions?: string[]
  refs: Ref[]
}

/** One bank file's export. */
export interface Bank {
  name: string
  questions: Question[]
  drills?: FlightDrill[]
  primers?: Primer[]
}

// ── The roadmap: every certificate, rating and endorsement, with its gates ──

export type GateKind =
  | 'age' | 'language' | 'medical' | 'hours' | 'training'
  | 'endorsement' | 'knowledge' | 'practical' | 'certificate' | 'currency'

/** One thing that must be true before the next step. */
export interface Gate {
  kind: GateKind
  /** One line, plain English, e.g. '40 hours total flight time'. */
  text: string
  /** The break-down, one line each, e.g. the parts of the 40 hours. */
  detail?: string[]
  refs: Ref[]
}

export type NodeKind = 'certificate' | 'rating' | 'endorsement' | 'keep'
/** The lane on the map: the main ladder, add-on endorsements, teaching, staying legal, other paths in. */
export type Track = 'core' | 'endorsement' | 'instructor' | 'keep' | 'alt'

export interface RoadNode {
  /** kebab-case, e.g. 'student', 'private-asel', 'end-complex'. Questions tag it as 'RM.<id>'. */
  id: string
  kind: NodeKind
  track: Track
  title: string
  /** ≤ 14 characters for the map tile. */
  short: string
  /** Node ids that must come first. */
  requires: string[]
  /** What it lets you do, in a sentence or two. */
  summary: string
  /** In order: eligibility → training and hours → endorsements → knowledge test → checkride. */
  gates: Gate[]
  limits?: string[]
  /** The standard the checkride is graded against, when there is one. */
  acs?: { name: string; url: string }
  /** 'deep' = the full study module exists in this app. */
  prep?: 'deep' | 'soon'
  /** A realistic range, clearly not a requirement, e.g. '60–75 hours nationally'. */
  typical?: string
}

/** The learner's progress — everything the device stores. */
export interface Progress {
  v: 1
  /** Per question: the last results, newest first, and the review box. */
  q: Record<string, QRecord>
  /** Per flight task: self-logged attempts after real flights. */
  flights: Record<string, FlightRecord[]>
  /** Paperwork / professionalism checklist ticks. */
  checks: Record<string, boolean>
  /** The learner's own note per question id (≤ 500 characters). */
  notes?: Record<string, string>
  /** Optional checkride date (YYYY-MM-DD) to pace the plan. */
  checkrideOn?: string | null
  /** The day the plan was laid out (YYYY-MM-DD) — set with the date, so day 1 stays day 1. */
  planFrom?: string | null
}

export interface QRecord {
  /** Leitner box 0–5: 0 = missed / new, 5 = long-term. */
  box: number
  /** Epoch ms when it is next due. */
  due: number
  /** Newest first, ≤ 8: score 0..1 and when. */
  hist: { s: number; at: number }[]
}

export interface FlightRecord {
  at: number
  /** Within the ACS standards for the whole task? */
  within: boolean
  /** Within HALF the ACS tolerances (e.g. ±50 ft on steep turns) — the top-1% margin. */
  tight?: boolean
  /** Which skill elements slipped, e.g. ['PA.V.A.S5']. */
  slipped?: string[]
  note?: string
}
