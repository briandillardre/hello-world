/**
 * Citations → links (pure). Every regulation link goes to eCFR's /current/
 * path, which always serves the regulation as amended today, and every AIM
 * link lands on the paragraph in the FAA's own HTML AIM. Nothing here copies
 * rule text, so nothing here goes stale: `lib/checkride/live.ts` fetches the
 * live words when the reader wants them in-app.
 */
import type { HandbookId, Ref } from './types'

export const HANDBOOKS: Record<HandbookId, { name: string; short: string; url: string }> = {
  'FAA-H-8083-25': { name: "Pilot's Handbook of Aeronautical Knowledge", short: 'PHAK', url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/phak' },
  'FAA-H-8083-3': { name: 'Airplane Flying Handbook', short: 'AFH', url: 'https://www.faa.gov/regulations_policies/handbooks_manuals/aviation/airplane_handbook' },
  'FAA-H-8083-2': { name: 'Risk Management Handbook', short: 'RMH', url: 'https://www.faa.gov/regulationspolicies/handbooksmanuals/risk-management-handbook-faa-h-8083-2a' },
  'FAA-H-8083-28': { name: 'Aviation Weather Handbook', short: 'AWH', url: 'https://www.faa.gov/regulationspolicies/handbooksmanuals/aviation/faa-h-8083-28-aviation-weather-handbook' },
  'FAA-H-8083-15': { name: 'Instrument Flying Handbook', short: 'IFH', url: 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/FAA-H-8083-15B.pdf' },
  'FAA-H-8083-1': { name: 'Weight & Balance Handbook', short: 'W&B', url: 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/FAA-H-8083-1.pdf' },
}

export const ACS_URL = 'https://www.faa.gov/training_testing/testing/acs/private_airplane_acs_6.pdf'
export const AIM_HOME = 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/'
const ECFR = 'https://www.ecfr.gov/current'

/** '61.113(c)(2)' → { section: '61.113', para: '(c)(2)' }. Null when it isn't a section number. */
export function splitCfr(s: string): { section: string; part: string; para: string } | null {
  const m = /^(\d{1,3})\.(\d{1,4}[a-z]?)((?:\([a-z0-9]+\))*)$/i.exec(s.trim())
  if (!m) return null
  return { part: m[1], section: `${m[1]}.${m[2]}`, para: m[3] ?? '' }
}

/** '3-2-4' → chapter 3, section 2, paragraph 4. */
export function splitAim(p: string): { ch: number; sec: number; para: number } | null {
  const m = /^(\d{1,2})-(\d{1,2})-(\d{1,3})$/.exec(p.trim())
  return m ? { ch: +m[1], sec: +m[2], para: +m[3] } : null
}

export function refUrl(r: Ref): string | null {
  switch (r.k) {
    case 'cfr': {
      const c = splitCfr(r.s)
      if (!c) return null
      // eCFR anchors a paragraph as #p-61.113(c); the section page itself is always current.
      const first = /^\([a-z0-9]+\)/i.exec(c.para)?.[0]
      return `${ECFR}/title-14/section-${c.section}${first ? `#p-${c.section}${first}` : ''}`
    }
    case 'cfrPart':
      return /^\d{1,3}$/.test(r.p) ? `${ECFR}/title-14/part-${r.p}` : null
    case 'ntsb':
      return /^830\.\d{1,3}$/.test(r.s) ? `${ECFR}/title-49/section-${r.s}` : null
    case 'aim': {
      const a = splitAim(r.p)
      return a ? `${AIM_HOME}chap${a.ch}_section_${a.sec}.html#${a.ch}-${a.sec}-${a.para}` : null
    }
    case 'hb':
      return HANDBOOKS[r.id]?.url ?? null
    case 'ac':
      return /^[0-9A-Z]{1,3}-[0-9A-Z.-]{1,10}$/i.test(r.id)
        ? `https://www.faa.gov/regulations_policies/advisory_circulars/index.cfm/go/document.current/documentNumber/${encodeURIComponent(r.id)}`
        : null
    case 'acs':
      return ACS_URL
    case 'cs':
      return 'https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/dafd/'
    case 'pcg':
      return 'https://www.faa.gov/air_traffic/publications/atpubs/pcg_html/'
    case 'poh':
      return null
  }
}

export function refLabel(r: Ref): string {
  switch (r.k) {
    case 'cfr': return `14 CFR §${r.s}`
    case 'cfrPart': return `14 CFR Part ${r.p}`
    case 'ntsb': return `49 CFR §${r.s}`
    case 'aim': return `AIM ${r.p}`
    case 'hb': return `${HANDBOOKS[r.id]?.short ?? r.id}${r.ch ? ` · ${r.ch}` : ''}`
    case 'ac': return `AC ${r.id}`
    case 'acs': return `ACS ${r.code}`
    case 'poh': return 'Your POH/AFM'
    case 'cs': return 'Chart Supplement'
    case 'pcg': return 'Pilot/Controller Glossary'
  }
}

/** True when the reader can pull the live words in-app (eCFR serves CORS-open text). */
export function hasLiveText(r: Ref): boolean {
  return (r.k === 'cfr' && !!splitCfr(r.s)) || (r.k === 'ntsb' && /^830\.\d{1,3}$/.test(r.s))
}

/**
 * The ACS task's own "References:" line → links. Unknown items stay as plain
 * labels (`url: null`), never a guessed link.
 */
export function parseAcsReferences(line: string): { label: string; url: string | null }[] {
  const out: { label: string; url: string | null }[] = []
  for (const raw of line.split(';')) {
    const item = raw.trim()
    if (!item) continue
    const parts = /^14 CFR parts? (.+)$/i.exec(item)
    if (parts) {
      for (const p of parts[1].split(/,|\band\b/).map((x) => x.trim()).filter(Boolean)) {
        out.push({ label: `14 CFR Part ${p}`, url: refUrl({ k: 'cfrPart', p }) })
      }
      continue
    }
    if (/^AIM$/i.test(item)) { out.push({ label: 'AIM', url: AIM_HOME }); continue }
    if (/^Chart Supplements?$/i.test(item)) { out.push({ label: 'Chart Supplement', url: refUrl({ k: 'cs' }) }); continue }
    if (/^POH\/AFM$/i.test(item)) { out.push({ label: 'POH/AFM', url: null }); continue }
    const acs = item.split(',').map((x) => x.trim()).filter(Boolean)
    for (const a of acs) {
      const ac = /^AC (.+)$/i.exec(a)
      if (ac) { out.push({ label: `AC ${ac[1]}`, url: refUrl({ k: 'ac', id: ac[1] }) }); continue }
      const hb = /^(FAA-H-8083-\d+)/.exec(a)
      if (hb && hb[1] in HANDBOOKS) {
        const h = HANDBOOKS[hb[1] as HandbookId]
        out.push({ label: `${a} (${h.short})`, url: h.url })
        continue
      }
      out.push({ label: a, url: null })
    }
  }
  return out
}
