/**
 * Live regulation text (client): the words of a 14 CFR or 49 CFR section as
 * eCFR publishes them today. eCFR's versioner API answers any origin, so the
 * standalone app can call it the same way. Cached for the session.
 */
import { splitCfr } from './refs'

const API = 'https://www.ecfr.gov/api/versioner/v1'
const memo = new Map<string, Promise<LiveText>>()
let asOf: Promise<string> | null = null

export interface LiveText {
  title: string
  paragraphs: string[]
  /** True when the section ran past what is shown here — the link has the rest. */
  more: boolean
  asOf: string
  url: string
}

function latestDate(title: 14 | 49): Promise<string> {
  if (title === 14 && asOf) return asOf
  const p = fetch(`${API}/titles.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`eCFR ${r.status}`))))
    .then((d: { titles: { number: number; up_to_date_as_of: string }[] }) => {
      const t = d.titles.find((x) => x.number === title)
      if (!t?.up_to_date_as_of) throw new Error('no date')
      return t.up_to_date_as_of
    })
  // Cache the promise, forget it on failure — and never leave a stored promise unhandled
  // (a stranger tapping Read on a bad signal must not page the founder through the error monitor).
  if (title === 14) { asOf = p; p.catch(() => { asOf = null }) }
  return p
}

/** '61.113' or '61.113(c)' (14 CFR), or '830.5' with title 49. */
export function liveSection(sectionRef: string, title: 14 | 49 = 14): Promise<LiveText> {
  const c = splitCfr(sectionRef)
  if (!c) return Promise.reject(new Error('not a section'))
  const key = `${title}:${c.section}`
  const hit = memo.get(key)
  if (hit) return hit
  const p = latestDate(title).then(async (date) => {
    const url = `${API}/full/${date}/title-${title}.xml?part=${c.part}&section=${c.section}`
    const r = await fetch(url)
    if (!r.ok) throw new Error(`eCFR ${r.status}`)
    const xml = new DOMParser().parseFromString(await r.text(), 'text/xml')
    const head = xml.querySelector('HEAD')?.textContent?.trim() ?? `§ ${c.section}`
    const clean = (n: Element) => (n.textContent ?? '').replace(/\s+/g, ' ').trim()
    // Paragraphs and table rows in document order (91.155's VFR minimums and 61.23's medical durations are tables).
    const all = Array.from(xml.querySelectorAll('P, FP, TR, ROW'))
      .map((n) => (n.tagName === 'TR' || n.tagName === 'ROW')
        ? Array.from(n.querySelectorAll('TD, TH, ENT')).map(clean).filter(Boolean).join(' | ')
        : clean(n))
      .filter(Boolean)
    const LIMIT = 400
    return { title: head, paragraphs: all.slice(0, LIMIT), more: all.length > LIMIT, asOf: date, url: `https://www.ecfr.gov/current/title-${title}/section-${c.section}` }
  })
  memo.set(key, p)
  p.catch(() => { memo.delete(key) })
  return p
}
