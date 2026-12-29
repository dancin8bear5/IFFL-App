import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as G from '../contractor/agents.mjs'
import { diffProblems, finalTests, flags } from '../contractor/checks.mjs'
import * as briefs from '../contractor/briefs.mjs'
import { installAgent, listAgents, removeAgent, runAgent } from './agents.mjs'
import { sealProfile } from './answer.mjs'

// A lasting agent is code a hire wrote that runs on the Mac with nobody
// watching. What is under test is everything that keeps that narrow: where its
// files may be, what they may say, what its run may return, and that nothing
// is scheduled unless the commissioner says so.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const f = (path, status = 'A', added = 10, deleted = 0) => ({ path, added, deleted, status })

const MANIFEST = { id: 'cap-watch', name: 'Cap watch', what: 'Tells you when any roster goes over the $300 cap.', schedule: { weekday: 1, hour: 7, minute: 5 }, live: ['players.json'] }
const AGENT = `// Who is over the cap.
export function run({ files, last, now }) {
  const over = (files['players.json'] ?? []).filter((p) => p.price > 300)
  const was = last?.facts?.[0]?.value ?? 0
  return { headline: over.length + ' roster(s) over the cap', alert: over.length > was, facts: [{ label: 'Over the cap', value: over.length }], tables: [], notes: [] }
}
`
const TEST = `import { test } from 'node:test'
import assert from 'node:assert/strict'
import { run } from './agent.mjs'
test('alerts when a roster goes over', () => assert.equal(run({ files: { 'players.json': [{ price: 301 }] }, last: null, now: '2026-11-30T13:00:00Z' }).alert, true))
test('stays quiet when nothing changed', () => assert.equal(run({ files: { 'players.json': [] }, last: null, now: '2026-11-30T13:00:00Z' }).alert, false))
`
const README = 'Cap watch. Every Monday morning it counts the rosters over the $300 cap and tells you only when that number went up. Switch it off with `agent remove cap-watch --yes`.'
const FOLDER = { 'manifest.json': JSON.stringify(MANIFEST), 'agent.mjs': AGENT, 'agent.test.mjs': TEST, 'README.md': README }
const reader = (over = {}) => (name) => ({ ...FOLDER, ...over })[name] ?? ''

// ── where its files may be ─────────────────────────────────────
test('the crew may add an agent folder, and nothing else under ops/', () => {
  const ok = Object.keys(FOLDER).map((n) => f(`ops/agents/cap-watch/${n}`))
  assert.deepEqual(diffProblems(ok, 'agent'), [])
  assert.deepEqual(diffProblems(ok, null), [])
  assert.match(diffProblems([f('ops/graph/contractor.mjs', 'M')], 'agent')[0], /off limits/)
  assert.match(diffProblems([f('ops/contractor/definitions.md', 'M')], null)[0], /off limits/)
  assert.match(diffProblems([f('ops/agents/README.md')], 'agent')[0], /off limits/)
  assert.match(diffProblems([f('ops/agents/cap-watch/lib/x.mjs')], 'agent')[0], /off limits/)
})

test('an agent folder holds only its four files — never a schedule or a script', () => {
  assert.match(diffProblems([f('ops/agents/cap-watch/run.sh')], 'agent')[0], /holds only/)
  assert.match(diffProblems([f('ops/agents/cap-watch/com.iffl.x.plist')], 'agent')[0], /off limits \(keys and schedules\)/)
  assert.match(diffProblems([f('ops/agents/cap-watch/.env')], 'agent')[0], /off limits/)
})

test('a trade in another area cannot write an agent, and an agent trade cannot write the app', () => {
  assert.match(diffProblems([f('ops/agents/cap-watch/agent.mjs')], 'web')[0], /outside this trade's area/)
  assert.match(diffProblems([f('web/src/services/x.js')], 'agent')[0], /outside this trade's area/)
})

test('the crew adds an agent; it never changes or deletes one, and builds one at a time', () => {
  assert.match(diffProblems([f('ops/agents/cap-watch/agent.mjs', 'M')], null).join('\n'), /already exists/)
  assert.match(diffProblems([f('ops/agents/cap-watch/agent.mjs', 'D')], null).join('\n'), /may not delete/)
  // Between two trades of ONE build the diff is against the last commit, so a fix shows as modified. That is allowed.
  assert.deepEqual(diffProblems([f('ops/agents/cap-watch/agent.mjs', 'M')], 'agent'), [])
  assert.match(diffProblems([f('ops/agents/a-one/agent.mjs'), f('ops/agents/b-two/agent.mjs')], null).join('\n'), /one lasting agent per build/)
})

test('a build with an agent runs the agent tests and is flagged in the pull request', () => {
  const files = [f('ops/agents/cap-watch/agent.mjs')]
  assert.ok(finalTests(files).includes('agents-test'))
  assert.ok(!finalTests([f('web/src/x.js')]).includes('agents-test'))
  assert.match(flags(files).join(' '), /LASTING agent.*runs only after you install it/)
})

// ── what its files may say ─────────────────────────────────────
test('a well-formed agent folder passes', () => assert.deepEqual(G.folderProblems('cap-watch', reader()), []))

test('the manifest: its own name, a time not an interval, only the four live files', () => {
  const bad = (over) => G.manifestProblems({ ...MANIFEST, ...over }, 'cap-watch').join('\n')
  assert.match(bad({ id: 'other' }), /must be "cap-watch"/)
  assert.match(bad({ schedule: { hour: 24 } }), /hour/)
  assert.match(bad({ schedule: { hour: 7, everyMinutes: 5 } }), /once a day at most/)
  assert.match(bad({ live: ['config-league.json'] }), /"live" must be a list drawn from/)
  assert.match(bad({ command: 'curl evil' }), /may hold only/)
  assert.match(bad({ what: 'x' }), /"what"/)
  assert.deepEqual(G.manifestProblems({ ...MANIFEST, schedule: { hour: 18 }, live: [] }, 'cap-watch'), [])
})

test('agent.mjs imports nothing, reaches for nothing, and is the same every time', () => {
  const bad = (src) => G.sourceProblems(src).join('\n')
  assert.match(bad(`import fs from 'node:fs'\n${AGENT}`), /imports nothing/)
  assert.match(bad(`${AGENT}\nconst x = await import('node:child_process')`), /imports nothing/)
  assert.match(bad(`${AGENT}\nconst k = process.env.HOME`), /process/)
  assert.match(bad(`${AGENT}\nfetch('https://x')`), /network/)
  assert.match(bad(`${AGENT}\nconst t = Date.now()`), /clock/)
  assert.match(bad('export const x = 1'), /export function run/)
  // Plain words in a comment are not code.
  assert.deepEqual(G.sourceProblems(`// the most important step: process each row\n${AGENT}`), [])
})

test('the tests may import only the test runner and the agent, and must test both outcomes', () => {
  assert.match(G.testProblems(`import { readFileSync } from 'node:fs'\n${TEST}`).join('\n'), /may import only/)
  assert.match(G.testProblems(`import { test } from 'node:test'\ntest('a', () => {})\ntest('b', () => {})`).join('\n'), /tests nothing/)
  assert.match(G.testProblems(TEST.split('\n').slice(0, 4).join('\n')).join('\n'), /at least 2 tests/)
})

test('a folder with a missing piece is refused, and says which', () => {
  assert.match(G.folderProblems('cap-watch', reader({ 'manifest.json': '' })).join('\n'), /manifest\.json is missing/)
  assert.match(G.folderProblems('cap-watch', reader({ 'README.md': 'short' })).join('\n'), /README\.md is missing or too short/)
  assert.match(G.folderProblems('cap-watch', reader({ 'agent.test.mjs': '' })).join('\n'), /agent\.test\.mjs is missing/)
})

// ── what a run may return ──────────────────────────────────────
test('a result needs a headline and a yes-or-no alert', () => {
  const good = { headline: 'Nothing moved', alert: false, facts: [], tables: [] }
  assert.deepEqual(G.outputProblems(good), [])
  assert.match(G.outputProblems({ ...good, alert: 'yes' }).join('\n'), /`alert` must be true/)
  assert.match(G.outputProblems({ ...good, headline: '' }).join('\n'), /headline/)
  assert.match(G.outputProblems({ ...good, tables: [{ title: 't', columns: ['a'], rows: [[1, 2]] }] }).join('\n'), /does not match its columns/)
  assert.match(G.outputProblems(null).join('\n'), /one object/)
})

test('the schedule file can only start the contractor’s runner', () => {
  const xml = G.plistXml(MANIFEST, '/Users/x/claude-agents/iffl-web-app')
  assert.match(xml, /<string>com\.iffl\.agent-cap-watch<\/string>/)
  assert.match(xml, /<string>\/Users\/x\/claude-agents\/iffl-web-app\/ops\/contractor-agent\.sh<\/string>\s*<string>cap-watch<\/string>/)
  assert.match(xml, /<key>Weekday<\/key>\s*<integer>1<\/integer>\s*<key>Hour<\/key>\s*<integer>7<\/integer>\s*<key>Minute<\/key>\s*<integer>5<\/integer>/)
  assert.doesNotMatch(xml, /StartInterval|KeepAlive|<true\/>/)
  assert.doesNotMatch(G.plistXml({ ...MANIFEST, schedule: { hour: 18 } }, '/r'), /Weekday/)
  assert.equal(G.scheduleText(MANIFEST.schedule), 'Mondays at 7:05am')
  assert.equal(G.scheduleText({ hour: 18 }), 'every day at 6:00pm')
})

test('the architect and an agent trade are told what a lasting agent is; other trades are not', () => {
  assert.match(briefs.architect({ app: 'APP', request: 'x' }), /KEEPS RUNNING by itself[\s\S]*What a lasting agent is/)
  const t = (area) => briefs.trade({ app: 'APP', t: { name: 'n', job: 'j', area } })
  assert.match(t('agent'), /imports NOTHING and exports one pure function/)
  assert.match(t('agent'), /ops\/agents\/<id>\//)
  assert.doesNotMatch(t('web'), /imports NOTHING/)
})

// ── running, installing, removing ──────────────────────────────
function fakeMac({ folder = FOLDER, printed = null, snap = { at: 'now' }, dirty = null, register = null } = {}) {
  const m = {
    kept: {}, logs: [], notes: [], shown: [], plists: {}, removed: [], opened: [], root: '/repo',
    ids: () => ['cap-watch'],
    read: (id, name) => folder[name] ?? '',
    dirty: () => dirty,
    open: async (id, dir, input) => { m.opened.push(input); return snap },
    run: () => printed ?? `noise from a console.log${G.MARK}${JSON.stringify({ headline: '2 roster(s) over the cap', alert: true, facts: [{ label: 'Over the cap', value: 2 }], tables: [] })}`,
    keep: (id, name, text) => { m.kept[name] = text; return `/out/${id}/${name}` },
    log: (id, line) => m.logs.push(line),
    folder: (id) => `/out/${id}/run`,
    show: (p) => m.shown.push(p),
    notify: (t) => m.notes.push(t),
    plistPath: (id) => `/LaunchAgents/${G.label(id)}.plist`,
    installed: (id) => Boolean(m.plists[id]),
    install: (id, xml) => { m.plists[id] = xml; return m.plistPath(id) },
    register: () => register,
    remove: (id) => { delete m.plists[id]; m.removed.push(id); return `/_to_delete/${id}` },
  }
  return m
}
const quiet = () => {}
const NOW = () => new Date('2026-11-30T13:05:00Z')

test('a run keeps the result, writes the report, and notifies only on an alert', async () => {
  const mac = fakeMac()
  const { result } = await runAgent('cap-watch', { mac, scheduled: true, now: NOW, say: quiet })
  assert.equal(result.alert, true)
  assert.deepEqual(mac.opened[0], { now: '2026-11-30T13:05:00.000Z', live: ['players.json'] })
  assert.equal(JSON.parse(mac.kept['last.json']).facts[0].value, 2)
  assert.match(mac.kept['report.html'], /2 roster\(s\) over the cap/)
  assert.match(mac.logs[0], /ALERT/)
  assert.equal(mac.notes.length, 1)
  assert.deepEqual(mac.shown, []) // a scheduled run opens nothing on screen

  const calm = fakeMac({ printed: `${G.MARK}${JSON.stringify({ headline: 'Nothing moved', alert: false, facts: [], tables: [] })}` })
  await runAgent('cap-watch', { mac: calm, scheduled: true, now: NOW, say: quiet })
  assert.deepEqual(calm.notes, [])
  assert.match(calm.logs[0], /quiet/)
})

test('a run that breaks keeps the last good result and says so', async () => {
  for (const printed of ['no marker at all', `${G.MARK}not json`, `${G.MARK}${JSON.stringify({ headline: 'x' })}`]) {
    const mac = fakeMac({ printed })
    const out = await runAgent('cap-watch', { mac, scheduled: true, now: NOW, say: quiet })
    assert.ok(out.failed)
    assert.deepEqual(mac.kept, {}) // last.json is not overwritten by a bad run
    assert.match(mac.logs[0], /FAILED/)
    assert.match(mac.notes[0], /failed/)
  }
})

test('an agent that needs the live database stops when it cannot be read', async () => {
  const mac = fakeMac({ snap: { missing: 'gcloud is signed out' } })
  const out = await runAgent('cap-watch', { mac, scheduled: true, now: NOW, say: quiet })
  assert.match(out.failed, /live database could not be read/)
})

test('an agent whose files break the rules is never run', async () => {
  const mac = fakeMac({ folder: { ...FOLDER, 'agent.mjs': `import cp from 'node:child_process'\n${AGENT}` } })
  mac.run = () => { throw new Error('it must not be run') }
  assert.match((await runAgent('cap-watch', { mac, now: NOW, say: quiet })).failed, /fails its checks/)
  assert.match((await runAgent('nope', { mac, now: NOW, say: quiet })).failed, /no agent 'nope'/)
})

test('install only describes until told --yes; then one trial run, the schedule, the register', async () => {
  const mac = fakeMac()
  const said = []
  assert.equal(await installAgent('cap-watch', { mac, say: (l) => said.push(l), now: NOW }), 0)
  assert.deepEqual(mac.plists, {})
  assert.match(said.join('\n'), /Mondays at 7:05am[\s\S]*nothing was installed/)

  assert.equal(await installAgent('cap-watch', { mac, yes: true, say: quiet, now: NOW }), 0)
  assert.match(mac.plists['cap-watch'], /contractor-agent\.sh/)
  assert.ok(mac.kept['last.json']) // it ran once first
  assert.match(listAgents({ mac, say: quiet })[0], /INSTALLED/)
})

test('install refuses unmerged work, a failing trial run, and reports a failed registration', async () => {
  const unmerged = fakeMac({ dirty: 'its folder differs from main' })
  assert.equal(await installAgent('cap-watch', { mac: unmerged, yes: true, say: quiet, now: NOW }), 1)
  assert.deepEqual(unmerged.plists, {})

  const broken = fakeMac({ printed: 'nothing' })
  assert.equal(await installAgent('cap-watch', { mac: broken, yes: true, say: quiet, now: NOW }), 1)
  assert.deepEqual(broken.plists, {})

  const unregistered = fakeMac({ register: 'the watcher did not answer' })
  const said = []
  assert.equal(await installAgent('cap-watch', { mac: unregistered, yes: true, say: (l) => said.push(l), now: NOW }), 1)
  assert.match(said.join('\n'), /NOT REGISTERED/)
})

test('remove needs --yes, and moves the schedule file rather than deleting it', async () => {
  const mac = fakeMac()
  await installAgent('cap-watch', { mac, yes: true, say: quiet, now: NOW })
  assert.equal(removeAgent('cap-watch', { mac, say: quiet }), 0)
  assert.ok(mac.plists['cap-watch'])
  removeAgent('cap-watch', { mac, yes: true, say: quiet })
  assert.deepEqual(mac.removed, ['cap-watch'])
  assert.equal(removeAgent('../x', { mac, yes: true, say: quiet }), 1)
})

// ── the real seal (macOS only: CI is Linux and has no sandbox-exec) ──
test('the runner, sealed: it hands run() the files and cannot write or reach the network', { skip: process.platform !== 'darwin' || !existsSync('/usr/bin/sandbox-exec') }, () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'agent-seal-')))
  mkdirSync(join(dir, 'data'))
  writeFileSync(join(dir, 'data/a.csv'), 'x,y\n1,2\n')
  writeFileSync(join(dir, 'players.json'), JSON.stringify([{ price: 301 }, { price: 10 }]))
  writeFileSync(join(dir, 'last.json'), 'null')
  writeFileSync(join(dir, 'input.json'), JSON.stringify({ now: '2026-11-30T13:05:00.000Z', live: ['players.json'] }))
  writeFileSync(join(dir, 'agent-runner.mjs'), readFileSync(join(ROOT, 'ops/contractor/agent-runner.mjs'), 'utf8'))
  const go = (src) => {
    writeFileSync(join(dir, 'agent.mjs'), src)
    // The test's temp folder is outside HOME, so name it as the "home" the seal protects.
    return execFileSync('/usr/bin/sandbox-exec', ['-p', sealProfile(dir, dirname(dir)), process.execPath, 'agent-runner.mjs'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: '/usr/bin:/bin' } })
  }
  const printed = go(`console.log('chatter')\n${AGENT.replace('notes: []', "notes: [Object.keys(files).sort().join(' '), now]")}`)
  const r = JSON.parse(printed.slice(printed.lastIndexOf(G.MARK) + G.MARK.length))
  assert.equal(r.facts[0].value, 1)
  assert.deepEqual(r.notes, ['data/a.csv players.json', '2026-11-30T13:05:00.000Z'])
  assert.deepEqual(G.outputProblems(r), [])
  // Even an agent that slipped past the text check cannot write: the seal stops it.
  assert.throws(() => go(`export async function run() { const fs = await import('node:fs'); fs.writeFileSync('stolen.txt', 'x'); return {} }`))
  assert.ok(!existsSync(join(dir, 'stolen.txt')))
})

// ── every agent that is actually in the repo ───────────────────
test('every agent folder in ops/agents obeys the rules and passes its own tests', () => {
  const dir = join(ROOT, 'ops/agents')
  for (const id of existsSync(dir) ? readdirSync(dir) : []) {
    const read = (name) => (existsSync(join(dir, id, name)) ? readFileSync(join(dir, id, name), 'utf8') : '')
    assert.deepEqual(G.folderProblems(id, read), [])
    assert.deepEqual(readdirSync(join(dir, id)).filter((n) => !G.AGENT_FILES.includes(n)), [])
    execFileSync(process.execPath, ['--test', join(dir, id, 'agent.test.mjs')], { stdio: 'pipe' })
  }
})
