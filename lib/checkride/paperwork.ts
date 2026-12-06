/**
 * The day-of gate (pure data): eligibility, endorsements and the things that
 * make an examiner relax in the first five minutes. Keys are stored on the
 * device — never rename one; add new items with new keys.
 *
 * Sources, checked Dec 6 2026: 14 CFR 61.39, 61.43, 61.49, 61.103–61.109
 * (eCFR as of 2026-12-03); AC 61-65K appendix A (endorsement numbers A.1,
 * A.2, A.36, A.37 …); the Private Pilot ACS (FAA-S-ACS-6C) appendices 1–3;
 * and FAA Order 8900.2C, the designee handbook — what an examiner verifies
 * before the test starts (identity, eligibility, the logbook, the airplane's
 * records and documents).
 */
import type { Ref } from './types'

export interface PaperItem {
  key: string
  group: 'eligibility' | 'endorsements' | 'airplane' | 'professional'
  text: string
  /** Why it matters, one line. */
  why?: string
  refs: Ref[]
}

const AC6165: Ref = { k: 'ac', id: '61-65' }

export const PAPERWORK: PaperItem[] = [
  // ── Eligibility: what the examiner verifies before the test begins ──
  { key: 'age-english', group: 'eligibility', text: 'At least 17, and able to read, speak, write and understand English',
    why: 'The examiner judges your English before starting and will not begin the test if it is in doubt.',
    refs: [{ k: 'cfr', s: '61.103' }, { k: 'ac', id: '60-28' }] },
  { key: 'id-student-cert', group: 'eligibility', text: 'Government photo ID with exactly the name on your IACRA application, and your original student pilot certificate',
    why: 'Identity is checked first, against the 8710-1. The plastic student certificate doesn’t expire, but a lost one has to be replaced before the ride.',
    refs: [{ k: 'cfr', s: '61.3' }, { k: 'cfr', s: '61.103(j)' }, { k: 'cfr', s: '61.29' }] },
  { key: 'medical', group: 'eligibility', text: 'Third-class (or higher) medical valid on test day — or BasicMed: course within 24 calendar months, exam within 48 months, U.S. driver’s license',
    why: 'You are pilot in command; the examiner is not. A third class lasts 60 calendar months if you were under 40 at the exam, 24 if 40 or older. BasicMed also needs a medical held at some point after July 14, 2006. Bring any SODA or special-issuance letter.',
    refs: [{ k: 'cfr', s: '61.39(a)(4)' }, { k: 'cfr', s: '61.23' }, { k: 'cfrPart', p: '68' }, { k: 'cfr', s: '61.47' }] },
  { key: 'knowledge-report', group: 'eligibility', text: 'Original knowledge test report, passed within the 24 calendar months before the month you finish the practical',
    why: 'Counted by month: a test passed in March is good to the end of March two years later. A ride in January needs a test passed in January two years earlier or later.',
    refs: [{ k: 'cfr', s: '61.39(a)(1)' }, { k: 'cfr', s: '61.103(e)' }] },
  { key: 'hours-61-109', group: 'eligibility', text: 'Every §61.109(a) line totalled and tabbed: 40 hours total, 20 dual, 10 solo, and each line below',
    why: 'The examiner checks each line against the rule, and your 8710-1 totals against the logbook, before anything else.',
    refs: [{ k: 'cfr', s: '61.109' }] },
  { key: 'hours-dual-lines', group: 'eligibility', text: 'Dual: 3 h cross-country, 3 h night (a night cross-country over 100 NM total, and 10 night takeoffs and 10 full-stop landings, each with a pattern), 3 h by instruments',
    why: 'A cross-country counts for the private only if it lands more than 50 NM straight-line from where it started. A night “cross-country” that never did is a common gap.',
    refs: [{ k: 'cfr', s: '61.109(a)(1)' }, { k: 'cfr', s: '61.109(a)(2)' }, { k: 'cfr', s: '61.109(a)(3)' }, { k: 'cfr', s: '61.1' }] },
  { key: 'hours-solo-lines', group: 'eligibility', text: 'Solo: 10 h, 5 of them cross-country; one solo cross-country of 150 NM total with full-stop landings at three points and one leg over 50 NM; 3 solo full-stop takeoffs and landings at a towered airport',
    why: 'Tab the long solo cross-country with its leg distances written in the remarks.',
    refs: [{ k: 'cfr', s: '61.109(a)(5)' }] },
  { key: 'hours-prep-window', group: 'eligibility', text: '3 hours of practical-test prep with your instructor, inside the 2 calendar months before the month of the ride — aim for within 60 days of the ride',
    why: 'The rule counts calendar months; some examiners still count 60 days. Inside 60 days satisfies both, and leaves room if weather moves the date.',
    refs: [{ k: 'cfr', s: '61.109(a)(4)' }, { k: 'cfr', s: '61.39(a)(6)' }] },
  { key: 'hours-signed', group: 'eligibility', text: 'Every dual entry says what was trained and carries your instructor’s signature, certificate number and expiration or recent-experience date',
    why: 'An unsigned or blank dual entry doesn’t count toward §61.109. Fix it with your instructor now, not at the examiner’s table.',
    refs: [{ k: 'cfr', s: '61.51(h)' }, { k: 'cfr', s: '61.189' }] },
  { key: 'sim-credit', group: 'eligibility', text: 'No simulator time counted toward the hours — or, if it is, it’s inside the allowed credit, logged with an instructor, and you have the device’s letter of authorization',
    why: 'The ACS tells the examiner to ask for an aviation training device’s LOA when its time is credited.',
    refs: [{ k: 'cfr', s: '61.109(k)' }, { k: 'cfr', s: '61.4' }] },
  { key: 'iacra', group: 'eligibility', text: 'IACRA: 8710-1 complete (name as on your ID, Section III hours matching the logbook, the knowledge test’s exam ID), instructor’s recommendation signed, your login tested',
    why: 'You sign the application in front of the examiner with your own login; a forgotten password stalls the morning.',
    refs: [{ k: 'cfr', s: '61.39(a)(7)' }, { k: 'cfr', s: '61.13' }] },
  { key: 'expiry-scan', group: 'eligibility', text: 'Nothing lapses before the ride or the backup date: knowledge test, medical, 90-day solo endorsement, the airplane’s annual, 100-hour, transponder, ELT, registration',
    why: 'Check it on day one of the plan, not the night before. A weather slip moves the date and can carry one of these past its end.',
    refs: [{ k: 'cfr', s: '61.39' }, { k: 'cfr', s: '61.87(p)' }, { k: 'cfr', s: '91.409' }] },

  // ── Endorsements, by their AC 61-65 numbers ──
  { key: 'end-practical', group: 'endorsements', text: 'A.1 — trained within the 2 calendar months before the month of the test, and prepared for it (§61.39(a)(6)(i)–(ii))',
    why: 'Your instructor also signs the recommendation in IACRA. If the ride slips out of that window, get a fresh endorsement.',
    refs: [{ k: 'cfr', s: '61.39(a)(6)' }, AC6165] },
  { key: 'end-knowledge-review', group: 'endorsements', text: 'A.2 — the knowledge test’s missed areas reviewed: every ACS code on your test report (§61.39(a)(6)(iii))',
    why: 'Only skipped with a 100% score. It can go in the logbook or at the bottom of the test report.',
    refs: [{ k: 'cfr', s: '61.39(a)(6)' }, AC6165] },
  { key: 'end-105-107', group: 'endorsements', text: 'A.36 — knowledge test (§61.103(d), §61.105), and A.37 — flight proficiency and practical test (§61.103(f), §61.107(b), §61.109)',
    why: 'A.37 comes in addition to A.1 and A.2. If your knowledge-test endorsement came from a home-study course, bring that signed page.',
    refs: [{ k: 'cfr', s: '61.103' }, { k: 'cfr', s: '61.105' }, { k: 'cfr', s: '61.107' }, AC6165] },
  { key: 'end-solo-current', group: 'endorsements', text: 'Solo endorsement current on test day: signed within the last 90 days, for the make and model you are testing in',
    why: 'You act as pilot in command; the examiner does not, unless agreed. Most examiners won’t start with a lapsed or wrong-model solo endorsement.',
    refs: [{ k: 'cfr', s: '61.87(n)' }, { k: 'cfr', s: '61.87(p)' }, { k: 'cfr', s: '61.47' }, AC6165] },
  { key: 'end-solo', group: 'endorsements', text: 'The student trail: A.3 pre-solo knowledge, A.4 pre-solo flight, A.6 solo (A.7 renewals), A.9 solo cross-country, and an A.10 for every solo cross-country',
    why: 'Examiners look for a dated A.10 behind each solo cross-country you logged. Add A.5 (night solo), A.8 or A.11 (nearby airports) and A.12/A.13 (Class B) for any of those you flew.',
    refs: [{ k: 'cfr', s: '61.87' }, { k: 'cfr', s: '61.93' }, { k: 'cfr', s: '61.95' }, AC6165] },
  { key: 'end-tsa', group: 'endorsements', text: 'A.14 — U.S. citizenship verified for TSA (or, if not a U.S. citizen, your TSA flight-training approval)',
    why: 'Required before flight training began; examiners commonly look for it.',
    refs: [AC6165] },
  { key: 'end-format', group: 'endorsements', text: 'Each endorsement legible and complete: date, instructor’s signature, certificate number, expiration or recent-experience date, and every blank (make and model, airports) filled',
    why: 'Read each one against AC 61-65’s wording. A blank “[M/M]” or a missing date gets fixed now.',
    refs: [AC6165, { k: 'cfr', s: '61.189' }] },

  // ── The airplane ──
  { key: 'aircraft-docs', group: 'airplane', text: 'In the airplane: airworthiness certificate displayed, registration not past its expiration date, the POH/AFM with this airplane’s current weight and balance and equipment list, the placards',
    why: 'You’ll be asked to find each one. An FCC station license matters only for flights outside the U.S.',
    refs: [{ k: 'cfr', s: '91.203' }, { k: 'cfr', s: '91.9' }, { k: 'cfr', s: '47.40' }, { k: 'acs', code: 'PA.I.B.S1' }] },
  { key: 'aircraft-logs', group: 'airplane', text: 'Airplane logbooks tabbed: annual (12 calendar months), 100-hour if used for hire or instruction, transponder (24), ELT inspection (12) and battery date, AD record with recurring ADs',
    why: 'You will be asked to show each one and say why the airplane is legal today. Pitot-static and VOR checks matter only for IFR.',
    refs: [{ k: 'cfr', s: '91.409' }, { k: 'cfr', s: '91.413' }, { k: 'cfr', s: '91.207' }, { k: 'cfr', s: '91.417' }, { k: 'acs', code: 'PA.I.B.S2' }] },
  { key: 'aircraft-squawks', group: 'airplane', text: 'Open squawks resolved: nothing inoperative that §91.205, the equipment list or an AD requires; anything else inoperative deactivated and placarded per §91.213(d)',
    why: 'Inoperative equipment must not interfere with any task on the test. Tell the examiner about anything placarded before the day.',
    refs: [{ k: 'cfr', s: '91.213' }, { k: 'cfr', s: '91.205' }, { k: 'cfr', s: '61.45' }] },
  { key: 'aircraft-test-equip', group: 'airplane', text: 'Equipment the test needs works (dual controls, stall warning, flaps, radios, transponder), and you bring your own view-limiting device',
    why: '§61.45(d) puts the hood or foggles on the applicant. Agree with the examiner when it goes on and comes off.',
    refs: [{ k: 'cfr', s: '61.45' }] },
  { key: 'aircraft-booked-fueled', group: 'airplane', text: 'Airplane booked for the whole day, and fueled to what weight and balance allows with the examiner’s real weight and bag',
    why: 'Ask the examiner’s weight when you book. The oral often runs 2–3 hours before the flight starts.',
    refs: [{ k: 'cfr', s: '91.103' }, { k: 'cfr', s: '91.9' }, { k: 'acs', code: 'PA.I.F' }] },

  // ── How you show up ──
  { key: 'aktr-codes', group: 'professional', text: 'Every ACS code on your knowledge test report studied until you can teach it',
    why: 'The examiner is required to test each area you missed on the knowledge test.',
    refs: [{ k: 'cfr', s: '61.39(a)(6)' }, AC6165] },
  { key: 'xc-planned', group: 'professional', text: 'The examiner’s cross-country fully planned: nav log, checkpoints, airspace and frequencies, weight and balance, takeoff and landing distance at each airport, fuel with the VFR reserve',
    why: 'Re-run the numbers with the morning’s weather; the oral is usually built around this flight.',
    refs: [{ k: 'acs', code: 'PA.I.D' }, { k: 'cfr', s: '91.103' }, { k: 'cfr', s: '91.151' }] },
  { key: 'wx-brief', group: 'professional', text: 'An official weather brief for the day, with NOTAMs and TFRs for the route, saved — and a go/no-go decision you can defend',
    why: 'If it’s marginal, call the examiner with your decision. A sound no-go is judgment, not a failed test.',
    refs: [{ k: 'acs', code: 'PA.I.C' }, { k: 'cfr', s: '91.103' }] },
  { key: 'personal-minimums', group: 'professional', text: 'Written personal minimums (ceiling, visibility, wind, crosswind, gusts, fuel)', refs: [{ k: 'hb', id: 'FAA-H-8083-2' }] },
  { key: 'passenger-brief', group: 'professional', text: 'Brief the examiner as your passenger: you are pilot in command, belts, doors, exits, sterile cockpit, and the three-step exchange of flight controls',
    why: '“You have the flight controls” — “I have the flight controls” — “You have the flight controls,” every time, including with the examiner.',
    refs: [{ k: 'cfr', s: '91.107' }, { k: 'acs', code: 'PA.II.B.S2' }] },
  { key: 'checklists-out-loud', group: 'professional', text: 'Use every checklist, out loud, and brief the takeoff, the emergency and the landing',
    why: 'Checklist use is graded on every task; memory items first, then the checklist when it’s safe.',
    refs: [{ k: 'acs', code: 'PA.II.B' }] },
  { key: 'know-where-to-look', group: 'professional', text: 'When you don’t know: say so, then find it in the FAR/AIM, POH or Chart Supplement in front of the examiner',
    why: 'Examiners grade correct use of references, not memory alone. Tab the pages you’ll need.',
    refs: [{ k: 'acs', code: 'PA.I.A' }] },
  { key: 'bag-packed', group: 'professional', text: 'Bag: logbook, ID, medical, student certificate, test report, POH, current sectional and Chart Supplement (or an EFB with current data and a charged backup), plotter, E6B, headset, flashlight, the hood',
    why: 'An EFB is fine if you can show you know its risks and your backup.',
    refs: [{ k: 'cfr', s: '91.103' }, { k: 'cfr', s: '61.3' }] },
  // From what examiners themselves name most (examiner columns, FAQs and interviews, Dec 6 review): conduct, not paperwork.
  { key: 'arrive-early', group: 'professional', text: 'Arrive early and rested, dressed like a pilot, with everything in one organized binder or folder', why: 'The first five minutes set the examiner’s read of you as pilot in command.', refs: [{ k: 'acs', code: 'PA.I.H' }] },
  { key: 'answer-then-stop', group: 'professional', text: 'Answer what was asked, plainly, then stop — never bluff', why: 'A wrong guess said with confidence worries an examiner more than “I don’t know; here’s where I’d find it.”', refs: [{ k: 'acs', code: 'PA.I.A' }] },
  { key: 'pic-from-the-start', group: 'professional', text: 'Act as pilot in command from the first minute: host the examiner, own the decisions, and clear the area before every maneuver without being asked', refs: [{ k: 'cfr', s: '61.47' }, { k: 'cfr', s: '91.113(b)' }] },
  { key: 'say-the-deviation', group: 'professional', text: 'Call out a deviation and correct it at once (“100 high, correcting”) — never hide one', why: 'Prompt correction is part of the standard; letting a deviation sit is how a task is lost.', refs: [{ k: 'acs', code: 'PA.V.A' }] },
  { key: 'emergencies-as-real', group: 'professional', text: 'Treat every simulated emergency as real — flow, checklist, passenger brief, a decision — but say any radio call or squawk to the examiner instead of making it', refs: [{ k: 'acs', code: 'PA.IX.B' }, { k: 'aim', p: '6-3-2' }] },
  { key: 'ask-if-unclear', group: 'professional', text: 'Ask when an instruction is unclear, and go around when an approach isn’t stable — a go-around is not a failure', refs: [{ k: 'acs', code: 'PA.IV.N' }] },
  { key: 'fly-what-you-trained', group: 'professional', text: 'Fly the techniques you trained and do the full preflight (fuel checked by eye) — nothing new on checkride day', refs: [{ k: 'acs', code: 'PA.II.A' }] },
  { key: 'outcomes-known', group: 'professional', text: 'Know the three outcomes: a temporary certificate (good 120 days), a Notice of Disapproval, or a Letter of Discontinuance',
    why: 'Disapproval: credit for passed areas if you finish within 60 days, after more training and a §61.49 endorsement. Discontinuance (weather, airplane, illness): same 60 days, no new endorsement. Either of you may stop for safety; after a failed task, continuing for credit is your choice.',
    refs: [{ k: 'cfr', s: '61.43' }, { k: 'cfr', s: '61.49' }, { k: 'cfr', s: '61.17' }] },
  { key: 'payment-ready', group: 'professional', text: 'The date in writing, the examiner’s fee and how they take it confirmed, and a weather backup date agreed',
    why: 'If the backup date falls outside your endorsement window, your instructor re-endorses.',
    refs: [{ k: 'cfr', s: '61.39(a)(6)' }, { k: 'cfr', s: '61.43' }] },
]
