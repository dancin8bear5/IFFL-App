// agents — what a LASTING agent is, and what it may be.
//
// A build ends in a pull request and is over. A lasting agent keeps running:
// the crew writes it once, the commissioner installs it, and from then on it
// runs on its schedule and reports to him. That is a job on the Mac written
// by a hire nobody trusts, so it is the narrowest thing the crew can make:
//
//   ops/agents/<id>/manifest.json   what it is and when it runs
//   ops/agents/<id>/agent.mjs       ONE pure function: run({files, last, now})
//   ops/agents/<id>/agent.test.mjs  its tests
//   ops/agents/<id>/README.md       what it tells him, in plain English
//
// The function imports nothing. The contractor's own runner hands it the
// league files, runs it with no network and no write access (the same seal a
// calculation gets), and takes what it returns. It cannot hire, post, change
// the site or write anywhere. All it can do is tell the commissioner
// something: a private report, and a notification when it says so.
//
// The crew never writes the schedule file. `plistXml` below builds it from the
// manifest when HE installs the agent, so a hire cannot make a job that runs
// anything but the contractor's runner.
import { LIVE } from './answer.mjs'

export const AGENT_FILES = ['manifest.json', 'agent.mjs', 'agent.test.mjs', 'README.md']
export const AGENT_ID = /^[a-z][a-z0-9-]{1,30}$/
export const AGENT_PATH = /^ops\/agents\/([a-z][a-z0-9-]{1,30})\/([^/]+)$/
export const LIVE_FILES = LIVE.map((l) => l.file)
export const label = (id) => `com.iffl.agent-${id}`
/** What agent-runner.mjs prints before the result. */
export const MARK = '\n@@IFFL-AGENT-RESULT@@\n'

const text = (v, min = 5) => typeof v === 'string' && v.trim().length >= min
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi
const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

/** "Mondays at 7:05am" / "every day at 6:00pm" — the Mac's local time. */
export function scheduleText(s) {
  const h = s.hour % 12 || 12
  return `${s.weekday == null ? 'every day' : DAYS[s.weekday]} at ${h}:${String(s.minute ?? 0).padStart(2, '0')}${s.hour < 12 ? 'am' : 'pm'}`
}

/** Why a manifest cannot be used. Once a day at most: a schedule is a time, never an interval. */
export function manifestProblems(m, id) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['manifest.json must be one JSON object']
  const out = []
  if (m.id !== id) out.push(`manifest "id" must be "${id}", the folder's name`)
  if (!text(m.name, 3)) out.push('manifest needs a "name"')
  if (!text(m.what, 20)) out.push('manifest needs "what": a sentence telling the commissioner what it watches and when it speaks up')
  const s = m.schedule
  if (!s || typeof s !== 'object') out.push('manifest needs "schedule": {"hour": 0-23, "minute": 0-59, "weekday": 0-6 (optional; 0 is Sunday)}')
  else {
    if (!int(s.hour, 0, 23)) out.push('schedule "hour" must be a whole number 0-23')
    if (s.minute != null && !int(s.minute, 0, 59)) out.push('schedule "minute" must be a whole number 0-59')
    if (s.weekday != null && !int(s.weekday, 0, 6)) out.push('schedule "weekday" must be a whole number 0-6 (0 is Sunday)')
    const extra = Object.keys(s).filter((k) => !['hour', 'minute', 'weekday'].includes(k))
    if (extra.length) out.push(`schedule may hold only hour, minute and weekday — not ${extra.join(', ')} (once a day at most)`)
  }
  if (!Array.isArray(m.live) || m.live.some((f) => !LIVE_FILES.includes(f))) out.push(`manifest "live" must be a list drawn from ${LIVE_FILES.join(', ')} (empty if it needs only the committed files)`)
  const extra = Object.keys(m).filter((k) => !['id', 'name', 'what', 'schedule', 'live'].includes(k))
  if (extra.length) out.push(`manifest may hold only id, name, what, schedule and live — not ${extra.join(', ')}`)
  return out
}

const BANNED = [
  [/^\s*import\s|\bimport\s*\(|\bfrom\s+['"]|\brequire\s*\(/m, 'it imports something — a lasting agent imports nothing; everything it needs is handed to run()'],
  [/\bprocess\s*[.[]|\bglobalThis\b/, 'it reaches for the process or the global object'],
  [/\bfetch\s*\(|XMLHttpRequest|WebSocket/, 'it uses the network'],
  [/\beval\s*\(|new Function|\bFunction\s*\(/, 'it runs text as code'],
  [/\bDate\.now\s*\(|new Date\s*\(\s*\)|Math\.random/, 'it reads the clock or rolls dice — use the `now` it is given, so the same input always gives the same answer'],
]

/** Why agent.mjs may not be run, from its text alone. The sandbox is the real seal; this is the cheap first look. */
export function sourceProblems(src) {
  const s = String(src ?? '')
  if (!s.trim()) return ['agent.mjs is missing or empty']
  const out = []
  if (!/export\s+(async\s+)?function\s+run\s*\(/.test(s)) out.push('agent.mjs must `export function run({ files, last, now })`')
  for (const [re, why] of BANNED) if (re.test(s)) out.push(`agent.mjs is refused: ${why}`)
  if (s.split('\n').length > 400) out.push('agent.mjs is over 400 lines')
  return out
}

/** The tests may reach for the test runner and the agent, nothing else. */
export function testProblems(src) {
  const s = String(src ?? '')
  if (!s.trim()) return ['agent.test.mjs is missing or empty']
  const out = []
  const mods = [...s.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm)].map((m) => m[1])
  const bad = [...new Set(mods.filter((m) => !['node:test', 'node:assert', 'node:assert/strict', './agent.mjs'].includes(m)))]
  if (bad.length) out.push(`agent.test.mjs may import only node:test, node:assert and ./agent.mjs — it imports ${bad.join(', ')}`)
  if (!mods.includes('./agent.mjs')) out.push('agent.test.mjs does not import ./agent.mjs, so it tests nothing')
  if ((s.match(/\btest\s*\(/g) ?? []).length < 2) out.push('agent.test.mjs needs at least 2 tests: one where the agent speaks up (alert true) and one where it stays quiet')
  if (/child_process|\bfetch\s*\(|writeFile|process\.env/.test(s)) out.push('agent.test.mjs reaches outside the agent')
  return out
}

/**
 * Why one agent folder cannot be kept. `read(name)` returns that file's text, or '' if it is missing.
 */
export function folderProblems(id, read) {
  if (!AGENT_ID.test(id)) return [`'${id}' is not a usable agent name (lowercase letters, digits and hyphens)`]
  const out = []
  let manifest = null
  try { manifest = JSON.parse(read('manifest.json')) } catch { out.push('manifest.json is missing or is not JSON') }
  if (manifest) out.push(...manifestProblems(manifest, id))
  out.push(...sourceProblems(read('agent.mjs')), ...testProblems(read('agent.test.mjs')))
  if (!text(read('README.md'), 80)) out.push('README.md is missing or too short: say what the agent watches, when it speaks up, and how to switch it off')
  return out.map((p) => `ops/agents/${id}: ${p}`)
}

/** The agent folders a change touches. */
export const agentIds = (files) => [...new Set((files ?? []).map((f) => AGENT_PATH.exec(String(f.path ?? ''))?.[1]).filter(Boolean))]

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const isCell = (v) => isNum(v) || typeof v === 'string'

/** Why what run() returned cannot be used. */
export function outputProblems(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['run() must return one object']
  const out = []
  if (!text(r.headline, 3) || r.headline.length > 140) out.push('`headline` must be one short sentence (140 characters at most)')
  if (typeof r.alert !== 'boolean') out.push('`alert` must be true (tell him now) or false (nothing to say)')
  const facts = r.facts ?? [], tables = r.tables ?? []
  if (!Array.isArray(facts) || !Array.isArray(tables)) return [...out, '`facts` and `tables` must be lists']
  for (const f of facts) if (!f || typeof f.label !== 'string' || !isCell(f.value)) out.push(`a fact is not {label, value}: ${JSON.stringify(f).slice(0, 80)}`)
  for (const t of tables) {
    if (!t || typeof t.title !== 'string' || !Array.isArray(t.columns) || !Array.isArray(t.rows)) { out.push('a table is not {title, columns, rows}'); continue }
    if (t.rows.length > 200) out.push(`table "${t.title}" has ${t.rows.length} rows — 200 at most`)
    if (t.rows.some((row) => !Array.isArray(row) || row.length !== t.columns.length || !row.every(isCell))) out.push(`table "${t.title}" has a row that does not match its columns`)
  }
  if (r.notes != null && !(Array.isArray(r.notes) && r.notes.every((n) => typeof n === 'string'))) out.push('`notes` must be a list of sentences')
  if (JSON.stringify(r).length > 400 * 1000) out.push('the result is over 400KB')
  return out.slice(0, 6)
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const fmt = (v) => (isNum(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : esc(v))

/** The private report of one run. */
export function reportHtml(m, r, { at, live }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.name)}</title><style>
body{margin:0;background:#0A0D1A;color:#fff;font:16px/1.5 -apple-system,system-ui,sans-serif}main{max-width:860px;margin:0 auto;padding:28px 16px 60px}
h1{font-size:22px;margin:0 0 6px}.headline{font-size:20px;color:#F4A261}h3{margin:28px 0 8px;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#9EA8B8}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0}.fact{background:#141827;border-radius:10px;padding:12px}.fact b{display:block;font-size:22px;color:#F4A261;font-variant-numeric:tabular-nums}.fact span{color:#9EA8B8;font-size:13px}
table{width:100%;border-collapse:collapse;background:#141827;border-radius:10px;overflow:hidden;font-size:14px}th,td{padding:7px 10px;text-align:left;border-bottom:1px solid #1E2235}th{color:#9EA8B8;font-weight:600}td.n{text-align:right;font-variant-numeric:tabular-nums}
@media(max-width:700px){table,tbody,tr,td{display:block}thead{display:none}tr{padding:8px 10px;border-bottom:1px solid #1E2235}td,td.n{border:0;padding:2px 0;display:flex;justify-content:space-between;gap:12px;text-align:right}td::before{content:attr(data-label);color:#9EA8B8;text-align:left}}
.dim{color:#9EA8B8;font-size:14px}code{background:#1E2235;border-radius:6px;padding:2px 6px;font-size:13px}
</style></head><body><main><h1>${esc(m.name)}</h1><p class="dim">${esc(m.what)}</p>
<h2 class="headline">${esc(r.headline)}</h2><p class="dim">${r.alert ? 'It asked for your attention.' : 'Nothing it thinks you need to act on.'}</p>
${r.facts?.length ? `<div class="facts">${r.facts.map((f) => `<div class="fact"><b>${fmt(f.value)}${f.unit ? ` <small>${esc(f.unit)}</small>` : ''}</b><span>${esc(f.label)}</span></div>`).join('')}</div>` : ''}
${(r.tables ?? []).map((t) => `<h3>${esc(t.title)}</h3><table><thead><tr>${t.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c, i) => `<td${isNum(c) ? ' class="n"' : ''} data-label="${esc(t.columns[i])}">${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`).join('\n')}
${r.notes?.length ? `<h3>Before you trust it</h3><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<p class="dim">Run ${esc(at)}, ${esc(scheduleText(m.schedule))} on this Mac. Every number was returned by <code>ops/agents/${esc(m.id)}/agent.mjs</code>, run with no network and no write access. ${live ? `Read from the live database: ${esc(m.live.join(', '))}.` : 'The live database was not read.'} This report is private to this Mac.</p>
</main></body></html>`
}

/** The schedule file, built by the contractor — never written by a hire. It can only start the contractor's runner. */
export function plistXml(m, root) {
  const s = m.schedule
  const key = (k, v) => `        <key>${k}</key>\n        <integer>${v}</integer>\n`
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${label(m.id)}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/bin/bash</string>
        <string>${root}/ops/contractor-agent.sh</string>
        <string>${m.id}</string>
    </array>
    <key>StartCalendarInterval</key>
    <dict>
${s.weekday == null ? '' : key('Weekday', s.weekday)}${key('Hour', s.hour)}${key('Minute', s.minute ?? 0)}    </dict>
    <key>RunAtLoad</key>
    <false/>
    <key>StandardOutPath</key>
    <string>${root}/out/agents/${m.id}/stdout.log</string>
    <key>StandardErrorPath</key>
    <string>${root}/out/agents/${m.id}/stderr.log</string>
</dict>
</plist>
`
}

/** What the architect and the trade are told a lasting agent is. */
export const AGENT_CONTRACT = `A LASTING AGENT is the one thing this crew can build that keeps running after the pull request. It is four files in a NEW folder \`ops/agents/<id>/\` (\`<id>\`: lowercase letters, digits, hyphens) and nothing else:

- \`manifest.json\` — exactly these keys: \`id\` (the folder name), \`name\`, \`what\` (one or two sentences to the commissioner: what it watches and when it speaks up), \`schedule\` (\`{"hour": 0-23, "minute": 0-59, "weekday": 0-6}\` in the Mac's local time; leave \`weekday\` out for every day; once a day at most), and \`live\` (which live-database files it needs, from: ${LIVE.map((l) => `\`${l.file}\` — ${l.what}`).join('; ')}; \`[]\` if the committed files are enough).
- \`agent.mjs\` — imports NOTHING and exports one pure function, \`export function run({ files, last, now })\`:
  - \`files\` — every file in the repo's \`data/\` folder as TEXT under \`data/<name>\` (parse the CSV or JSON yourself), \`definitions.md\` as text (the commissioner's rulings — follow them), and each live file the manifest asks for as a parsed array of rows.
  - \`last\` — what \`run\` returned the previous time, or \`null\` on the first run. This is the agent's only memory: use it to say what CHANGED.
  - \`now\` — the run's time as an ISO string. Never read the clock yourself.
  - It returns \`{ headline, alert, facts, tables, notes }\`: \`headline\` one short sentence; \`alert\` true only when the commissioner should be told now (a quiet run is the normal case — an agent that alerts every time gets switched off); \`facts\` \`[{label, value, unit?}]\`; \`tables\` \`[{title, columns, rows}]\`; \`notes\` a list of caveats.
- \`agent.test.mjs\` — \`node:test\` tests that import only \`./agent.mjs\`, with small made-up inputs: at least one where it alerts and one where it stays quiet.
- \`README.md\` — for the commissioner, plain English: what it watches, when it speaks up, what it cannot see, how to switch it off.

What it can NEVER do: use the network, write a file, hire anyone, post to the league, or change the site. It runs sealed; all it can do is hand back that object. The contractor shows it to the commissioner as a private report and a Mac notification. Nothing runs until HE installs it, and the contractor writes the schedule file itself — do not write a \`.plist\` or a shell script.`
