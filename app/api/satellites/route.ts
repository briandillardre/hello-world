import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Live satellite orbits for the map's Satellites layer.
 *
 * Serves current TLE element sets (the orbital "recipes") from CelesTrak —
 * free, public, updated continuously. The CLIENT does the physics: positions
 * are propagated in the browser with satellite.js every couple of seconds,
 * so one cheap fetch here powers smooth live motion with zero per-frame
 * server work. Cached 6h (elements drift slowly).
 *
 * Groups: the ISS + brightest satellites, the GPS fleet, and the weather
 * birds (including the very GOES satellites whose imagery our cloud/lightning
 * layers draw). ~150 total — enough to feel alive, small enough to propagate
 * on a phone.
 */

interface Tle { name: string; l1: string; l2: string; group: string; norad: string }

let cache: { at: number; sats: Tle[] } | null = null
const TTL_MS = 6 * 3_600_000
/** The CDN keeps serving the last good answer for a day while it refreshes —
 *  CelesTrak can take 25+ s to answer (Dec 20: the layer read "feed 504"). */
const CACHE_HDR = { 'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400' }

/** Second source when CelesTrak is slow or down: SatNOGS DB (free, ~1,700
 *  satellites, answers in ~1 s). Element sets in the same TLE lines. */
async function satnogs(): Promise<{ name: string; l1: string; l2: string }[]> {
  const r = await fetch('https://db.satnogs.org/api/tle/?format=json', { signal: AbortSignal.timeout(15_000), cache: 'no-store' })
  if (!r.ok) throw new Error(`satnogs ${r.status}`)
  const rows = (await r.json()) as { tle0?: string; tle1?: string; tle2?: string }[]
  return rows
    .filter((x) => x.tle1?.startsWith('1 ') && x.tle2?.startsWith('2 '))
    .map((x) => ({ name: (x.tle0 ?? '').replace(/^0 /, '').trim(), l1: x.tle1!.trimEnd(), l2: x.tle2!.trimEnd() }))
}
const SATNOGS_GROUP = (name: string) =>
  /ISS|ZARYA|TIANGONG|CSS|CREW|SOYUZ|PROGRESS/i.test(name) ? 'stations'
  : /NOAA|GOES|METEOR|METOP|FENGYUN|HIMAWARI|DMSP|SUOMI|JPSS/i.test(name) ? 'weather'
  : /NAVSTAR|GPS/i.test(name) ? 'gps' : 'bright'

const GROUPS: { id: string; url: string; cap: number }[] = [
  { id: 'stations', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle', cap: 15 },
  { id: 'weather', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle', cap: 40 },
  { id: 'gps', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle', cap: 32 },
  { id: 'bright', url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle', cap: 70 },
]

function parseTle(text: string, group: string, cap: number): Tle[] {
  const lines = text.split('\n').map((l) => l.trimEnd()).filter(Boolean)
  const out: Tle[] = []
  for (let i = 0; i + 2 < lines.length + 1 && out.length < cap; i += 3) {
    const name = lines[i]
    const l1 = lines[i + 1]
    const l2 = lines[i + 2]
    if (!l1?.startsWith('1 ') || !l2?.startsWith('2 ')) break
    out.push({ name: name.trim(), l1, l2, group, norad: l1.slice(2, 7).trim() })
  }
  return out
}

// The FULL swarm — every active satellite CelesTrak tracks (~11,500).
// Names dropped to keep the payload lean; the client renders these as an
// ambient batched field, not interactive dots. Parsed in a Web Worker.
let fullCache: { at: number; sats: { l1: string; l2: string }[] } | null = null

export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get('full')) {
    if (fullCache && Date.now() - fullCache.at < TTL_MS) {
      return NextResponse.json({ sats: fullCache.sats }, { headers: { 'Cache-Control': 'public, s-maxage=21600' } })
    }
    try {
      const r = await fetch('https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle', {
        signal: AbortSignal.timeout(30_000), cache: 'no-store',
      })
      if (!r.ok) throw new Error(`active ${r.status}`)
      const lines = (await r.text()).split('\n').map((l) => l.trimEnd()).filter(Boolean)
      const sats: { l1: string; l2: string }[] = []
      for (let i = 0; i + 2 < lines.length + 1 && sats.length < 20000; i += 3) {
        const l1 = lines[i + 1]
        const l2 = lines[i + 2]
        if (!l1?.startsWith('1 ') || !l2?.startsWith('2 ')) break
        sats.push({ l1, l2 })
      }
      if (!sats.length) throw new Error('active catalog empty')
      fullCache = { at: Date.now(), sats }
      return NextResponse.json({ sats }, { headers: CACHE_HDR })
    } catch (e) {
      if (fullCache) return NextResponse.json({ sats: fullCache.sats })
      try {
        const sats = (await satnogs()).map(({ l1, l2 }) => ({ l1, l2 }))
        if (sats.length) return NextResponse.json({ sats }, { headers: { 'Cache-Control': 'public, s-maxage=1800' } })
      } catch { /* both down */ }
      return NextResponse.json({ error: e instanceof Error ? e.message : 'CelesTrak unreachable' }, { status: 503 })
    }
  }
  if (cache && Date.now() - cache.at < TTL_MS) {
    return NextResponse.json({ sats: cache.sats }, { headers: CACHE_HDR })
  }
  const sats: Tle[] = []
  const seen = new Set<string>()
  // All groups at once (one after another was 4 × CelesTrak's slow answer,
  // past the function limit → 504).
  const texts = await Promise.all(GROUPS.map(async (g) => {
    try {
      const r = await fetch(g.url, { signal: AbortSignal.timeout(25_000), cache: 'no-store' })
      return r.ok ? await r.text() : ''
    } catch { return '' /* group down — serve the rest */ }
  }))
  GROUPS.forEach((g, i) => {
    for (const s of parseTle(texts[i], g.id, g.cap)) {
      // The bright list overlaps stations/weather — first group wins.
      const key = s.l2.slice(2, 7)
      if (seen.has(key)) continue
      seen.add(key)
      sats.push(s)
    }
  })
  if (!sats.length) {
    if (cache) return NextResponse.json({ sats: cache.sats })
    try {
      const caps: Record<string, number> = Object.fromEntries(GROUPS.map((g) => [g.id, g.cap]))
      const n: Record<string, number> = {}
      for (const x of await satnogs()) {
        const group = SATNOGS_GROUP(x.name)
        const norad = x.l1.slice(2, 7).trim()
        if (seen.has(norad) || (n[group] ?? 0) >= caps[group]) continue
        seen.add(norad); n[group] = (n[group] ?? 0) + 1
        sats.push({ ...x, group, norad })
      }
    } catch { /* both down */ }
    if (!sats.length) return NextResponse.json({ error: 'CelesTrak unreachable' }, { status: 503 })
    // A fallback answer is cached briefly so CelesTrak's full set comes back soon.
    return NextResponse.json({ sats }, { headers: { 'Cache-Control': 'public, s-maxage=1800' } })
  }
  cache = { at: Date.now(), sats }
  return NextResponse.json({ sats }, { headers: CACHE_HDR })
}
