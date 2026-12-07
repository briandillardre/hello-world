// The checkride module (lib/checkride): the ACS data matches the FAA's edition,
// every question and drill is tied to a real ASEL element with links that
// resolve, every oral element and flown task is covered, and the engine's
// review / mastery / readiness rules hold. Run after ANY change to lib/checkride.
//
//   node scripts/checkride-test.mjs               full run (coverage must be complete)
//   node scripts/checkride-test.mjs --only regs   one bank: shape checks + its coverage report
import { readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const require = createRequire(import.meta.url)
const ts = require('typescript')
const root = fileURLToPath(new URL('..', import.meta.url))
const cache = new Map()
function load(file) {
  if (cache.has(file)) return cache.get(file)
  let js
  if (file.endsWith('.json')) js = 'export default ' + readFileSync(file, 'utf8')
  else {
    js = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText
    js = js.replace(/from '([^']+)'/g, (m, spec) => {
      if (!spec.startsWith('.') && !spec.startsWith('@/')) return m
      const base = spec.startsWith('@/') ? path.join(root, spec.slice(2)) : path.resolve(path.dirname(file), spec)
      const f = [base, base + '.ts', base + '.tsx', path.join(base, 'index.ts')].find((x) => existsSync(x) && !x.endsWith('/'))
      if (!f) throw new Error('cannot resolve ' + spec + ' from ' + file)
      return `from '${load(f)}'`
    })
  }
  const url = 'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
  cache.set(file, url)
  return url
}
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null
const A = await import(load(path.join(root, 'lib/checkride/acs.ts')))
const E = await import(load(path.join(root, 'lib/checkride/engine.ts')))
const R = await import(load(path.join(root, 'lib/checkride/refs.ts')))
const P = await import(load(path.join(root, 'lib/checkride/paperwork.ts')))
const B = await import(load(path.join(root, 'lib/checkride/bank/index.ts')))
const PL = await import(load(path.join(root, 'lib/checkride/plan.ts')))
const M = await import(load(path.join(root, 'lib/checkride/roadmap.ts')))
const rmIds = new Set(M.ROADMAP.map((n) => n.id))
const isQCode = (c) => A.isCode(c) || (c.startsWith('RM.') && rmIds.has(c.slice(3)))
let pass = 0, fail = 0
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } }

// ── The ACS itself ──
ok(A.ACS_EDITION === 'FAA-S-ACS-6C', 'edition is FAA-S-ACS-6C, got ' + A.ACS_EDITION)
ok(A.ASEL_TASKS.length === 45, 'ASEL has 45 tasks, got ' + A.ASEL_TASKS.length)
const seq = A.SEQUENCE.flatMap((s) => s.tasks)
ok(new Set(seq).size === seq.length, 'sequence lists each task once')
ok(A.ASEL_TASKS.every((t) => seq.includes(t.code)) && seq.every((c) => A.ASEL_TASKS.some((t) => t.code === c)), 'sequence = exactly the ASEL tasks')
const codes = A.ALL_AREAS.flatMap((a) => a.tasks).flatMap((t) => t.elements.map((e) => e.code))
ok(new Set(codes).size === codes.length, 'element codes unique')
ok(/±100 feet/.test(A.element('PA.V.A.S5')?.text ?? ''), 'steep turn standard reads ±100 feet')
ok(A.tolerances(A.element('PA.V.A.S5').text).includes('±100 feet'), 'tolerance pulled from the steep turn line')
ok(A.coveredBy('PA.I.B.K1').length === 6, 'parent element covers its five sub-elements')
ok(A.coveredBy('PA.I.A').length === A.taskOf('PA.I.A').elements.length, 'task code covers the task')
ok(!A.ASEL_TASKS.some((t) => t.code === 'PA.IV.G'), 'seaplane tasks left out of ASEL')

// ── Links ──
ok(R.refUrl({ k: 'cfr', s: '61.113' }) === 'https://www.ecfr.gov/current/title-14/section-61.113', 'eCFR section link')
ok(R.refUrl({ k: 'cfr', s: '91.155(c)' }) === 'https://www.ecfr.gov/current/title-14/section-91.155#p-91.155(c)', 'eCFR paragraph anchor')
ok(R.refUrl({ k: 'aim', p: '3-2-4' }) === 'https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap3_section_2.html#3-2-4', 'AIM paragraph link')
ok(R.refUrl({ k: 'ntsb', s: '830.5' }) === 'https://www.ecfr.gov/current/title-49/section-830.5', 'NTSB 830 link')
ok(R.refUrl({ k: 'cfr', s: 'abc' }) === null && R.refUrl({ k: 'aim', p: '3-2' }) === null, 'bad refs give no link')
const parsed = R.parseAcsReferences('14 CFR parts 61, 68, 91; AC 68-1; FAA-H-8083-2, FAA-H-8083-25; AIM; POH/AFM')
ok(parsed.length === 8 && parsed[0].url.endsWith('part-61') && parsed.find((x) => x.label.startsWith('AC 68-1'))?.url && parsed.at(-1).url === null, 'ACS reference line parses to links')

// ── Paperwork ──
ok(P.PAPERWORK.length >= 12 && new Set(P.PAPERWORK.map((x) => x.key)).size === P.PAPERWORK.length, 'paperwork keys unique')
ok(P.PAPERWORK.every((x) => /^[a-z0-9-]{1,60}$/.test(x.key) && x.text.length > 5), 'paperwork keys are clean')

// ── Banks ──
const banks = only ? B.BANKS.filter((b) => b.name === only) : B.BANKS
ok(banks.length > 0, 'bank found: ' + only)
const allQ = B.BANKS.flatMap((b) => b.questions)
const ids = allQ.map((q) => q.id)
ok(new Set(ids).size === ids.length, 'question ids unique across banks: ' + ids.filter((x, i) => ids.indexOf(x) !== i).join(', '))
const asel = new Set(A.ASEL_TASKS.map((t) => t.code))
const refOk = (r) => r.k === 'poh' || r.k === 'acs' ? (r.k === 'poh' || A.isCode(r.code)) : R.refUrl(r) !== null

// ── Roadmap ──
ok(M.ROADMAP.length >= 18 || only, 'roadmap has the airplane path (' + M.ROADMAP.length + ' nodes)')
ok(rmIds.size === M.ROADMAP.length, 'roadmap ids unique')
for (const n of M.ROADMAP) {
  const w = 'roadmap/' + n.id
  ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(n.id), w + ': id kebab-case')
  ok(n.short.length <= 14 && n.title.length > 3 && n.summary.length > 20, w + ': short ≤ 14, title, summary')
  ok(n.requires.every((r) => rmIds.has(r) && r !== n.id), w + ': requires real nodes ' + n.requires)
  ok(n.gates.length >= 1 && n.gates.every((g) => g.text.length > 3 && g.refs.length > 0 && g.refs.every(refOk)), w + ': every gate cites a resolving ref')
  ok(!n.acs || /^https:\/\/www\.faa\.gov\//.test(n.acs.url), w + ': ACS link on faa.gov')
}
{ // no cycles
  const seen = new Map()
  const visit = (id, stack) => { if (stack.includes(id)) return false; if (seen.has(id)) return seen.get(id); const n = M.ROADMAP.find((x) => x.id === id); const r = !n || n.requires.every((x) => visit(x, [...stack, id])); seen.set(id, r); return r }
  ok(M.ROADMAP.every((n) => visit(n.id, [])), 'roadmap has no cycles')
}
ok(M.ROADMAP.some((n) => n.id === 'private-asel' && n.prep === 'deep') || only, 'private-asel is the deep-prep node')
for (const b of banks) {
  for (const q of b.questions) {
    const where = `${b.name}/${q.id}`
    ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(q.id) && q.id.length <= 80, `${where}: id is kebab-case`)
    ok(Array.isArray(q.codes) && q.codes.length > 0 && q.codes.every(isQCode), `${where}: codes are real ACS codes or roadmap nodes (${q.codes})`)
    ok(q.codes.every((c) => c.startsWith('RM.') || asel.has(A.taskOf(c)?.code)), `${where}: ACS codes are ASEL tasks`)
    ok([1, 2, 3].includes(q.level), `${where}: level 1-3`)
    ok(Array.isArray(q.refs) && q.refs.length > 0 && q.refs.every(refOk), `${where}: every ref resolves ${JSON.stringify(q.refs)}`)
    ok(!/\bTODO\b|lorem/i.test(JSON.stringify(q)), `${where}: no placeholders`)
    if (q.kind === 'mc') {
      ok(q.choices.length >= 3 && q.choices.length <= 5 && new Set(q.choices).size === q.choices.length, `${where}: 3–5 distinct choices`)
      ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length, `${where}: answer index in range`)
      ok(q.why.length >= 30, `${where}: why explains`)
    } else if (q.kind === 'oral') {
      ok(q.answer.length >= 40, `${where}: model answer`)
      ok(q.keyPoints.length >= 2 && q.keyPoints.length <= 6, `${where}: 2–6 key points`)
      ok(!q.followUps || q.followUps.length <= 4, `${where}: ≤ 4 follow-ups`)
    } else ok(false, `${where}: unknown kind ${q.kind}`)
  }
  for (const d of b.drills ?? []) {
    const t = A.taskOf(d.task)
    ok(t && t.code === d.task && asel.has(d.task), `${b.name}/drill ${d.task}: a real ASEL task`)
    ok(d.steps.length >= 4 && d.traps.length >= 2 && d.polish.length >= 1, `${b.name}/drill ${d.task}: steps, traps, polish`)
    ok(d.refs.length > 0 && d.refs.every(refOk), `${b.name}/drill ${d.task}: refs resolve`)
  }
  for (const pr of b.primers ?? []) {
    ok(isQCode(pr.task) && (pr.task.startsWith('RM.') || !!A.taskOf(pr.task)), `${b.name}/primer ${pr.task}: a real task or node`)
    ok(pr.ideas.length >= 3 && pr.ideas.length <= 7 && pr.refs.length > 0 && pr.refs.every(refOk), `${b.name}/primer ${pr.task}: 3–7 ideas, refs resolve`)
  }
}
const primerTasks = B.BANKS.flatMap((b) => b.primers ?? []).map((p) => p.task)
ok(new Set(primerTasks).size === primerTasks.length, 'one primer per task')
if (!only) ok(A.ASEL_TASKS.every((t) => primerTasks.includes(t.code)), 'every ASEL task has a primer; missing: ' + A.ASEL_TASKS.filter((t) => !primerTasks.includes(t.code)).map((t) => t.code).join(', '))
const drillTasks = B.BANKS.flatMap((b) => b.drills ?? []).map((d) => d.task)
ok(new Set(drillTasks).size === drillTasks.length, 'one drill per task')

// ── Coverage ──
const byEl = E.questionsByElement(allQ)
const oralEls = A.ASEL_TASKS.flatMap((t) => t.elements.filter((e) => A.isOralElement(e, t)).map((e) => ({ e, t })))
const missing = oralEls.filter(({ e }) => !(byEl.get(e.code)?.length))
const flown = A.ASEL_TASKS.filter((t) => t.area !== 'I' && !['PA.XI.A', 'PA.IX.D'].includes(t.code))
const noDrill = flown.filter((t) => !drillTasks.includes(t.code))
const noScenario = A.ASEL_TASKS.filter((t) => !allQ.some((q) => q.level === 3 && q.codes.some((c) => A.taskOf(c)?.code === t.code)))
console.log(`coverage: ${oralEls.length - missing.length}/${oralEls.length} oral elements · drills ${flown.length - noDrill.length}/${flown.length} · tasks with a scenario ${A.ASEL_TASKS.length - noScenario.length}/${A.ASEL_TASKS.length} · ${allQ.length} questions`)
if (only) {
  const mine = new Set(banks.flatMap((b) => b.questions).flatMap((q) => q.codes).map((c) => A.taskOf(c)?.code))
  const gaps = missing.filter(({ t }) => mine.has(t.code))
  if (gaps.length) console.log('uncovered in the tasks this bank touches:\n  ' + gaps.map(({ e }) => `${e.code}  ${e.text}`).join('\n  '))
} else {
  ok(missing.length === 0, 'every oral element has a question; missing:\n  ' + missing.map(({ e }) => e.code).join('\n  '))
  ok(noDrill.length === 0, 'every flown task has a drill; missing: ' + noDrill.map((t) => t.code).join(', '))
  ok(noScenario.length === 0, 'every task has a scenario question; missing: ' + noScenario.map((t) => t.code).join(', '))
  // Mastery of an element needs one question past recall (engine.elementStatus) — else the top bar can never be reached.
  const byElAll = E.questionsByElement(allQ)
  const shallow = oralEls.filter(({ e }) => (byElAll.get(e.code) ?? []).length > 0 && !(byElAll.get(e.code) ?? []).some((q) => q.level >= 2))
  ok(shallow.length === 0, 'every oral element has a level-2+ question; recall only: ' + shallow.map(({ e }) => e.code).join(', '))
  for (const t of A.ASEL_TASKS) {
    const n = allQ.filter((q) => q.codes.some((c) => A.taskOf(c)?.code === t.code)).length
    ok(n >= (t.area === 'I' ? 10 : 3), `${t.code} has enough questions (${n})`)
  }
}

// ── Engine ──
const now = Date.UTC(2026, 11, 6, 12)
const DAY = 86_400_000
let r = E.grade(undefined, 1, now)
ok(r.box === 1 && r.due === now + DAY, 'right first time: box 1, due tomorrow')
r = E.grade(r, 1, now + DAY); r = E.grade(r, 1, now + 4 * DAY)
ok(r.box === 3 && E.isMastered(r), 'three right in a row: mastered')
const miss = E.grade(r, 0, now + 10 * DAY)
ok(miss.box === 0 && miss.due === now + 10 * DAY + 10 * 60_000 && !E.isMastered(miss), 'a miss drops to box 0, back in ten minutes')
const part = E.grade(r, 0.6, now)
ok(part.box === 3 && part.due === now + DAY && !E.isMastered(part), 'partial: holds the box, back tomorrow, not mastered')
ok(E.grade(undefined, NaN, now).box === 0, 'NaN score is a miss')
ok(E.oralScore(4, 3) === 0.75 && E.oralScore(0, 0) === 0, 'oral score = share of key points')
const fl = (d, w, tight = false) => ({ at: now - d * DAY, within: w, ...(tight ? { tight } : {}) })
ok(E.flightStatus([], now) === 'new' && E.flightStatus([fl(1, false)], now) === 'learning', 'flight: new, learning')
ok(E.flightStatus([fl(1, true)], now) === 'solid', 'one clean flight: solid')
ok(E.flightStatus([fl(1, true, true), fl(5, true)], now) === 'mastered', 'two clean days in 30, one within half the tolerances: mastered')
ok(E.flightStatus([fl(1, true), fl(5, true)], now) === 'solid', 'clean but never inside half the tolerances: not yet top 1%')
ok(E.flightStatus([fl(1, true), { at: now - DAY + 60_000, within: true }], now) === 'solid', 'the same flight saved twice is not two flights')
const early = E.grade(E.grade(undefined, 1, now), 1, now + 120_000)
ok(early.box === 1 && !E.isMastered(E.grade(early, 1, now + 240_000)), 'passes before the question is due keep its box: no mastery in one sitting')
ok(E.flightStatus([fl(1, false), fl(5, true), fl(9, true)], now) === 'solid', 'latest one slipped: not mastered')
ok(E.flightStatus([fl(1, true), fl(45, true)], now) === 'solid', 'a clean flight 45 days ago does not count')

if (allQ.length >= 20) {
  const p0 = E.emptyProgress()
  const s1 = E.nextSession(B.BANKS, p0, now, { size: 10 })
  ok(s1.length === 10 && new Set(s1.map((q) => q.id)).size === 10, 'first session: 10 distinct questions')
  const firstTask = A.taskOf(s1[0].codes[0]).code
  ok(firstTask === 'PA.I.A', 'new learner starts at Pilot Qualifications, got ' + firstTask)
  const mock = E.nextSession(B.BANKS, p0, now, { mode: 'mock', size: 14 })
  ok(mock.length >= 8 && A.taskOf(mock[0].codes[0]).code === 'PA.I.A', 'mock oral walks Area I in order')
  const full = E.nextSession(B.BANKS, p0, now, { mode: 'mock', size: 40 })
  ok(full.some((q) => q.codes.some((c) => c.startsWith('PA.XI.A'))) && full.some((q) => q.codes.some((c) => c.startsWith('PA.IX.D'))), 'full oral reaches night operations and emergency equipment')
  const only = E.nextSession(B.BANKS, p0, now, { only: ['PA.V.A', 'PA.V.B'], size: 15, newCap: 12 })
  ok(only.length > 0 && only.every((q) => q.codes.some((c) => c.startsWith('PA.V.A') || c.startsWith('PA.V.B'))), 'Study these keeps to those tasks')
  ok(full.length === 40 && new Set(full.map((q) => q.id)).size === 40 && full.slice(-8).every((q) => q.codes.some((c) => A.taskOf(c) && A.taskOf(c).area !== 'I')), 'full oral: 40 distinct questions, Area I first, flight scenarios last')
  const p1 = E.emptyProgress()
  p1.q[s1[0].id] = { box: 1, due: now - 1000, hist: [{ s: 1, at: now - DAY }] }
  const s2 = E.nextSession(B.BANKS, p1, now, { size: 5 })
  ok(s2[0].id === s1[0].id, 'a due review comes first')
  const scoped = E.nextSession(B.BANKS, p0, now, { scope: 'PA.I.C', size: 40 })
  ok(scoped.length > 0 && scoped.every((q) => q.codes.some((c) => c.startsWith('PA.I.C'))), 'scope keeps one task')
  // Every element row with questions opens a non-empty set (task- and parent-coded questions count for it).
  const byElQ = E.questionsByElement(allQ)
  const emptyRows = [...byElQ.keys()].filter((code) => A.element(code) && E.nextSession(B.BANKS, p0, now, { scope: code, size: 5 }).length === 0)
  ok(emptyRows.length === 0, 'every element with questions opens a quiz; empty: ' + emptyRows.slice(0, 5).join(', '))
  const m1 = E.nextSession(B.BANKS, p0, now, { mode: 'mock', size: 14 }).map((q) => q.id).join()
  const m2 = E.nextSession(B.BANKS, p0, now + 30 * 60_000, { mode: 'mock', size: 14 }).map((q) => q.id).join()
  ok(m1 !== m2, 'a mock re-run half an hour later asks a different set')
  const rd = E.readiness(B.BANKS, p0, now, P.PAPERWORK.map((x) => x.key))
  ok(rd.overall === 0 && !rd.top.reached && rd.top.oralElements.total === oralEls.length, 'empty progress: 0 ready, top bar counts every oral element')
  // Master everything → top bar reached.
  const pAll = E.emptyProgress()
  for (const q of allQ) pAll.q[q.id] = { box: 5, due: now + 30 * DAY, hist: [{ s: 1, at: now }] }
  for (const t of flown) pAll.flights[t.code] = [fl(1, true, true), fl(3, true)]
  for (const k of E.MOCK_KEYS) pAll.checks[k] = true
  for (const x of P.PAPERWORK) pAll.checks[x.key] = true
  const rAll = E.readiness(B.BANKS, pAll, now, P.PAPERWORK.map((x) => x.key))
  if (!only) ok(rAll.top.reached && rAll.overall > 0.99, `everything mastered: top 1% reached (${rAll.overall.toFixed(3)})`)
  // Mastery is a sample: one level-2+ question mastered proves the element, unless a question on it is currently missed.
  const elT = A.ASEL_TASKS.find((t) => t.code === 'PA.I.B'), elE = elT.elements.find((e) => e.kind === 'K')
  const elQs = E.questionsByElement(allQ).get(elE.code) ?? []
  const deep = elQs.find((q) => q.level >= 2)
  if (deep && elQs.length > 1) {
    const pS = E.emptyProgress(); pS.q[deep.id] = { box: 3, due: now + DAY, hist: [{ s: 1, at: now }] }
    const byElS = E.questionsByElement(allQ)
    ok(E.elementStatus(elE.code, elT, byElS, pS, now) === 'mastered', 'one mastered level-2+ question proves an element')
    const other = elQs.find((q) => q.id !== deep.id)
    pS.q[other.id] = { box: 0, due: now, hist: [{ s: 0, at: now }] }
    ok(E.elementStatus(elE.code, elT, byElS, pS, now) === 'learning', 'a missed question on the element un-proves it until re-passed')
  }
  // A perfect month of "Continue" (reviews due + the paced new ones, every answer right) reaches the oral bar.
  if (!only) {
    const pm = E.emptyProgress(); pm.checkrideOn = '2027-01-05'
    let maxDay = 0
    for (let d = 0; d < 30; d++) {
      const t = Date.UTC(2026, 11, 6 + d, 17)
      const pzm = E.pace(B.BANKS, pm, t)
      const qs = E.nextSession(B.BANKS, pm, t, { size: 200, newCap: pzm.newPerDay })
      maxDay = Math.max(maxDay, qs.length)
      for (const q of qs) pm.q[q.id] = E.grade(pm.q[q.id], 1, t)
    }
    const rm = E.readiness(B.BANKS, pm, Date.UTC(2027, 0, 5, 12), [])
    ok(rm.top.oralElements.done === rm.top.oralElements.total && rm.top.scenarios.done === rm.top.scenarios.total,
      `a perfect month of Continue masters every oral element and a scenario per task (${rm.top.oralElements.done}/${rm.top.oralElements.total}, ${rm.top.scenarios.done}/${rm.top.scenarios.total}, busiest day ${maxDay} answers)`)
  }
}
const junk = E.cleanProgress({ q: { 'ok-id': { box: 9, due: 1, hist: [] }, good: { box: 2, due: 5, hist: [{ s: 2, at: 1 }, 'x'] }, 'BAD ID': {} }, flights: { 'PA.V.A': [{ at: 1, within: 'yes', slipped: ['PA.V.A.S5', 'evil'] }], nope: [] }, checks: { a: true, b: 'true' }, checkrideOn: '2026-12-20' })
ok(!junk.q['ok-id'] && junk.q.good?.hist.length === 1 && junk.q.good.hist[0].s === 1 && !junk.q['BAD ID'], 'stored progress cleaned: bad boxes, ids and history dropped')
ok(junk.flights['PA.V.A'][0].within === false && junk.flights['PA.V.A'][0].slipped.length === 1 && !junk.flights.nope, 'stored flights cleaned')
ok(junk.checks.a === true && junk.checks.b === undefined && junk.checkrideOn === '2026-12-20', 'checks + date kept')
const pc = E.emptyProgress(); pc.checkrideOn = '2026-12-20'
const pz = E.pace(B.BANKS, pc, now)
ok(pz && pz.daysLeft === 14, 'pace: 14 days to Dec 20')
const pzAm = E.pace(B.BANKS, pc, Date.UTC(2026, 11, 6, 8)), pzPm = E.pace(B.BANKS, pc, Date.UTC(2026, 11, 6, 20))
ok(pzAm.daysLeft === pzPm.daysLeft && pzAm.newPerDay === pzPm.newPerDay, 'pace changes at midnight, not at noon')
ok(E.pace(B.BANKS, pc, Date.UTC(2026, 11, 19, 9)).newPerDay === 0 && E.pace(B.BANKS, pc, Date.UTC(2026, 11, 20, 9)).newPerDay === 0, 'no new material the day before the ride or on it')
ok(E.pace(B.BANKS, pc, Date.UTC(2026, 11, 17, 9)).newPerDay <= 30, 'behind schedule, new material is capped')
const pNew = E.emptyProgress(); const nq = allQ[0]
pNew.q[nq.id] = { box: 1, due: now, hist: Array.from({ length: 8 }, (_, k) => ({ s: 1, at: now - k * 60_000 })) }
ok(E.dayStats(pNew, now).newToday === 1, 'a question first met today counts as new however often it was answered')

// ── The countdown plan ──
const plan = PL.buildPlan('2026-12-06', '2027-01-05', null)
ok(plan.length === 30 && plan[0].date === '2026-12-06' && plan.at(-1).date === '2027-01-04', 'a month: 30 plan days ending the day before the ride')
ok(plan[0].phase === 1 && plan.at(-1).phase === 4 && plan.filter((d) => d.phase === 3).length >= 6, 'four phases in order')
ok(plan.at(-1).items.some((i) => i.kind === 'rest') && !plan.at(-1).items.some((i) => i.kind === 'study'), 'last day is light, no new material')
const flights = plan.flatMap((d) => d.items.filter((i) => i.kind === 'flight'))
ok(flights.length >= 8 && flights.length <= 10, 'about two flights a week (' + flights.length + ')')
ok(flights.filter((f) => f.key.endsWith(':mock')).length === 1 && flights.filter((f) => f.key.endsWith(':mock2')).length === 1, 'two full mock checkrides')
const mockAt = plan.findIndex((d) => d.items.some((i) => i.key.endsWith(':flight:mock')))
ok(mockAt >= 15 && mockAt <= 19, 'first mock checkride near 58% of the way (' + mockAt + ')')
const mock2At = plan.findIndex((d) => d.items.some((i) => i.key.endsWith(':flight:mock2')))
ok(mock2At >= 24 && mock2At <= 27, 'second mock near 85%, before the last days (' + mock2At + ')')
for (const [g, keys] of Object.entries(PL.GATE_PAPERS)) ok(keys.every((k) => P.PAPERWORK.some((x) => x.key === k)), 'plan deadline ' + g + ' closes real checklist items')
ok(plan[0].items.some((i) => i.kind === 'gate' && /hours/i.test(i.title)), 'day one: audit hours')
ok(plan.some((d) => d.items.some((i) => i.kind === 'gate' && /IACRA/.test(i.title))), 'an IACRA / endorsement gate')
const studied = new Set(plan.flatMap((d) => d.items.flatMap((i) => i.kind === 'study' ? i.tasks : [])))
ok(A.ASEL_TASKS.every((t) => studied.has(t.code)), 'every ASEL task gets a study day; missing ' + A.ASEL_TASKS.filter((t) => !studied.has(t.code)).map((t) => t.code))
ok(new Set(plan.flatMap((d) => d.items.map((i) => i.key))).size === plan.flatMap((d) => d.items).length, 'plan item keys unique')
ok(PL.buildPlan('2026-12-06', '2026-12-01', null).length === 0 && PL.buildPlan('2026-12-06', null, null).length === 0 && PL.buildPlan('2026-12-06', '2027-12-06', null).length === 0, 'no plan for a past, missing or far date')
ok(PL.buildPlan('2026-12-06', '2026-12-16', null).length === 10, 'a 10-day plan still builds')
const st = PL.planStatus(plan, '2026-12-10')
ok(PL.planStatus(plan, '2026-12-28')?.day?.dayNum === 23 && PL.planStatus(plan, '2026-12-28').day.date === '2026-12-28', 'a plan laid out Dec 6 reads day 23 on Dec 28 (it does not restart)')
ok(st.day?.dayNum === 5 && st.daysLeft === 26, 'status: day 5, 26 days to go')

console.log(`checkride: ${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
