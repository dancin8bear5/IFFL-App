// The weekly review queue, and the ONE way a pull request merges without the
// commissioner: it is low-risk AND passes all three tests (his ruling,
// Nov 28, 2026). Everything here is pure; ops/graph/review.mjs does the asking.
//
// Low-risk is judged from the FILES, never from the title, the label or what
// the crew says about its own work.

export const SMALL = { files: 5, lines: 150 } // "small web change"
export const MERGES_PER_RUN = 3

const DOC = (p) => /^docs\/.+\.md$/.test(p) || /^[^/]+\.md$/.test(p) || /^web\/[^/]+\.md$/.test(p)
const WEB = (p) => /^web\/src\/.+/.test(p)
// Inside web/src but never self-merging: who may see or write what.
const GUARDED = /^web\/src\/(context\/|services\/firestoreService\.|firebase\.|views\/(Admin|Login)|components\/(Admin|Login)|.*[Aa]dmin.*)/

/** `files` = [{path, additions, deletions}] → { level: 'low' | 'needs-you', why: [...] }. */
export function riskOf(files) {
  const why = []
  if (!Array.isArray(files) || !files.length) return { level: 'needs-you', why: ['the changed files could not be read'] }
  const web = files.filter((f) => WEB(f.path))
  for (const f of files) {
    if (DOC(f.path)) continue
    if (!WEB(f.path)) why.push(`${f.path} is outside docs and web/src`)
    else if (GUARDED.test(f.path)) why.push(`${f.path} is sign-in, Admin or data access`)
    else if (!f.additions && f.deletions) why.push(`${f.path} is deleted or emptied`)
  }
  const lines = web.reduce((n, f) => n + (f.additions ?? 0) + (f.deletions ?? 0), 0)
  if (web.length > SMALL.files) why.push(`${web.length} web files changed (more than ${SMALL.files})`)
  if (lines > SMALL.lines) why.push(`${lines} web lines changed (more than ${SMALL.lines})`)
  return { level: why.length ? 'needs-you' : 'low', why: [...new Set(why)].slice(0, 6) }
}

/** The three tests, each `{ pass, note }`. `inspected` is the contractor's own record for this branch. */
export function threeTests(pr, { inspected = null, exam = null } = {}) {
  const ci = (pr.statusCheckRollup ?? []).filter((c) => c.name === 'test')
  const tests = ci.length && ci.every((c) => c.conclusion === 'SUCCESS')
  const insp = inspected && inspected.passed === true && inspected.sha === pr.headRefOid
  return {
    tests: { pass: Boolean(tests), note: tests ? 'GitHub tests and build passed' : ci.length ? 'GitHub tests have not passed' : 'GitHub tests have not run' },
    inspector: { pass: Boolean(insp), note: insp ? 'the inspector approved exactly this version' : !inspected ? 'no inspection on record (not built by the contractor on this Mac)' : inspected.passed !== true ? 'the inspector still listed problems' : 'changed since the inspector approved it' },
    exam: { pass: exam === true, note: exam === true ? 'the answer-key exam passed' : exam === false ? 'the answer-key exam FAILED' : 'the answer-key exam was not run' },
  }
}

/** Why this pull request may NOT merge itself. Empty = it may. */
export function mergeProblems(pr, risk, tests) {
  const out = []
  if (pr.isDraft) out.push('it is a draft')
  if (pr.baseRefName !== 'main') out.push(`it targets ${pr.baseRefName}, not main`)
  if (!(pr.labels ?? []).some((l) => l.name === 'contractor')) out.push('it was not built by the contractor')
  // UNKNOWN is not a conflict: GitHub works this out lazily and answers UNKNOWN for a while after main moves.
  if (pr.mergeable === 'CONFLICTING') out.push('it conflicts with main and needs updating')
  else if (pr.mergeable !== 'MERGEABLE') out.push('GitHub has not finished checking whether it merges cleanly — look again in a minute')
  if (risk.level !== 'low') out.push(...risk.why)
  for (const t of Object.values(tests)) if (!t.pass) out.push(t.note)
  return out
}

/** One row per open pull request, the ones that need him first. */
export function queue(prs, { inspectedFor = () => null, exam = null, now = new Date() } = {}) {
  return (prs ?? []).map((pr) => {
    const risk = riskOf(pr.files)
    const tests = threeTests(pr, { inspected: inspectedFor(pr), exam })
    const blocks = mergeProblems(pr, risk, tests)
    const days = Math.max(0, Math.floor((now - new Date(pr.createdAt)) / 86400000))
    return { number: pr.number, title: pr.title, url: pr.url, days, risk, tests, blocks, self: blocks.length === 0 }
  }).sort((a, b) => Number(a.self) - Number(b.self) || b.days - a.days)
}

export const queueText = (rows) => (rows.length ? rows.map((r) => `#${r.number}  ${r.title}\n     ${r.days} day(s) old · ${r.self ? 'LOW RISK, all three tests pass — may merge itself' : `waits for you: ${r.blocks.slice(0, 3).join('; ')}`}`).join('\n') : 'No pull request is open.')

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const tick = (t) => `<span class="${t.pass ? 'ok' : 'no'}" title="${esc(t.note)}">${t.pass ? '✓' : '✗'}</span>`
export const queueHtml = (rows, { at, merged = [] } = {}) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>IFFL review queue</title>
<style>body{font:15px/1.5 -apple-system,system-ui,sans-serif;background:#0A0D1A;color:#fff;margin:0;padding:20px 16px;max-width:820px;margin:auto}h1{font-size:20px}.card{background:#141827;border-radius:10px;padding:12px 14px;margin:10px 0}.dim{color:#9EA8B8;font-size:13px}.ok{color:#5ad18a}.no{color:#E63946}a{color:#F4A261}ul{margin:6px 0 0 18px;padding:0}</style>
<h1>Review queue</h1><p class="dim">${esc(at)} · ${rows.length} open · merging never deploys</p>
${merged.length ? `<div class="card"><b>Merged themselves this run</b><ul>${merged.map((m) => `<li>#${m.number} ${esc(m.title)}</li>`).join('')}</ul></div>` : ''}
${rows.map((r) => `<div class="card"><a href="${esc(r.url)}">#${r.number}</a> <b>${esc(r.title)}</b><div class="dim">${r.days} day(s) old · tests ${tick(r.tests.tests)} inspector ${tick(r.tests.inspector)} exam ${tick(r.tests.exam)} · ${r.risk.level === 'low' ? 'low risk' : 'needs your look'}</div>${r.self ? '<div class="ok">May merge itself.</div>' : `<ul class="dim">${r.blocks.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`}</div>`).join('') || '<p>No pull request is open.</p>'}`
