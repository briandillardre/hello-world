/**
 * The day-of gate (pure data): eligibility, endorsements and the things that
 * make an examiner relax in the first five minutes. Keys are stored on the
 * device — never rename one.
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

export const PAPERWORK: PaperItem[] = [
  { key: 'age-english', group: 'eligibility', text: 'At least 17, and read, speak, write and understand English', refs: [{ k: 'cfr', s: '61.103' }] },
  { key: 'medical', group: 'eligibility', text: 'Medical certificate (or BasicMed paperwork) in hand', why: 'You act as pilot in command on the checkride.', refs: [{ k: 'cfr', s: '61.23' }, { k: 'cfrPart', p: '68' }] },
  { key: 'id-student-cert', group: 'eligibility', text: 'Government photo ID and your student pilot certificate', refs: [{ k: 'cfr', s: '61.3' }] },
  { key: 'knowledge-report', group: 'eligibility', text: 'Knowledge test report, taken within the preceding 24 calendar months', refs: [{ k: 'cfr', s: '61.39' }] },
  { key: 'hours-61-109', group: 'eligibility', text: 'Every §61.109(a) hour totalled and tabbed in the logbook', why: 'The examiner checks each line against the rule before anything else.', refs: [{ k: 'cfr', s: '61.109' }] },
  { key: 'iacra', group: 'eligibility', text: 'IACRA application (8710-1) complete, your login works, instructor has signed', refs: [{ k: 'cfr', s: '61.39' }] },
  { key: 'end-practical', group: 'endorsements', text: 'Endorsement: ready for the practical test, with 3 hours of prep training in the preceding 2 calendar months', refs: [{ k: 'cfr', s: '61.39' }, { k: 'ac', id: '61-65' }] },
  { key: 'end-knowledge-review', group: 'endorsements', text: 'Endorsement: deficient areas from the knowledge test reviewed', refs: [{ k: 'cfr', s: '61.39' }, { k: 'ac', id: '61-65' }] },
  { key: 'end-105-107', group: 'endorsements', text: 'Endorsements for aeronautical knowledge (§61.105) and flight proficiency (§61.107)', refs: [{ k: 'cfr', s: '61.105' }, { k: 'cfr', s: '61.107' }] },
  { key: 'end-solo', group: 'endorsements', text: 'Solo, solo cross-country and any Class B endorsements in the logbook', refs: [{ k: 'cfr', s: '61.87' }, { k: 'cfr', s: '61.93' }, { k: 'cfr', s: '61.95' }] },
  { key: 'aircraft-docs', group: 'airplane', text: 'Airworthiness certificate, registration, POH/AFM and weight & balance on board', refs: [{ k: 'cfr', s: '91.203' }, { k: 'cfr', s: '91.9' }] },
  { key: 'aircraft-logs', group: 'airplane', text: 'Airplane logbooks tabbed: annual, 100-hour, transponder, ELT, pitot-static if IFR, AD list', why: 'You will be asked to show each one, not describe it.', refs: [{ k: 'cfr', s: '91.409' }, { k: 'cfr', s: '91.413' }, { k: 'cfr', s: '91.207' }, { k: 'cfr', s: '91.417' }] },
  { key: 'xc-planned', group: 'professional', text: 'The examiner’s cross-country fully planned: nav log, weather brief, W&B, performance, fuel with reserve', refs: [{ k: 'acs', code: 'PA.I.D' }, { k: 'cfr', s: '91.103' }] },
  { key: 'wx-brief', group: 'professional', text: 'A current weather brief for the day, and a go/no-go decision you can defend', refs: [{ k: 'acs', code: 'PA.I.C' }] },
  { key: 'personal-minimums', group: 'professional', text: 'Written personal minimums (ceiling, visibility, wind, crosswind, gusts, fuel)', refs: [{ k: 'hb', id: 'FAA-H-8083-2' }] },
  { key: 'checklists-out-loud', group: 'professional', text: 'Use every checklist, out loud, and brief the takeoff, the emergency and the landing', refs: [{ k: 'acs', code: 'PA.II.B' }] },
  { key: 'know-where-to-look', group: 'professional', text: 'When you don’t know: say so, then find it in the FAR/AIM or POH in front of the examiner', why: 'Examiners grade correct use of references, not memory alone.', refs: [{ k: 'acs', code: 'PA.I.A' }] },
  { key: 'payment-ready', group: 'professional', text: 'Examiner’s fee ready, airplane booked for the whole day, a weather backup date agreed', refs: [{ k: 'cfr', s: '61.39' }] },
]
