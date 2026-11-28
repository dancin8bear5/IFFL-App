// answer — the pure half of the contractor's ANSWER mode: what each hire is
// told, the shapes it may answer in, and the checks code runs on the answer.
//
// The one rule everything here serves: CODE COMPUTES EVERY NUMBER. A hire
// writes a calculation (calc.mjs); the contractor runs it sealed and takes
// the numbers from its output. Another hire then writes words around those
// numbers, and a digit in the words that is not in the output is refused.
// Claude checking Claude's arithmetic proves nothing; this does.

// ── the live snapshot ──────────────────────────────────────────
// What the crew may see of the live database, and nothing else. Each entry is
// a collection, the file it becomes, and the ONLY fields that leave Firestore
// — an allowlist, so a field added later does not travel by default. `keep`
// drops whole documents. Not here on purpose, ever: config/league (member
// emails and UIDs), bigBoard, powerRankings, users, userSettings.
const PLAYER_FIELDS = ['name', 'position', 'nflTeam', 'teamName', 'espnId', 'ifflId', 'prices', 'originalPrice', 'purchaseYear', 'acquiredSeason', 'playerPool', 'isActive', 'contractYearsRemaining', 'salaryStatus']
const ASSET_FIELDS = ['assetType', 'assetId', 'displayName', 'teamName']
const FINISHED = ['completed', 'historical'] // never a proposal, a decline or a cancelled offer
const assets = (list) => (Array.isArray(list) ? list : []).map((a) => Object.fromEntries(ASSET_FIELDS.filter((k) => a?.[k] != null).map((k) => [k, a[k]])))

export const LIVE = [
  { collection: 'players', file: 'players.json', what: "today's rosters and prices", fields: PLAYER_FIELDS },
  {
    collection: 'trades', file: 'trades.json', what: 'FINISHED trades (no offers, declines or notes); 2025 on — earlier ones are only in the CSVs',
    // `notes`, `response` and `cancelReason` are free text members typed; they stay behind.
    fields: ['season', 'date', 'completedAt', 'status', 'source', 'ifflTradeId', 'proposingTeamName', 'receivingTeamName', 'assetsFromProposer', 'assetsFromReceiver'],
    keep: (d) => FINISHED.includes(d.status),
    shape: (d) => ({ ...d, assetsFromProposer: assets(d.assetsFromProposer), assetsFromReceiver: assets(d.assetsFromReceiver) }),
  },
  { collection: 'draftPicks', file: 'picks.json', what: 'rookie draft picks and who holds each', fields: ['season', 'round', 'slot', 'status', 'prices', 'currentTeamName', 'originalTeamName', 'tradeHistory'] },
  { collection: 'weeklyScores', file: 'weekly-scores.json', what: 'team scores by week and records, every season', fields: ['season', 'weeks', 'records'] },
]

/** Firestore REST value → plain JS. */
export function decodeValue(v) {
  if (v == null || 'nullValue' in v) return null
  if ('stringValue' in v) return v.stringValue
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('timestampValue' in v) return v.timestampValue
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(decodeValue)
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, decodeValue(x)]))
  return null
}

/** One Firestore document → the allowed fields plus its id, or null if it may not leave. */
export function trimLive(spec, doc) {
  const all = Object.fromEntries(Object.entries(doc?.fields ?? {}).map(([k, v]) => [k, decodeValue(v)]))
  if (spec.keep && !spec.keep(all)) return null
  const out = Object.fromEntries(spec.fields.filter((k) => all[k] != null).map((k) => [k, all[k]]))
  const id = String(doc?.name ?? '').split('/').pop()
  return { ...(id ? { id } : {}), ...(spec.shape ? spec.shape(out) : out) }
}

export const trimPlayer = (doc) => trimLive(LIVE[0], doc)

// ── checks ─────────────────────────────────────────────────────
const BANNED = [
  [/child_process|node:(net|http|https|dgram|worker_threads|vm|os)\b/, 'it reaches for something other than files'],
  [/\bfetch\s*\(|XMLHttpRequest|WebSocket/, 'it uses the network'],
  [/process\.env|\beval\s*\(|new Function/, 'it reads the environment or runs text as code'],
  [/writeFile|appendFile|rmSync|unlink|renameSync|mkdirSync|createWriteStream/, 'it writes or deletes files'],
]

/** Why the calculation may not be run, from its text alone. The sandbox is the real seal; this is the cheap first look. */
export function calcProblems(src) {
  const s = String(src ?? '')
  if (!s.trim()) return ['calc.mjs is missing or empty']
  const out = []
  const mods = [...s.matchAll(/(?:from\s+|import\s*\(\s*|require\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm)].map((m) => m[1])
  const bad = [...new Set(mods.filter((m) => !['node:fs', 'node:path', 'fs', 'path'].includes(m)))]
  if (bad.length) out.push(`calc.mjs may import only node:fs and node:path — it imports ${bad.join(', ')}`)
  for (const [re, why] of BANNED) if (re.test(s)) out.push(`calc.mjs is refused: ${why}`)
  if (s.split('\n').length > 600) out.push('calc.mjs is over 600 lines')
  return out
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const isCell = (v) => isNum(v) || typeof v === 'string'

export const CHART_TYPES = ['bar', 'line']

/** A chart points at a table's columns; the contractor draws it. Find the table and the two column positions, or null. */
export function chartData(r, c) {
  const t = (r?.tables ?? []).find((x) => x?.title === c?.table)
  if (!t) return null
  const li = t.columns.indexOf(c.label), vi = t.columns.indexOf(c.value)
  if (li < 0 || vi < 0) return null
  return { rows: t.rows.map((row) => ({ label: String(row[li]), value: row[vi] })) }
}

/** Why a chart cannot be drawn. A chart holds no numbers of its own — only the name of a table and two of its columns. */
export function chartProblems(r) {
  if (r?.charts == null) return []
  if (!Array.isArray(r.charts)) return ['`charts` must be a list']
  const out = []
  if (r.charts.length > 4) out.push(`${r.charts.length} charts — 4 at most`)
  for (const c of r.charts) {
    const name = `chart "${String(c?.title ?? '').slice(0, 60)}"`
    if (!c || typeof c.title !== 'string' || !c.title.trim()) { out.push('a chart needs a title'); continue }
    if (!CHART_TYPES.includes(c.type)) { out.push(`${name}: type must be one of ${CHART_TYPES.join(', ')}`); continue }
    const d = chartData(r, c)
    if (!d) { out.push(`${name}: "table" must be the exact title of one of your tables, and "label" and "value" two of its column names`); continue }
    if (d.rows.length < 2) out.push(`${name}: its table has fewer than 2 rows — nothing to compare`)
    else if (!d.rows.every((x) => isNum(x.value))) out.push(`${name}: the "${c.value}" column is not a number in every row`)
  }
  return out
}

/** Why the calculation's output cannot be used. */
export function resultProblems(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['calc.mjs must print one JSON object']
  const out = []
  const facts = r.facts ?? [], tables = r.tables ?? []
  if (!Array.isArray(facts) || !Array.isArray(tables)) return ['`facts` and `tables` must be lists']
  for (const f of facts) if (!f || typeof f.label !== 'string' || !isCell(f.value)) out.push(`a fact is not {label, value}: ${JSON.stringify(f).slice(0, 80)} (a missing or not-a-number value is the usual cause)`)
  for (const t of tables) {
    if (!t || typeof t.title !== 'string' || !Array.isArray(t.columns) || !Array.isArray(t.rows)) { out.push('a table is not {title, columns, rows}'); continue }
    if (t.rows.length > 200) out.push(`table "${t.title}" has ${t.rows.length} rows — 200 at most`)
    const wrong = t.rows.find((row) => !Array.isArray(row) || row.length !== t.columns.length || !row.every(isCell))
    if (wrong) out.push(`table "${t.title}" has a row that does not match its columns, or holds an empty / not-a-number cell: ${JSON.stringify(wrong).slice(0, 100)}`)
  }
  out.push(...chartProblems(r))
  if (!facts.length && !tables.some((t) => t?.rows?.length)) out.push('the output is empty — no facts and no table rows')
  if (r.notes != null && !(Array.isArray(r.notes) && r.notes.every((n) => typeof n === 'string'))) out.push('`notes` must be a list of sentences')
  return out.slice(0, 6)
}

const digits = (text) => [...String(text ?? '').matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => m[0].replace(/,/g, ''))

/** Every number the calculation produced, plus those you typed in the question. */
export function knownNumbers(result, question = '') {
  const nums = []
  const take = (v) => { if (isNum(v)) nums.push(Math.abs(v)); else for (const d of digits(v)) nums.push(Number(d)) }
  take(question)
  for (const f of result?.facts ?? []) { take(f.label); take(f.value); take(f.unit) }
  for (const t of result?.tables ?? []) { take(t.title); t.columns.forEach(take); t.rows.forEach((row) => row.forEach(take)) }
  for (const n of result?.notes ?? []) take(n)
  return nums
}

/** A digit in the words that the calculation did not produce (rounding allowed) is a made-up number. */
export function wordProblems(words, result, question = '') {
  if (!words || typeof words.headline !== 'string' || !Array.isArray(words.paragraphs) || !words.paragraphs.length) return ['the write-up needs a headline and at least one paragraph']
  const known = knownNumbers(result, question)
  const text = [words.headline, ...words.paragraphs, ...(words.caveats ?? [])].join('\n')
  const stray = [...new Set(digits(text).filter((d) => {
    const places = (d.split('.')[1] ?? '').length
    const w = Number(d)
    return !known.some((k) => Math.abs(Number(k.toFixed(places)) - w) < 1e-9)
  }))]
  return stray.length ? [`these numbers are not in the calculation's output: ${stray.slice(0, 12).join(', ')} — use only numbers from the output, exactly or rounded`] : []
}

export function checkerProblems(rep) {
  if (!rep || typeof rep.pass !== 'boolean' || !Array.isArray(rep.problems)) return ['the checker must answer {pass, problems}']
  if (!rep.pass && !rep.problems.length) return ['it failed the calculation but named no problem']
  return []
}

// ── shapes ─────────────────────────────────────────────────────
const strings = { type: 'array', items: { type: 'string' } }
export const SCHEMAS = {
  method: {
    type: 'object',
    properties: { answerable: { type: 'boolean' }, reason: { type: 'string' }, ask: strings, drafts: strings, title: { type: 'string' }, method: { type: 'string' }, steps: strings, shows: strings, crew: { type: 'object', properties: { second: { type: 'boolean' }, writer: { type: 'boolean' }, why: { type: 'string' } } } },
    required: ['answerable'],
  },
  calc: { type: 'object', properties: { done: { type: 'boolean' }, summary: { type: 'string' }, notes: { type: 'string' } }, required: ['done', 'summary'] },
  check: { type: 'object', properties: { pass: { type: 'boolean' }, problems: strings, caveats: strings }, required: ['pass', 'problems'] },
  words: { type: 'object', properties: { headline: { type: 'string' }, paragraphs: strings, caveats: strings }, required: ['headline', 'paragraphs'] },
}

export function methodProblems(m) {
  if (!m || typeof m.answerable !== 'boolean') return ['say whether it is answerable']
  if (!m.answerable) return m.reason || m.ask?.length ? [] : ['it is not answerable but no reason or question was given']
  const out = []
  if (!m.title?.trim()) out.push('the answer needs a title')
  if (!m.method?.trim()) out.push('the method is missing')
  if (!Array.isArray(m.steps) || !m.steps.length) out.push('list the steps of the calculation')
  if (m.crew != null) {
    if (typeof m.crew !== 'object' || Array.isArray(m.crew)) out.push('`crew` must be {second, writer, why}')
    else if ((m.crew.second === true || m.crew.writer === false) && !String(m.crew.why ?? '').trim()) out.push('`crew.why` — say in one sentence why this question needs that crew')
  }
  return out
}

/**
 * Who is hired for THIS question. The analyst proposes; the commissioner's
 * `--twice` overrides. A calculator and a checker are always hired — those
 * two are not the analyst's to drop.
 */
export function crewFor(plan, { twice = false } = {}) {
  const c = plan?.crew && typeof plan.crew === 'object' ? plan.crew : {}
  return { second: twice || c.second === true, writer: c.writer !== false, why: twice && c.second !== true ? 'you asked for it to be worked out twice' : String(c.why ?? '') }
}

// The briefs — what each hire is told — are words only, and live apart from the checks.
export * from './answer-briefs.mjs'

// ── the private report ─────────────────────────────────────────
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const fmt = (v) => (isNum(v) ? (Number.isInteger(v) ? String(v) : v.toFixed(2)) : esc(v))

// One series, one hue: the app's gold on its card surface. Text wears text
// colours, never the series colour; every mark carries a native tooltip, and
// the table the chart was drawn from sits right below it.
const BAR_ROWS = 15
function barChart(c, rows) {
  const shown = rows.slice(0, BAR_ROWS)
  const lo = Math.min(0, ...shown.map((x) => x.value)), hi = Math.max(0, ...shown.map((x) => x.value))
  const span = hi - lo || 1
  const zero = ((0 - lo) / span) * 100
  const bars = shown.map((x) => {
    const w = (Math.abs(x.value) / span) * 100
    const left = x.value < 0 ? zero - w : zero
    return `<div class="bar" title="${esc(x.label)}: ${fmt(x.value)}"><span class="bl">${esc(x.label)}</span><span class="bt"><i class="${x.value < 0 ? 'neg' : 'pos'}" style="left:${left.toFixed(2)}%;width:${Math.max(w, 0.4).toFixed(2)}%"></i>${lo < 0 ? `<u style="left:${zero.toFixed(2)}%"></u>` : ''}</span><span class="bv">${fmt(x.value)}</span></div>`
  }).join('')
  return `<figure class="chart"><figcaption>${esc(c.title)}</figcaption>${bars}${rows.length > shown.length ? `<p class="dim">First ${shown.length} of ${rows.length} rows; the full table is below.</p>` : ''}</figure>`
}

function lineChart(c, rows) {
  const W = 640, H = 220, L = 46, R = 14, T = 12, B = 26
  const vals = rows.map((x) => x.value)
  let lo = Math.min(...vals), hi = Math.max(...vals)
  if (lo === hi) { lo -= 1; hi += 1 }
  const x = (i) => L + (i / (rows.length - 1)) * (W - L - R)
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B)
  const pts = rows.map((r, i) => `${x(i).toFixed(1)},${y(r.value).toFixed(1)}`).join(' ')
  const dots = rows.map((r, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(r.value).toFixed(1)}" r="4"><title>${esc(r.label)}: ${fmt(r.value)}</title></circle>`).join('')
  const every = Math.ceil(rows.length / 8)
  const ticks = rows.map((r, i) => (i % every === 0 || i === rows.length - 1 ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${esc(r.label)}</text>` : '')).join('')
  return `<figure class="chart"><figcaption>${esc(c.title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}"><line class="grid" x1="${L}" x2="${W - R}" y1="${y(hi)}" y2="${y(hi)}"/><line class="grid" x1="${L}" x2="${W - R}" y1="${y(lo)}" y2="${y(lo)}"/><text x="${L - 6}" y="${y(hi) + 4}" text-anchor="end">${fmt(hi)}</text><text x="${L - 6}" y="${y(lo) + 4}" text-anchor="end">${fmt(lo)}</text><polyline points="${pts}"/>${dots}${ticks}</svg></figure>`
}

/** Charts are drawn by this code from the calculation's own tables — a chart cannot show a number the table does not hold. */
export function chartsHtml(r) {
  return (r?.charts ?? []).map((c) => {
    const d = chartData(r, c)
    if (!d || d.rows.length < 2 || !d.rows.every((x) => isNum(x.value))) return ''
    return c.type === 'line' ? lineChart(c, d.rows) : barChart(c, d.rows)
  }).join('\n')
}

/** What moved between two runs of the same calculation: facts matched by label. Computed here, never by a hire. */
export function factChanges(before, after) {
  const was = new Map((before?.facts ?? []).map((f) => [f.label, f.value]))
  return (after?.facts ?? []).filter((f) => was.has(f.label) && was.get(f.label) !== f.value).map((f) => ({ label: f.label, was: was.get(f.label), now: f.value, unit: f.unit ?? '' }))
}

// ── the answer key ─────────────────────────────────────────────
// An approved answer is an exam question: its calculation, the data it ran
// on and the numbers it printed are all still in its folder.

/** Every number a result holds — headline facts and table cells. */
export const resultNumbers = (r) => [...(r?.facts ?? []).map((f) => f.value), ...(r?.tables ?? []).flatMap((t) => (t.rows ?? []).flat())].filter((v) => typeof v === 'number')

/** What differs between a saved result and a re-run of the SAME calculation on the SAME data. Empty = identical. */
export function resultDiff(was, now) {
  const out = []
  const got = new Map((now?.facts ?? []).map((f) => [f.label, f.value]))
  for (const f of was?.facts ?? []) {
    if (!got.has(f.label)) out.push(`"${f.label}" is gone (was ${f.value})`)
    else if (got.get(f.label) !== f.value) out.push(`"${f.label}" was ${f.value}, now ${got.get(f.label)}`)
  }
  const tables = new Map((now?.tables ?? []).map((t) => [t.title, t]))
  for (const t of was?.tables ?? []) {
    const n = tables.get(t.title)
    if (!n) { out.push(`table "${t.title}" is gone`); continue }
    if (n.rows.length !== t.rows.length) { out.push(`table "${t.title}" had ${t.rows.length} rows, now ${n.rows.length}`); continue }
    const i = t.rows.findIndex((row, k) => JSON.stringify(row) !== JSON.stringify(n.rows[k]))
    if (i >= 0) out.push(`table "${t.title}" row ${i + 1} was ${JSON.stringify(t.rows[i]).slice(0, 90)}, now ${JSON.stringify(n.rows[i]).slice(0, 90)}`)
  }
  return out
}

/**
 * The approved answer's headline numbers that a NEW calculation, written by a
 * new crew, does not produce anywhere. Labels are ignored on purpose: two
 * crews word things differently, but the same question on the same data
 * must reach the same numbers.
 */
export function missingNumbers(key, now, tol = 0.01) {
  const have = resultNumbers(now)
  return (key?.facts ?? []).filter((f) => typeof f.value === 'number' && !have.some((v) => Math.abs(v - f.value) <= tol)).map((f) => ({ label: f.label, value: f.value }))
}

export function reportHtml(s) {
  const r = s.result, w = s.words, plan = s.plan ?? {}
  const doubts = s.openProblems ?? []
  const caveats = [...new Set([...(w?.caveats ?? []), ...(s.caveats ?? []), ...(r?.notes ?? [])])]
  const body = s.status === 'needs-you'
    ? `<section class="warn"><h2>I need something from you first</h2>${plan.reason ? `<p>${esc(plan.reason)}</p>` : ''}${plan.ask?.length ? `<ul>${plan.ask.map((q, i) => `<li>${esc(q)}${plan.drafts?.[i] ? `<br><span class="dim">Draft ruling, yours to accept or change:</span> ${esc(plan.drafts[i])}` : ''}</li>`).join('')}</ul>` : ''}<p class="dim">Answer in the same question and ask again, or have the term added to <code>ops/contractor/definitions.md</code>.</p></section>`
    : s.status !== 'done'
      ? `<section class="warn"><h2>Stopped</h2><p>${esc(s.log.at(-1) ?? '')}</p></section>`
      : [
        doubts.length ? `<section class="warn"><h2>The checker still doubts this</h2><ul>${doubts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></section>` : '',
        s.second ? (s.second.failed ? `<p class="dim">A second calculator was hired to work this out alone and did not finish, so this answer rests on one calculation.</p>` : s.second.missing.length || s.second.extra.length ? `<section class="warn"><h2>Worked out twice — the two did not fully agree</h2><p class="dim">The checker was shown both. Numbers only one calculation reached:</p><ul>${[...s.second.missing.map((m) => `<li>first only — ${esc(m.label)}: ${fmt(m.value)}</li>`), ...s.second.extra.map((m) => `<li>second only — ${esc(m.label)}: ${fmt(m.value)}</li>`)].join('')}</ul></section>` : `<p class="dim">Worked out twice: a second calculator, working alone, reached the same ${s.second.agreed} headline number(s).</p>`) : '',
        s.exam ? `<section class="${s.exam.missing.length ? 'warn' : ''}"><h2>Exam: ${s.exam.missing.length ? `${s.exam.missing.length} approved number(s) did NOT come back` : 'every approved number came back'}</h2><p class="dim">A new crew was asked the approved question <code>${esc(s.exam.of)}</code> again, on the data that answer used.</p>${s.exam.missing.length ? `<ul>${s.exam.missing.map((m) => `<li>${esc(m.label)}: ${fmt(m.value)}</li>`).join('')}</ul>` : ''}</section>` : '',
        s.refreshedFrom ? `<p class="dim">Refreshed ${esc(String(s.refreshedAt ?? '').slice(0, 10))} by re-running the calculation checked for <code>${esc(s.refreshedFrom)}</code> on fresh data. No crew was hired, so there is no new write-up.</p>` : '',
        s.changes?.length ? `<h3>Since last time</h3><table><thead><tr><th>What</th><th>Was</th><th>Now</th></tr></thead><tbody>${s.changes.map((c) => `<tr><td>${esc(c.label)}</td><td class="n">${fmt(c.was)}</td><td class="n">${fmt(c.now)}${c.unit ? ` <small>${esc(c.unit)}</small>` : ''}</td></tr>`).join('')}</tbody></table>` : s.refreshedFrom ? '<p class="dim">No headline number moved since the last run.</p>' : '',
        w ? `<h2 class="headline">${esc(w.headline)}</h2>${w.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}` : s.refreshedFrom ? '' : '<p class="dim">The write-up was thrown away because it used numbers the calculation did not produce. The numbers below are the answer.</p>',
        r.facts?.length ? `<div class="facts">${r.facts.map((f) => `<div class="fact"><b>${fmt(f.value)}${f.unit ? ` <small>${esc(f.unit)}</small>` : ''}</b><span>${esc(f.label)}</span></div>`).join('')}</div>` : '',
        chartsHtml(r),
        ...(r.tables ?? []).map((t) => `<h3>${esc(t.title)}</h3><table><thead><tr>${t.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c, i) => `<td${isNum(c) ? ' class="n"' : ''} data-label="${esc(t.columns[i])}">${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`),
        caveats.length ? `<h3>Before you trust it</h3><ul>${caveats.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '',
        `<h3>How it was worked out</h3><p>${esc(plan.method)}</p>`,
        `<p class="dim">Every number above was printed by <code>calc.mjs</code> in this folder, run by the contractor with no network and no write access. ${s.snapshot ? `Rosters, prices, finished trades, picks and weekly scores were read from the live database at ${esc(s.snapshot.at)}.` : 'The live database was not read.'} A second, stronger model read the calculation${doubts.length ? ' and still lists the doubts at the top' : ' and passed it'}.</p>`,
        s.after ? `<p class="dim">A follow-up to: ${esc(s.after.question)} (<code>${esc(s.after.id)}</code>)</p>` : '',
        `<h3>What next</h3><p class="dim">This report is private to this Mac.</p><pre>node ops/graph/contractor.mjs ask --after ${esc(s.id)} "a follow-up question"\nnode ops/graph/contractor.mjs repeat add ${esc(s.id)}      re-run it after every week's scores\nnode ops/graph/contractor.mjs share ${esc(s.id)}           preview it as a League Feed post\nnode ops/graph/contractor.mjs build --answer ${esc(s.id)}  have a crew build it into the site</pre>`,
      ].join('\n')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(plan.title || 'IFFL answer')}</title><style>
body{margin:0;background:#0A0D1A;color:#fff;font:16px/1.5 -apple-system,system-ui,sans-serif}main{max-width:860px;margin:0 auto;padding:28px 16px 60px}
.q{color:#9EA8B8;border-left:3px solid #E63946;padding-left:12px;margin:0 0 20px}h1{font-size:22px;margin:0 0 6px}.headline{font-size:20px;color:#F4A261}h3{margin:28px 0 8px;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#9EA8B8}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:18px 0}.fact{background:#141827;border-radius:10px;padding:12px}.fact b{display:block;font-size:22px;color:#F4A261;font-variant-numeric:tabular-nums}.fact span{color:#9EA8B8;font-size:13px}
table{width:100%;border-collapse:collapse;background:#141827;border-radius:10px;overflow:hidden;font-size:14px}th,td{padding:7px 10px;text-align:left;border-bottom:1px solid #1E2235}th{color:#9EA8B8;font-weight:600}td.n{text-align:right;font-variant-numeric:tabular-nums}
.chart{margin:18px 0;background:#141827;border-radius:10px;padding:14px}.chart figcaption{color:#9EA8B8;font-size:13px;margin-bottom:10px}
.bar{display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:10px;align-items:center;padding:3px 0;font-size:13px}.bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bt{position:relative;height:14px}.bt i{position:absolute;top:0;bottom:0;background:#F4A261;border-radius:0 4px 4px 0}.bt i.neg{background:#9EA8B8;border-radius:4px 0 0 4px}.bt u{position:absolute;top:-2px;bottom:-2px;width:1px;background:#9EA8B8}.bv{font-variant-numeric:tabular-nums;min-width:52px;text-align:right}.bar:hover .bt i{filter:brightness(1.2)}
.chart svg{width:100%;height:auto;display:block}.chart polyline{fill:none;stroke:#F4A261;stroke-width:2;stroke-linejoin:round}.chart circle{fill:#F4A261;stroke:#141827;stroke-width:2}.chart circle:hover{r:6}.chart text{fill:#9EA8B8;font-size:11px}.chart .grid{stroke:#1E2235;stroke-width:1}
@media(max-width:700px){table,tbody,tr,td{display:block}thead{display:none}tr{padding:8px 10px;border-bottom:1px solid #1E2235}td,td.n{border:0;padding:2px 0;display:flex;justify-content:space-between;gap:12px;text-align:right}td::before{content:attr(data-label);color:#9EA8B8;text-align:left}}
.warn{background:#2a1418;border:1px solid #E63946;border-radius:10px;padding:4px 16px;margin:16px 0}.dim{color:#9EA8B8;font-size:14px}pre,code{background:#1E2235;border-radius:6px;padding:2px 6px;font-size:13px}pre{padding:10px;white-space:pre-wrap;word-break:break-all}
</style></head><body><main><h1>${esc(plan.title || 'IFFL answer')}</h1><p class="q">${esc(s.question)}</p>${body}</main></body></html>`
}

// ── sharing an answer with the league ──────────────────────────
// The feed publishes itself because CODE checks its numbers. An answer earns
// the same trust the same way — its numbers were printed by a sealed
// calculation and its words were held to them — plus one thing the feed does
// not have: the commissioner reads it first and says yes.
export function shareProblems(s) {
  if (!s || s.status !== 'done') return [`this answer never finished (${s?.status ?? 'missing'})`]
  const out = []
  if (s.openProblems?.length) out.push('the checker still has doubts about it — they would go out to the league as fact')
  if (!s.words?.headline || !s.words?.paragraphs?.length) out.push('it has no write-up (a refreshed or numbers-only answer cannot be shared — ask it again)')
  return out
}

/** The leagueFeed document for an answer. Same fields the feed's own posts carry; `type: answer` renders as league news. */
export function sharePost(s, now) {
  const body = [...s.words.paragraphs, ...(s.words.caveats?.length ? [`Worth knowing: ${s.words.caveats.join(' ')}`] : [])].join('\n\n')
  return {
    type: 'answer', season: Number(String(now).slice(0, 4)), week: null,
    title: s.words.headline, body, writer: 'contractor', attempts: 1,
    facts: { question: s.question, answerId: s.id, method: s.plan?.title ?? '' },
    hidden: false, publishedAt: now, updatedAt: now,
  }
}

/** Plain JS → Firestore REST fields (strings, numbers, booleans, null, maps; ISO strings under *At keys become timestamps). */
export function encodeFields(obj) {
  const enc = (v, k = '') => {
    if (v == null) return { nullValue: null }
    if (typeof v === 'boolean') return { booleanValue: v }
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
    if (typeof v === 'string') return /At$/.test(k) && /^\d{4}-\d\d-\d\dT/.test(v) ? { timestampValue: v } : { stringValue: v }
    if (Array.isArray(v)) return { arrayValue: { values: v.map((x) => enc(x)) } }
    return { mapValue: { fields: encodeFields(v) } }
  }
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, enc(v, k)]))
}

// ── asking from the phone ──────────────────────────────────────
// Admin → Ask writes contractorAsks/{id} = { question, after, status: 'asked',
// askedAt }. The rules let only the commissioner create one and nobody edit
// one from a browser; the Mac picks it up, answers it, and writes the report
// back to the same document.
export const ASK_MAX = 500
export const ASK_STALE_MIN = 45 // a run still "working" after this long died with the Mac
const REPORT_MAX = 900 * 1000 // a Firestore document holds 1MB

/** Why a request from the inbox is not run. */
export function askProblems(doc) {
  const q = doc?.question
  if (typeof q !== 'string' || !q.trim()) return ['the question is empty']
  if (q.length > ASK_MAX) return [`the question is over ${ASK_MAX} characters`]
  if (doc.after != null && !/^[a-z0-9-]{1,80}$/.test(String(doc.after))) return ['the follow-up does not name a real answer']
  return []
}

/** What goes back to the phone when a run ends, from the answer's saved state. */
export function inboxResult(s, html, now) {
  const status = ['done', 'needs-you', 'stopped'].includes(s?.status) ? s.status : 'stopped'
  const note = status === 'needs-you' ? (s.plan?.reason || (s.plan?.ask ?? []).join(' / ')) : status === 'stopped' ? String(s?.log?.at(-1) ?? 'it stopped').replace(/^\S+\s+STOPPED: /, '') : ''
  const fits = typeof html === 'string' && html.length <= REPORT_MAX
  return {
    status, finishedAt: now, answerId: s?.id ?? '',
    title: s?.plan?.title ?? '', headline: s?.words?.headline ?? '',
    note: String(note).slice(0, 600),
    reportHtml: fits ? html : '',
    ...(fits ? {} : { note: `${String(note).slice(0, 400)} The report is too large for the phone — open it on the Mac.`.trim() }),
  }
}
