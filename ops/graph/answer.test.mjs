import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Answers, answerForBuild, realDesk, sealProfile } from './answer.mjs'
const HERE = dirname(fileURLToPath(import.meta.url))
import { askProblems, calcProblems, crewFor, chartsHtml, checkerProblems, encodeFields, factChanges, knownNumbers, methodProblems, missingNumbers, LIVE, reportHtml, resultDiff, resultProblems, shareProblems, sharePost, trimLive, trimPlayer, wordProblems } from '../contractor/answer.mjs'

// No Claude, no database, no sandbox: a fake crew and a fake desk. What is
// under test is the rule the mode exists for — code computes every number.

const PLAN = { answerable: true, title: 'WR points against M. Zurek', method: 'Add up started WR points against him each week.', steps: ['Filter PlayerWeek rows'], shows: ['a table'] }
const RESULT = { facts: [{ label: 'WR points per game against M. Zurek', value: 41.27, unit: 'pts' }, { label: 'League average', value: 36.5, unit: 'pts' }], tables: [{ title: 'By week', columns: ['Week', 'WR points'], rows: [[1, 44.1], [2, 38.44]] }], notes: ['11 weeks counted'] }
const WORDS = { headline: 'WRs score 41.3 a game against M. Zurek, above the 36.5 league average.', paragraphs: ['Week 1 was the worst at 44.1.'], caveats: [] }

function fakeDesk(over = {}) {
  const d = {
    disk: {}, shown: [], runs: 0, printed: JSON.stringify(RESULT), snapshot: { at: '2026-11-27T12:00:00Z', count: 300, files: { 'players.json': 300, 'trades.json': 60, 'picks.json': 48, 'weekly-scores.json': 19 } },
    preflight() {},
    async open() { return d.snapshot },
    files(folder) { return Object.keys(d.disk).filter((k) => k.startsWith(`${folder}/`) && !k.slice(folder.length + 1).includes('/')).map((k) => k.slice(folder.length + 1)) },
    read(folder, name) { return d.disk[`${folder}/${name}`] ?? '' },
    write(folder, name, text) { d.disk[`${folder}/${name}`] = text },
    shelve(folder, name) { d.disk[`${folder}/crew/strays/${name}`] = d.disk[`${folder}/${name}`]; delete d.disk[`${folder}/${name}`] },
    run() { d.runs += 1; return typeof d.printed === 'function' ? d.printed(d.runs) : d.printed },
    reopened: [],
    reopen(from, folder) { d.reopened.push({ from, folder }) },
    show(p) { d.shown.push(p) },
    list(dir) { return [...new Set(Object.keys(d.disk).filter((k) => k.startsWith(`${dir}/`) && k.endsWith('/state.json')).map((k) => k.slice(dir.length + 1).split('/')[0]))].sort((x, y) => x.slice(-13).localeCompare(y.slice(-13))) },
    posted: {},
    async post(path, doc) { d.posted[path] = doc },
    async exists(path) { return path in d.posted },
    inbox: [], patches: [],
    async asks() { return d.inbox.map((x) => ({ ...x })) },
    async patch(id, fields) { d.patches.push({ id, ...fields }); Object.assign(d.inbox.find((x) => x.id === id), fields) },
    ...over,
  }
  return d
}

const CALC = "import { readFileSync } from 'node:fs'\nconsole.log(JSON.stringify({facts:[]}))\n"

/** A crew where everything goes right; `over[kind]` replaces one hire's answers (called with its try number). */
function crew(over = {}, deskOver = {}) {
  const desk = fakeDesk(deskOver)
  const calls = []
  const tries = {}
  const hire = async (call) => {
    calls.push(call)
    tries[call.kind] = (tries[call.kind] ?? 0) + 1
    if (over[call.kind]) return { out: await over[call.kind](tries[call.kind], call, desk), cost: 0.25 }
    if (call.kind === 'analyst') return { out: PLAN, cost: 0.25 }
    if (call.kind === 'calculator') { desk.write(call.cwd, 'calc.mjs', CALC); return { out: { done: true, summary: 'adds it up' }, cost: 0.25 } }
    if (call.kind === 'checker') return { out: { pass: true, problems: [], caveats: ['small sample'] }, cost: 0.25 }
    return { out: WORDS, cost: 0.25 }
  }
  const said = []
  const a = new Answers({ dir: '/answers', hire, desk, say: (l) => said.push(l), now: () => new Date('2026-11-27T15:04:00Z') })
  return { a, desk, calls, said, kinds: () => calls.map((c) => c.kind) }
}

// ── the checks ─────────────────────────────────────────────────

test('only the allowed player fields leave the database', () => {
  const doc = { fields: { name: { stringValue: 'Dak Prescott' }, teamName: { stringValue: 'A. Zurek' }, prices: { mapValue: { fields: { 2026: { integerValue: '36' } } } }, ownerEmail: { stringValue: 'someone@example.com' }, uid: { stringValue: 'abc' } } }
  assert.deepEqual(trimPlayer(doc), { name: 'Dak Prescott', teamName: 'A. Zurek', prices: { 2026: 36 } })
})

const fsDoc = (id, o) => ({ name: `projects/x/databases/(default)/documents/c/${id}`, fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : Array.isArray(v) ? { arrayValue: { values: v.map((m) => ({ mapValue: { fields: Object.fromEntries(Object.entries(m).map(([a, b]) => [a, { stringValue: b }])) } })) } } : { stringValue: v }])) })

test('a row carries its id, so a trade can name its player', () => {
  assert.equal(trimLive(LIVE[0], fsDoc('p1', { name: 'Dak Prescott' })).id, 'p1')
})

test('only finished trades leave the database, without the notes', () => {
  const spec = LIVE.find((l) => l.collection === 'trades')
  for (const status of ['pending', 'rejected', 'cancelled', 'countered', 'picksPending']) assert.equal(trimLive(spec, fsDoc('t', { status })), null, status)
  const t = trimLive(spec, fsDoc('t9', { status: 'completed', season: 2026, proposingTeamName: 'Dugan', receivingTeamName: 'Foley', notes: 'do not tell Bill', response: 'ok', cancelReason: 'x', assetsFromProposer: [{ assetType: 'player', assetId: 'p1', displayName: 'A Player', proposerUid: 'abc' }] }))
  assert.deepEqual(t, { id: 't9', season: 2026, status: 'completed', proposingTeamName: 'Dugan', receivingTeamName: 'Foley', assetsFromProposer: [{ assetType: 'player', assetId: 'p1', displayName: 'A Player' }], assetsFromReceiver: [] })
})

test('the live list never names a collection that holds member data', () => {
  const names = LIVE.map((l) => l.collection)
  assert.deepEqual(names, ['players', 'trades', 'draftPicks', 'weeklyScores'])
  for (const l of LIVE) assert.ok(l.fields.every((f) => !/email|uid|notes|token/i.test(f)), l.collection)
})

test('a calculation may read files and nothing else', () => {
  assert.deepEqual(calcProblems(CALC), [])
  assert.match(calcProblems('')[0], /missing/)
  assert.match(calcProblems("import { execSync } from 'node:child_process'")[0], /only node:fs and node:path/)
  assert.ok(calcProblems("const r = await fetch('https://x')").some((p) => /network/.test(p)))
  assert.ok(calcProblems("import fs from 'node:fs'\nfs.writeFileSync('a','b')").some((p) => /writes or deletes/.test(p)))
  assert.ok(calcProblems('const k = process.env.HOME').some((p) => /environment/.test(p)))
  assert.ok(calcProblems("const m = await import('node:http')").length > 0)
})

test('the sandbox denies the network, writes, and reads outside the folder', () => {
  const p = sealProfile('/Users/x/out/answers/q', '/Users/x', '/Users/x/.nvm/v22')
  assert.match(p, /\(deny network\*\)/)
  assert.match(p, /\(deny file-write\*\)/)
  assert.match(p, /\(deny file-read\* \(subpath "\/Users\/x"\)\)\(allow file-read\* \(subpath "\/Users\/x\/out\/answers\/q"\)/)
  // Node lstat-s every folder above its script: those may be stat-ed, nothing more.
  assert.match(p, /\(allow file-read-metadata \(literal "\/Users\/x"\) .*\(literal "\/Users\/x\/out\/answers"\)\)$/)
  assert.doesNotMatch(p, /file-read-metadata[^)]*\(literal "\/Users"\)/)
})

test('an output with a hole in it is refused', () => {
  assert.deepEqual(resultProblems(RESULT), [])
  assert.match(resultProblems([])[0], /one JSON object/)
  assert.match(resultProblems({ facts: [], tables: [] })[0], /empty/)
  assert.match(resultProblems({ facts: [{ label: 'x', value: null }] })[0], /not \{label, value\}/) // NaN prints as null
  assert.match(resultProblems({ tables: [{ title: 't', columns: ['a', 'b'], rows: [['x']] }] })[0], /does not match its columns/)
  assert.match(resultProblems({ tables: [{ title: 't', columns: ['a'], rows: Array.from({ length: 201 }, () => [1]) }] })[0], /200 at most/)
})

test('a number in the words must come from the calculation', () => {
  assert.deepEqual(wordProblems(WORDS, RESULT, 'WR scores vs M. Zurek'), [])
  // rounded is fine, invented is not
  assert.deepEqual(wordProblems({ headline: 'About 41 a game.', paragraphs: ['Against 37 for the league.'] }, RESULT), [])
  assert.match(wordProblems({ headline: 'That is 4.77 more than average.', paragraphs: ['x'] }, RESULT)[0], /4\.77/)
  // a number you typed in the question may be repeated
  assert.deepEqual(wordProblems({ headline: 'In 2026 it was 41.27.', paragraphs: ['x'] }, RESULT, 'best of 2026'), [])
  assert.match(wordProblems({ headline: 'In 2025 it was 41.27.', paragraphs: ['x'] }, RESULT, 'best of 2026')[0], /2025/)
  assert.match(wordProblems({ headline: 'x', paragraphs: [] }, RESULT)[0], /headline and at least one paragraph/)
  assert.ok(knownNumbers(RESULT).includes(11)) // counted in a note
})

test('an analyst may refuse, but must say why or what to ask', () => {
  assert.deepEqual(methodProblems(PLAN), [])
  assert.deepEqual(methodProblems({ answerable: false, ask: ['What counts as a bust?'] }), [])
  assert.match(methodProblems({ answerable: false })[0], /no reason or question/)
  assert.ok(methodProblems({ answerable: true, title: 'x' }).length === 2)
  assert.match(checkerProblems({ pass: false, problems: [] })[0], /named no problem/)
})

// ── the crew ───────────────────────────────────────────────────

test('a clean run: analyst, calculator, checker, writer — and the report shows the numbers', async () => {
  const { a, desk, kinds } = crew()
  assert.equal(await a.ask('WR scores vs M. Zurek'), 0)
  assert.deepEqual(kinds(), ['analyst', 'calculator', 'checker', 'writer'])
  assert.equal(a.state.status, 'done')
  assert.equal(desk.runs, 1) // the contractor ran the calculation itself
  const html = desk.read(a.state.folder, 'report.html')
  assert.match(html, /41\.27/)
  assert.match(html, /above the 36\.5 league average/)
  assert.match(html, /small sample/)
  assert.match(html, /build --answer wr-scores-vs-m-zurek-20261127-1504/)
  assert.deepEqual(desk.shown, [join(a.state.folder, 'report.html')])
  assert.deepEqual(JSON.parse(desk.read(a.state.folder, 'result.json')), RESULT)
})

test('an undefined term stops the crew and puts the question in the report', async () => {
  const { a, desk, kinds } = crew({ analyst: () => ({ answerable: false, ask: ['What counts as a "bust"?'] }) })
  assert.equal(await a.ask('who was the biggest bust'), 1)
  assert.deepEqual(kinds(), ['analyst'])
  assert.equal(a.state.status, 'needs-you')
  assert.match(desk.read(a.state.folder, 'report.html'), /What counts as a &quot;bust&quot;\?/)
})

test('the numbers are what the sealed run printed, never what the calculator said', async () => {
  const { a } = crew({ calculator: (n, call, desk) => { desk.write(call.cwd, 'calc.mjs', CALC); return { done: true, summary: 'The answer is 99.9 points' } } })
  await a.ask('q')
  assert.deepEqual(a.state.result, RESULT)
  assert.doesNotMatch(JSON.stringify(a.state.result), /99\.9/)
})

test('a calculation that will not run gets one retry, then the crew stops', async () => {
  const one = crew({}, { printed: (n) => { if (n === 1) throw Object.assign(new Error('x'), { stderr: 'ReferenceError: rows is not defined' }); return JSON.stringify(RESULT) } })
  assert.equal(await one.a.ask('q'), 0)
  assert.match(one.calls[2].prompt, /REJECTED[\s\S]*rows is not defined/)
  const two = crew({}, { printed: () => 'not json' })
  assert.equal(await two.a.ask('q'), 1)
  assert.equal(two.a.state.status, 'stopped')
  assert.deepEqual(two.kinds(), ['analyst', 'calculator', 'calculator'])
})

// The trade question's first real run died here: the calculator left a scratch
// file it had no way to delete, and was rejected twice for it.
test('a scratch file the calculator leaves is shelved, not held against it; forbidden code is refused before anything runs', async () => {
  const extra = crew({ calculator: (n, call, desk) => { desk.write(call.cwd, 'calc.mjs', CALC); desk.write(call.cwd, 'inspect.mjs', 'x'); return { done: true, summary: 's' } } })
  assert.equal(await extra.a.ask('q'), 0)
  assert.deepEqual(extra.kinds(), ['analyst', 'calculator', 'checker', 'writer'])
  const folder = extra.a.state.folder
  assert.equal(extra.desk.disk[`${folder}/inspect.mjs`], undefined)
  assert.equal(extra.desk.disk[`${folder}/crew/strays/inspect.mjs`], 'x')
  assert.ok(extra.said.some((l) => /left inspect\.mjs behind/.test(l)))
  const net = crew({ calculator: (n, call, desk) => { desk.write(call.cwd, 'calc.mjs', "await fetch('https://x')"); return { done: true, summary: 's' } } })
  assert.equal(await net.a.ask('q'), 1)
  assert.equal(net.desk.runs, 0)
})

test('the checker gets one fix out of the calculator; doubts that survive lead the report', async () => {
  const fixed = crew({ checker: (n) => (n === 1 ? { pass: false, problems: ['bench players are counted'] } : { pass: true, problems: [] }) })
  assert.equal(await fixed.a.ask('q'), 0)
  assert.deepEqual(fixed.kinds(), ['analyst', 'calculator', 'checker', 'calculator', 'checker', 'writer'])
  assert.match(fixed.calls[3].prompt, /found it WRONG[\s\S]*bench players are counted/)
  assert.deepEqual(fixed.a.state.openProblems, [])

  const stuck = crew({ checker: () => ({ pass: false, problems: ['playoff weeks are mixed in'] }) })
  assert.equal(await stuck.a.ask('q'), 0)
  assert.equal(stuck.kinds().filter((k) => k === 'calculator').length, 2) // one fix, not a loop
  assert.match(stuck.desk.read(stuck.a.state.folder, 'report.html'), /The checker still doubts this[\s\S]*playoff weeks are mixed in/)
})

test('a write-up with an invented number is dropped; the numbers still ship', async () => {
  const { a, desk, kinds } = crew({ writer: () => ({ headline: 'He allows 55.5 a game.', paragraphs: ['x'] }) })
  assert.equal(await a.ask('q'), 0)
  assert.equal(kinds().filter((k) => k === 'writer').length, 2)
  assert.equal(a.state.words, null)
  const html = desk.read(a.state.folder, 'report.html')
  assert.doesNotMatch(html, /55\.5/)
  assert.match(html, /41\.27/)
  assert.match(html, /write-up was thrown away/)
})

test('no roster snapshot: the crew is told, and the run goes on from the league files', async () => {
  const { a, calls } = crew({}, { snapshot: { missing: 'gcloud login expired' } })
  assert.equal(await a.ask('q'), 0)
  assert.equal(a.state.snapshot, null)
  assert.match(calls[0].prompt, /players\.json`.* are MISSING/)
  assert.match(a.state.log.join('\n'), /could NOT be read \(gcloud login expired\)/)
})

test('signed out: it stops before hiring anyone', async () => {
  const { a, kinds } = crew({}, { preflight() { throw new (class extends Error {})('nope') } })
  assert.equal(await a.ask('q'), 1)
  assert.deepEqual(kinds(), [])
})

test('the report escapes what the crew wrote', () => {
  const html = reportHtml({ id: 'x', question: '<script>alert(1)</script>', status: 'done', log: [], plan: PLAN, result: { facts: [{ label: '<b>x</b>', value: 1 }], tables: [] }, words: { headline: '<img src=x>', paragraphs: ['p'] }, openProblems: [], snapshot: null })
  assert.doesNotMatch(html, /<script>alert|<img src=x>|<b>x<\/b>/)
})

test('an answer becomes a build request with its calculation attached', () => {
  const dir = mkdtempSync(join(tmpdir(), 'answers-'))
  mkdirSync(join(dir, 'a1'))
  writeFileSync(join(dir, 'a1/state.json'), JSON.stringify({ id: 'a1', status: 'done', question: 'WR scores vs M. Zurek', plan: PLAN }))
  writeFileSync(join(dir, 'a1/calc.mjs'), CALC)
  const got = answerForBuild(dir, 'a1')
  assert.match(got.request, /for the whole league: "WR scores vs M\. Zurek"/)
  assert.equal(got.attach['calc.mjs'], CALC)
  assert.match(got.attach['method.md'], /Add up started WR points/)
  assert.throws(() => answerForBuild(dir, 'nope'), /no answer called nope/)
  writeFileSync(join(dir, 'a1/state.json'), JSON.stringify({ id: 'a1', status: 'stopped' }))
  assert.throws(() => answerForBuild(dir, 'a1'), /never finished/)
})

test('the real sandbox blocks a write, the network and a read outside the folder', { skip: process.platform !== 'darwin' }, () => {
  const folder = mkdtempSync(join(tmpdir(), 'seal-'))
  writeFileSync(join(folder, 'calc.mjs'), `import { readFileSync, writeFileSync } from 'node:fs'
let w = 'blocked', n = 'blocked', r = 'blocked'
try { writeFileSync('x.txt', 'hi'); w = 'WROTE' } catch {}
try { await fetch('https://example.com'); n = 'NET' } catch {}
try { readFileSync(${JSON.stringify(join(process.env.HOME, '.zshrc'))}); r = 'READ' } catch {}
console.log(JSON.stringify({ w, n, r, self: readFileSync('calc.mjs', 'utf8').length > 0 }))`)
  assert.deepEqual(JSON.parse(realDesk().run(folder)), { w: 'blocked', n: 'blocked', r: 'blocked', self: true })
  assert.equal(readFileSync(join(folder, 'calc.mjs'), 'utf8').length > 0, true)
})

// The keeper question's first real run died here: answers live under the home
// folder, and Node could not even find calc.mjs with every folder above it denied.
test('the real sandbox runs a calculation that lives under the home folder', { skip: process.platform !== 'darwin' || !HERE.startsWith(process.env.HOME ?? '\0') }, () => {
  mkdirSync(join(HERE, '../../out'), { recursive: true })
  const folder = mkdtempSync(join(HERE, '../../out/seal-'))
  try {
    writeFileSync(join(folder, 'calc.mjs'), `import { readFileSync, readdirSync } from 'node:fs'
let r = 'blocked', l = 'blocked'
try { readFileSync(${JSON.stringify(join(process.env.HOME, '.zshrc'))}); r = 'READ' } catch {}
try { readdirSync(${JSON.stringify(process.env.HOME)}); l = 'LISTED' } catch {}
console.log(JSON.stringify({ r, l }))`)
    assert.deepEqual(JSON.parse(realDesk().run(folder)), { r: 'blocked', l: 'blocked' })
  } finally { rmSync(folder, { recursive: true, force: true }) }
})

// ── charts ─────────────────────────────────────────────────────

const CHARTED = { ...RESULT, charts: [{ title: 'WR points by week', type: 'line', table: 'By week', label: 'Week', value: 'WR points' }] }

test('a chart is only the name of a table and two of its columns — it cannot carry a number of its own', () => {
  assert.deepEqual(resultProblems(CHARTED), [])
  const bad = (c) => resultProblems({ ...RESULT, charts: [c] })
  assert.match(bad({ title: 'x', type: 'pie', table: 'By week', label: 'Week', value: 'WR points' })[0], /type must be one of bar, line/)
  assert.match(bad({ title: 'x', type: 'bar', table: 'Not a table', label: 'Week', value: 'WR points' })[0], /exact title of one of your tables/)
  assert.match(bad({ title: 'x', type: 'bar', table: 'By week', label: 'Week', value: 'Nope' })[0], /exact title/)
  assert.match(resultProblems({ ...RESULT, tables: [{ title: 'By week', columns: ['Week', 'Who'], rows: [[1, 'a'], [2, 'b']] }], charts: [{ title: 'x', type: 'bar', table: 'By week', label: 'Week', value: 'Who' }] })[0], /not a number in every row/)
  assert.match(resultProblems({ ...RESULT, charts: Array.from({ length: 5 }, () => CHARTED.charts[0]) })[0], /4 at most/)
})

test('the report draws the chart from the table, with every value it shows taken from a row', () => {
  const line = chartsHtml(CHARTED)
  assert.match(line, /<figure class="chart"><figcaption>WR points by week<\/figcaption><svg/)
  assert.match(line, /<title>1: 44\.10<\/title>/)
  const bar = chartsHtml({ tables: [{ title: 'T', columns: ['Player', 'Value'], rows: [['A <b>', 5.8], ['B', -1.36], ...Array.from({ length: 20 }, (_, i) => [`P${i}`, 1])] }], charts: [{ title: 'Value', type: 'bar', table: 'T', label: 'Player', value: 'Value' }] })
  assert.match(bar, /A &lt;b&gt;/) // a name is text, never markup
  assert.match(bar, /class="neg"/)
  assert.equal((bar.match(/class="bar"/g) ?? []).length, 15)
  assert.match(bar, /First 15 of 22 rows/)
  assert.equal(chartsHtml(RESULT), '')
})

// ── follow-ups ─────────────────────────────────────────────────

async function finished(over = {}, deskOver = {}) {
  const c = crew(over, deskOver)
  assert.equal(await c.a.ask('how do WRs score against M. Zurek'), 0)
  return c
}

test('a follow-up starts from the checked calculation and tells the crew what was asked before', async () => {
  const c = await finished()
  const first = c.a.state.id
  c.a.now = () => new Date('2026-11-28T09:00:00Z')
  let onDesk = null
  const calls0 = c.calls.length
  const hire0 = c.a.hire
  c.a.hire = async (call) => { if (call.kind === 'calculator') onDesk = c.desk.read(call.cwd, 'calc.mjs'); return hire0(call) }
  assert.equal(await c.a.ask('now only RBs', { after: 'last' }), 0)
  assert.equal(onDesk, CALC) // there before the calculator wrote a line
  const [analyst, calculator] = c.calls.slice(calls0)
  assert.match(analyst.prompt, /FOLLOW-UP[\s\S]*how do WRs score against M\. Zurek[\s\S]*Add up started WR points/)
  assert.match(calculator.prompt, /ALREADY in this folder as `calc\.mjs`/)
  assert.equal(c.a.state.after.id, first)
  assert.match(c.desk.read(c.a.state.folder, 'report.html'), /A follow-up to: how do WRs score against M\. Zurek/)
})

test('a follow-up to an answer that never finished, or does not exist, hires no one', async () => {
  const c = crew({ analyst: () => ({ answerable: false, reason: 'undefined term' }) })
  assert.equal(await c.a.ask('q'), 1)
  const n = c.calls.length
  assert.equal(await c.a.ask('and RBs?', { after: c.a.state.id }), 1)
  assert.equal(await c.a.ask('and RBs?', { after: 'last' }), 1)
  assert.equal(await c.a.ask('and RBs?', { after: 'no-such-answer' }), 1)
  assert.equal(c.calls.length, n)
})

// ── refresh and the weekly list ────────────────────────────────

test('a refresh re-runs the checked calculation on fresh data, hires no one, and says what moved', async () => {
  const c = await finished()
  const first = c.a.state.id, hires = c.calls.length
  c.a.now = () => new Date('2026-12-01T06:00:00Z')
  c.desk.printed = JSON.stringify({ ...RESULT, facts: [{ label: 'WR points per game against M. Zurek', value: 43.5, unit: 'pts' }, RESULT.facts[1]] })
  assert.equal(await c.a.refresh(first), 0)
  assert.equal(c.calls.length, hires)
  assert.notEqual(c.a.state.id, first)
  assert.deepEqual(c.a.state.changes, [{ label: 'WR points per game against M. Zurek', was: 41.27, now: 43.5, unit: 'pts' }])
  assert.equal(c.a.state.words, null) // last week's words would carry last week's numbers
  const html = c.desk.read(c.a.state.folder, 'report.html')
  assert.match(html, /Since last time[\s\S]*41\.27[\s\S]*43\.50/)
  assert.match(html, /No crew was hired/)
  assert.doesNotMatch(html, /thrown away/)
  assert.deepEqual(factChanges(RESULT, RESULT), [])
})

test('a refresh whose calculation no longer runs stops and says so', async () => {
  const c = await finished()
  c.a.now = () => new Date('2026-12-01T06:00:00Z')
  c.desk.printed = () => { throw Object.assign(new Error('x'), { stderr: 'TypeError: row is undefined' }) }
  assert.equal(await c.a.refresh('last'), 1)
  assert.equal(c.a.state.status, 'stopped')
  assert.match(c.said.at(-1), /no longer runs on today.s data.*row is undefined/)
})

test('the weekly list: add once, run refreshes each and remembers the newest run, a stopped one keeps its place', async () => {
  const c = await finished()
  const first = c.a.state.id
  assert.equal(c.a.repeat('add', first), 0)
  assert.equal(c.a.repeat('add', first), 0)
  assert.equal(c.a.repeats().length, 1)
  c.a.now = () => new Date('2026-12-01T06:00:00Z')
  const run = await c.a.repeatRun()
  assert.equal(run.done.length, 1)
  assert.notEqual(c.a.repeats()[0].id, first)
  const second = c.a.repeats()[0].id
  c.a.now = () => new Date('2026-12-08T06:00:00Z')
  c.desk.printed = 'not json'
  const bad = await c.a.repeatRun()
  assert.equal(bad.stopped.length, 1)
  assert.equal(c.a.repeats()[0].id, second)
  assert.equal(c.a.repeat('remove', '1'), 0)
  assert.deepEqual(c.a.repeats(), [])
  assert.deepEqual(await c.a.repeatRun(), { done: [], stopped: [] })
})

// ── sharing ────────────────────────────────────────────────────

test('share shows the post and writes nothing until told yes; then it posts once', async () => {
  const c = await finished()
  const id = c.a.state.id
  assert.equal(await c.a.share(id), 0)
  assert.deepEqual(c.desk.posted, {})
  assert.ok(c.said.some((l) => l.includes(WORDS.headline)))
  assert.match(c.said.at(-1), /WHOLE LEAGUE[\s\S]*Nothing was posted[\s\S]*--yes/)
  assert.equal(await c.a.share(id, { yes: true }), 0)
  const post = c.desk.posted[`leagueFeed/answer-${id}`]
  assert.equal(post.title, WORDS.headline)
  assert.equal(post.hidden, false) // the members' query filters on it
  assert.equal(post.type, 'answer')
  assert.equal(await c.a.share(id, { yes: true }), 1) // never overwrites a post he may have edited
})

test('an answer the checker doubts, or one with no write-up, is never shared', async () => {
  const doubted = await finished({ checker: () => ({ pass: false, problems: ['wrong denominator'] }) })
  assert.equal(await doubted.a.share('last', { yes: true }), 1)
  assert.deepEqual(doubted.desk.posted, {})
  const c = await finished()
  c.a.now = () => new Date('2026-12-01T06:00:00Z')
  await c.a.refresh('last')
  assert.match(shareProblems(c.a.state)[0], /no write-up/)
  assert.equal(await c.a.share(c.a.state.id, { yes: true }), 1)
  assert.deepEqual(c.desk.posted, {})
})

test("a feed post is written in Firestore's own shapes, dates as timestamps", () => {
  const f = encodeFields(sharePost({ id: 'a1', question: 'q', words: { headline: 'H', paragraphs: ['one', 'two'], caveats: ['through week 11'] }, plan: { title: 'T' } }, '2026-11-28T10:00:00.000Z'))
  assert.deepEqual(f.publishedAt, { timestampValue: '2026-11-28T10:00:00.000Z' })
  assert.deepEqual(f.hidden, { booleanValue: false })
  assert.deepEqual(f.week, { nullValue: null })
  assert.equal(f.body.stringValue, 'one\n\ntwo\n\nWorth knowing: through week 11')
  assert.deepEqual(f.facts.mapValue.fields.answerId, { stringValue: 'a1' })
})

// ── asking from the phone ──────────────────────────────────────

test('the inbox answers what is waiting and writes the report back to the request', async () => {
  const c = crew()
  c.desk.inbox.push({ id: 'r1', question: 'how do WRs score against M. Zurek', status: 'asked', askedAt: '2026-11-28T15:00:00Z' }, { id: 'r0', question: 'old', status: 'done', askedAt: '2026-11-27T15:00:00Z' })
  assert.deepEqual(await c.a.inbox(), { waiting: 1, answered: 1 })
  assert.deepEqual(c.desk.patches.map((p) => `${p.id}:${p.status}`), ['r1:working', 'r1:done'])
  const done = c.desk.inbox[0]
  assert.equal(done.headline, WORDS.headline)
  assert.equal(done.answerId, c.a.state.id)
  assert.match(done.reportHtml, /<!doctype html>[\s\S]*WR points against M\. Zurek/)
  assert.equal(done.question, 'how do WRs score against M. Zurek') // the request's own words are never rewritten
})

test('a follow-up from the phone stands on the earlier answer; a question for the commissioner comes back as one', async () => {
  const c = await finished()
  const first = c.a.state.id
  c.a.now = () => new Date('2026-11-28T16:00:00Z')
  c.desk.inbox.push({ id: 'r2', question: 'now only RBs', after: first, status: 'asked', askedAt: '2026-11-28T15:59:00Z' })
  await c.a.inbox()
  assert.equal(c.a.state.after.id, first)
  assert.equal(c.desk.inbox[0].status, 'done')
  const stuck = crew({ analyst: () => ({ answerable: false, reason: '', ask: ['What counts as a bust?'] }) })
  stuck.desk.inbox.push({ id: 'r3', question: 'who was the biggest bust', status: 'asked', askedAt: '2026-11-28T15:00:00Z' })
  await stuck.a.inbox()
  assert.equal(stuck.desk.inbox[0].status, 'needs-you')
  assert.equal(stuck.desk.inbox[0].note, 'What counts as a bust?')
})

test('the inbox refuses a bad request without hiring, closes a run the Mac died in, and takes three a knock', async () => {
  const c = crew()
  c.a.now = () => new Date('2026-11-28T16:00:00Z')
  c.desk.inbox.push(
    { id: 'dead', question: 'q', status: 'working', startedAt: '2026-11-28T14:00:00Z', askedAt: '2026-11-28T13:59:00Z' },
    { id: 'live', question: 'q', status: 'working', startedAt: '2026-11-28T15:50:00Z', askedAt: '2026-11-28T15:49:00Z' },
    { id: 'long', question: 'x'.repeat(501), status: 'asked', askedAt: '2026-11-28T15:51:00Z' },
    { id: 'lost', question: 'and RBs?', after: 'no-such-answer', status: 'asked', askedAt: '2026-11-28T15:52:00Z' },
  )
  await c.a.inbox()
  const by = Object.fromEntries(c.desk.inbox.map((x) => [x.id, x]))
  assert.equal(by.dead.status, 'stopped')
  assert.match(by.dead.note, /Ask it again/)
  assert.equal(by.live.status, 'working')
  assert.equal(by.long.status, 'stopped')
  assert.match(by.lost.note, /does not have/)
  assert.equal(c.calls.length, 0)
  assert.match(askProblems({ question: 'q', after: '../../etc' })[0], /follow-up/)
  const many = crew()
  for (let i = 0; i < 5; i++) many.desk.inbox.push({ id: `m${i}`, question: `q${i}`, status: 'asked', askedAt: `2026-11-28T15:0${i}:00Z` })
  let t = 0
  many.a.now = () => new Date(Date.UTC(2026, 10, 28, 16, t++))
  assert.deepEqual(await many.a.inbox(), { waiting: 3, answered: 3 })
  assert.deepEqual(many.desk.inbox.map((x) => x.status), ['done', 'done', 'done', 'asked', 'asked'])
})

// ── the answer key ─────────────────────────────────────────────

test('resultDiff: the same output is no difference; a moved fact, a lost table and a changed row are each named', () => {
  assert.deepEqual(resultDiff(RESULT, JSON.parse(JSON.stringify(RESULT))), [])
  const moved = JSON.parse(JSON.stringify(RESULT))
  moved.facts[0].value = 40
  moved.tables[0].rows[1] = [2, 39]
  const d = resultDiff(RESULT, moved)
  assert.match(d[0], /was 41.27, now 40/)
  assert.match(d[1], /row 2 was/)
  assert.match(resultDiff(RESULT, { facts: RESULT.facts, tables: [] })[0], /"By week" is gone/)
  assert.match(resultDiff(RESULT, { facts: [RESULT.facts[1]], tables: RESULT.tables })[0], /is gone \(was 41.27\)/)
})

test('missingNumbers ignores wording: a number counts wherever the new result holds it', () => {
  const reworded = { facts: [{ label: 'Zurek allows to WRs', value: 41.27 }], tables: [{ title: 'x', columns: ['a', 'b'], rows: [['League', 36.5]] }] }
  assert.deepEqual(missingNumbers(RESULT, reworded), [])
  assert.deepEqual(missingNumbers(RESULT, { facts: [{ label: 'a', value: 41.3 }], tables: [] }).map((m) => m.value), [41.27, 36.5])
})

test('the key: only a finished, undoubted answer goes on it, once; removing leaves the answer alone', async () => {
  const c = crew()
  assert.equal(c.a.key('add', 'last'), 1)
  await c.a.ask('WR points against M. Zurek')
  const id = c.a.state.id
  assert.equal(c.a.key('add', 'last'), 0)
  assert.equal(c.a.key('add', id), 0)
  assert.deepEqual(c.a.keys().map((k) => k.id), [id])
  assert.equal(c.a.key('list'), 0)
  assert.match(c.said.at(-1), /1\. WR points against M\. Zurek/)
  assert.equal(c.a.key('remove', '1'), 0)
  assert.deepEqual(c.a.keys(), [])
  assert.ok(c.desk.read(`/answers/${id}`, 'result.json'))

  const doubted = crew({ checker: () => ({ pass: false, problems: ['it counts bench points'], caveats: [] }) })
  await doubted.a.ask('WR points against M. Zurek')
  assert.equal(doubted.a.key('add', 'last'), 1)
  assert.match(doubted.said.at(-1), /checker still doubts/)
})

test('the exam re-runs each approved calculation in its own folder, hires no one, and names what moved', async () => {
  const c = crew()
  await c.a.ask('WR points against M. Zurek')
  c.a.key('add', 'last')
  const hired = c.calls.length, files = Object.keys(c.desk.disk).length
  let r = await c.a.exam()
  assert.equal(r.passed.length, 1)
  assert.equal(r.failed.length, 0)
  const moved = JSON.parse(JSON.stringify(RESULT))
  moved.facts[1].value = 30
  c.desk.printed = JSON.stringify(moved)
  r = await c.a.exam()
  assert.equal(r.failed.length, 1)
  assert.match(r.failed[0].why[0], /League average" was 36.5, now 30/)
  c.desk.printed = () => { throw new Error('ReferenceError: x is not defined') }
  r = await c.a.exam()
  assert.match(r.failed[0].why[0], /no longer runs/)
  assert.equal(c.calls.length, hired)
  assert.equal(Object.keys(c.desk.disk).length, files)
})

test('an empty key is said plainly, not passed', async () => {
  const c = crew()
  const r = await c.a.exam()
  assert.deepEqual(r, { passed: [], failed: [] })
  assert.match(c.said.at(-1), /answer key is empty/)
  assert.equal(await c.a.examFull('1'), 2)
})

test('the full exam asks again on the approved answer\'s data and fails when an approved number does not come back', async () => {
  const c = crew()
  await c.a.ask('WR points against M. Zurek')
  const id = c.a.state.id
  c.a.key('add', 'last')
  c.a.now = () => new Date('2026-11-28T09:00:00Z')
  assert.equal(await c.a.examFull('1'), 0)
  assert.deepEqual(c.desk.reopened.map((x) => x.from), [`/answers/${id}`])
  assert.notEqual(c.a.state.id, id)
  assert.deepEqual(c.a.state.exam, { of: id, missing: [] })
  assert.match(reportHtml(c.a.state), /every approved number came back/)

  c.a.now = () => new Date('2026-11-28T10:00:00Z')
  const moved = JSON.parse(JSON.stringify(RESULT))
  moved.facts[0].value = 39.9
  c.desk.printed = JSON.stringify(moved)
  assert.equal(await c.a.examFull(id), 1)
  assert.deepEqual(c.a.state.exam.missing, [{ label: 'WR points per game against M. Zurek', value: 41.27 }])
  assert.match(reportHtml(c.a.state), /1 approved number\(s\) did NOT come back/)
})

// ── a crew chosen for the question ─────────────────────────────

test('crewFor: one calculator and a writer unless the analyst says otherwise; --twice overrides; a choice needs a reason', () => {
  assert.deepEqual(crewFor(PLAN), { second: false, writer: true, why: '' })
  assert.deepEqual(crewFor({ ...PLAN, crew: { second: true, writer: false, why: 'a ranking' } }), { second: true, writer: false, why: 'a ranking' })
  assert.equal(crewFor(PLAN, { twice: true }).second, true)
  assert.match(crewFor(PLAN, { twice: true }).why, /you asked/)
  assert.equal(crewFor({ ...PLAN, crew: 'two' }).second, false)
  assert.match(methodProblems({ ...PLAN, crew: { second: true } })[0], /crew\.why/)
  assert.match(methodProblems({ ...PLAN, crew: ['second'] })[0], /must be/)
  assert.deepEqual(methodProblems({ ...PLAN, crew: { second: false } }), [])
})

test('an ordinary question hires no second calculator', async () => {
  const c = crew()
  assert.equal(await c.a.ask('WR points against M. Zurek'), 0)
  assert.deepEqual(c.kinds(), ['analyst', 'calculator', 'checker', 'writer'])
  assert.equal(c.a.state.second, undefined)
  assert.equal(c.desk.reopened.length, 0)
})

test('the second calculator works first, in its own folder, and agreement is recorded', async () => {
  const c = crew({ analyst: () => ({ ...PLAN, crew: { second: true, why: 'a ranking someone will act on' } }) })
  assert.equal(await c.a.ask('WR points against M. Zurek'), 0)
  const id = c.a.state.id
  assert.deepEqual(c.kinds(), ['analyst', 'calculator', 'calculator', 'checker', 'writer'])
  assert.equal(c.calls[1].cwd, `/answers/${id}-second`)
  assert.equal(c.calls[2].cwd, `/answers/${id}`)
  assert.match(c.calls[1].prompt, /You are the SECOND calculator/)
  assert.doesNotMatch(c.calls[2].prompt, /SECOND calculator/)
  assert.deepEqual(c.desk.reopened, [{ from: `/answers/${id}`, folder: `/answers/${id}-second` }])
  assert.deepEqual(c.a.state.second, { missing: [], extra: [], agreed: 2 })
  assert.ok(c.desk.read(`/answers/${id}`, 'second-calc.mjs'))
  assert.doesNotMatch(c.calls[3].prompt, /did NOT reach the same numbers/)
  assert.match(reportHtml(c.a.state), /Worked out twice: a second calculator, working alone, reached the same 2 headline/)
  assert.deepEqual(c.desk.list('/answers'), [id])
})

test('when the two part, the checker is shown both and the report says so', async () => {
  const other = JSON.parse(JSON.stringify(RESULT))
  other.facts[0].value = 39.9
  const c = crew({ analyst: () => PLAN }, { printed: (n) => JSON.stringify(n === 1 ? other : RESULT) })
  assert.equal(await c.a.ask('WR points against M. Zurek', { twice: true }), 0)
  const checker = c.calls.find((x) => x.kind === 'checker')
  assert.match(checker.prompt, /did NOT reach the same numbers/)
  assert.match(checker.prompt, /WR points per game against M\. Zurek: 41\.27/)
  assert.match(checker.prompt, /WR points per game against M\. Zurek: 39\.9/)
  assert.deepEqual(c.a.state.second.missing.map((m) => m.value), [41.27])
  assert.deepEqual(c.a.state.second.extra.map((m) => m.value), [39.9])
  assert.match(reportHtml(c.a.state), /the two did not fully agree/)
})

test('a second calculator that cannot finish does not stop the answer', async () => {
  let n = 0
  const c = crew({ calculator: (t, call, desk) => { n += 1; if (n <= 2) return { done: false, summary: '', notes: 'stuck' }; desk.write(call.cwd, 'calc.mjs', CALC); return { done: true, summary: 'ok' } } })
  assert.equal(await c.a.ask('WR points against M. Zurek', { twice: true }), 0)
  assert.deepEqual(c.a.state.second, { failed: true })
  assert.equal(c.a.state.status, 'done')
  assert.match(reportHtml(c.a.state), /rests on one calculation/)
})

test('writer: false gives numbers only', async () => {
  const c = crew({ analyst: () => ({ ...PLAN, crew: { writer: false, why: 'a plain lookup' } }) })
  assert.equal(await c.a.ask('WR points against M. Zurek'), 0)
  assert.deepEqual(c.kinds(), ['analyst', 'calculator', 'checker'])
  assert.equal(c.a.state.words, null)
})

test('signed out part-way through stops at once and says how to sign in, without burning a retry', async () => {
  const c = crew({ calculator: () => { throw new Error('claude gave no usable answer: Not logged in · Please run /login') } })
  assert.equal(await c.a.ask('WR points against M. Zurek'), 1)
  assert.deepEqual(c.kinds(), ['analyst', 'calculator'])
  assert.match(c.said.at(-1), /signed out on this Mac part-way through — run `claude auth login`/)
})

// ── learning ───────────────────────────────────────────────────
import { addLessons, standing, lessonKey, prHistoryText, examplesNote } from '../contractor/learn.mjs'

test('the same mistake with different names and numbers is one lesson; it stands only after two different questions', () => {
  assert.equal(lessonKey('calc.mjs may import only node:fs — it imports node:url'), lessonKey('calc.mjs may import only node:fs — it imports node:os'))
  let log = addLessons([], { answer: 'a1', role: 'calculator', source: 'code', problems: ['it imports `node:url`', 'the session did not finish: timeout'], at: 't' })
  assert.equal(log.length, 1) // a dead session is nobody's mistake
  log = addLessons(log, { answer: 'a1', role: 'calculator', source: 'code', problems: ['it imports `node:os`'], at: 't' })
  assert.deepEqual(standing(log, 'calculator'), []) // twice in ONE answer is one question
  log = addLessons(log, { answer: 'a2', role: 'calculator', source: 'code', problems: ['it imports `node:path2`'], at: 't' })
  assert.equal(standing(log, 'calculator')[0].times, 2)
  assert.deepEqual(standing(log, 'writer'), [])
  assert.deepEqual(standing('nonsense', 'calculator'), [])
})

test('a mistake rejected on two earlier questions is in the next hire\'s brief, and not before', async () => {
  const bad = { calculator: (n, call, desk) => { desk.write(call.cwd, 'calc.mjs', call.prompt.includes('REJECTED') ? CALC : "import x from 'node:url'\n"); return { done: true, summary: 's' } } }
  const c = crew(bad)
  await c.a.ask('first question')
  assert.ok(!c.calls.filter((x) => x.kind === 'calculator')[0].prompt.includes('Mistakes earlier hires'))
  c.a.now = () => new Date('2026-11-27T16:04:00Z')
  await c.a.ask('second question')
  assert.ok(!c.calls.filter((x) => x.kind === 'calculator')[2].prompt.includes('Mistakes earlier hires'))
  c.a.now = () => new Date('2026-11-27T17:04:00Z')
  await c.a.ask('third question')
  const brief = c.calls.filter((x) => x.kind === 'calculator')[4].prompt
  assert.match(brief, /Mistakes earlier hires in your job made/)
  assert.match(brief, /2 questions/)
  assert.ok(!c.calls.find((x) => x.kind === 'writer').prompt.includes('Mistakes earlier hires'))
})

test('the analyst is shown approved methods from the key — but never during an exam', async () => {
  const c = crew()
  await c.a.ask('WR points against M. Zurek')
  const first = c.a.state.id
  c.a.key('add', first)
  c.a.now = () => new Date('2026-11-27T16:04:00Z')
  await c.a.ask('RB points against M. Zurek')
  const briefs = c.calls.filter((x) => x.kind === 'analyst').map((x) => x.prompt)
  assert.ok(!briefs[0].includes('has APPROVED'))
  assert.match(briefs[1], /Methods the commissioner has APPROVED/)
  assert.match(briefs[1], /Add up started WR points/)
  c.a.now = () => new Date('2026-11-27T17:04:00Z')
  await c.a.examFull('1')
  assert.ok(!c.calls.filter((x) => x.kind === 'analyst')[2].prompt.includes('has APPROVED'))
  assert.equal(examplesNote([]), '')
})

test('a question stopped on a ruling keeps the analyst\'s draft, shows it, and lists it', async () => {
  const c = crew({ analyst: () => ({ answerable: false, ask: ['Does a bye week count as a game?'], drafts: ['A bye week is not a game.'] }) })
  assert.equal(await c.a.ask('points per game'), 1)
  assert.match(c.desk.read(c.a.state.folder, 'report.html'), /Draft ruling, yours to accept or change:<\/span> A bye week is not a game\./)
  c.said.length = 0
  assert.equal(c.a.rulings(), 0)
  assert.match(c.said.join('\n'), /Does a bye week count[\s\S]*Draft ruling: A bye week is not a game\./)
})

test('the architect is told which earlier pull requests were merged and which were closed', () => {
  const t = prHistoryText([{ title: 'Dashboard: three sections', state: 'MERGED' }, { title: 'Add a ticker', state: 'CLOSED' }, { title: 'Open one', state: 'OPEN' }])
  assert.match(t, /MERGED[\s\S]*Dashboard: three sections[\s\S]*CLOSED WITHOUT MERGING[\s\S]*Add a ticker/)
  assert.ok(!t.includes('Open one'))
  assert.equal(prHistoryText([]), '')
})
