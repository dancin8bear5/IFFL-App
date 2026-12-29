import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { riskOf, threeTests, mergeProblems, queue, queueHtml, SMALL } from '../contractor/review.mjs'
import { review, recordInspected, readInspected } from './review.mjs'

const f = (path, additions = 10, deletions = 2) => ({ path, additions, deletions })
const PR = (over = {}) => ({ number: 7, title: 'Tidy a note', url: 'u', labels: [{ name: 'contractor' }], isDraft: false, headRefOid: 'abc', headRefName: 'contractor/x', baseRefName: 'main', mergeable: 'MERGEABLE', createdAt: '2026-11-25T00:00:00Z', files: [f('docs/agents/09-contractor.md')], statusCheckRollup: [{ name: 'test', conclusion: 'SUCCESS' }, { name: 'deploy', conclusion: 'SKIPPED' }], ...over })
const OK = { branch: 'contractor/x', sha: 'abc', passed: true }

test('docs and small web changes are low risk; everything else needs him', () => {
  assert.equal(riskOf([f('CLAUDE.md'), f('docs/agents/x.md'), f('web/src/views/DashboardView.jsx')]).level, 'low')
  for (const p of ['firestore.rules', 'functions/index.js', 'ops/contractor/definitions.md', 'ops/graph/contractor.mjs', '.github/workflows/deploy.yml', 'data/trades-2025-on.csv', 'web/package.json', 'web/src/services/firestoreService.js', 'web/src/context/AppContext.jsx', 'web/src/views/AdminView.jsx', 'web/src/components/AdminAsk.jsx', 'web/src/views/LoginView.jsx', 'web/e2e/x.spec.js'])
    assert.equal(riskOf([f(p)]).level, 'needs-you', p)
  assert.match(riskOf([f('web/src/services/a.test.js', 0, 40)]).why[0], /deleted or emptied/)
  assert.match(riskOf(Array.from({ length: SMALL.files + 1 }, (_, i) => f(`web/src/a${i}.js`, 1, 0))).why.join(), /web files changed/)
  assert.match(riskOf([f('web/src/a.js', SMALL.lines, 1)]).why.join(), /web lines changed/)
  assert.equal(riskOf([f('docs/big.md', 5000, 0)]).level, 'low')
  assert.equal(riskOf([]).level, 'needs-you')
  assert.equal(riskOf(null).level, 'needs-you')
})

test('all three tests must pass, and the inspector must have judged exactly this version', () => {
  assert.deepEqual(mergeProblems(PR(), riskOf(PR().files), threeTests(PR(), { inspected: OK, exam: true })), [])
  const why = (pr, extra) => mergeProblems(pr, riskOf(pr.files), threeTests(pr, { inspected: OK, exam: true, ...extra })).join(' | ')
  assert.match(why(PR({ statusCheckRollup: [{ name: 'test', conclusion: 'FAILURE' }] })), /tests have not passed/)
  assert.match(why(PR({ statusCheckRollup: [] })), /have not run/)
  assert.match(why(PR({ headRefOid: 'moved' })), /changed since the inspector/)
  assert.match(why(PR(), { inspected: { ...OK, passed: false } }), /still listed problems/)
  assert.match(why(PR(), { inspected: null }), /no inspection on record/)
  assert.match(why(PR(), { exam: false }), /exam FAILED/)
  assert.match(why(PR(), { exam: null }), /exam was not run/)
  assert.match(why(PR({ isDraft: true })), /draft/)
  assert.match(why(PR({ labels: [{ name: 'scout' }] })), /not built by the contractor/)
  assert.match(why(PR({ baseRefName: 'other' })), /not main/)
  assert.match(why(PR({ mergeable: 'CONFLICTING' })), /conflicts with main/)
  // Still not merged, but never called a conflict: five clean pull requests were once reported as conflicting.
  assert.match(why(PR({ mergeable: 'UNKNOWN' })), /has not finished checking/)
  assert.doesNotMatch(why(PR({ mergeable: 'UNKNOWN' })), /conflict/)
})

function hub(prs) { const h = { merged: [], open: () => prs, merge: (pr) => { h.merged.push(pr.number) } }; return h }
const root = () => mkdtempSync(join(tmpdir(), 'review-'))

test('looking merges nothing; --merge merges only what passed everything, and runs the exam only when it could matter', async () => {
  const r = root(); recordInspected(r, OK)
  const prs = [PR(), PR({ number: 8, title: 'Rules', files: [f('firestore.rules')] })]
  let exams = 0
  const exam = async () => { exams += 1; return true }
  const h = hub(prs)
  const look = await review({ root: r, github: h, exam, say: () => {}, write: false })
  assert.deepEqual(h.merged, [])
  assert.deepEqual(look.rows.map((x) => [x.number, x.self]), [[8, false], [7, true]])
  const go = await review({ root: r, github: h, exam, merge: true, say: () => {}, write: false })
  assert.deepEqual(h.merged, [7])
  assert.deepEqual(go.rows.map((x) => x.number), [8])
  const none = hub([prs[1]])
  exams = 0
  await review({ root: r, github: none, exam, merge: true, say: () => {}, write: false })
  assert.equal(exams, 0)
  assert.deepEqual(none.merged, [])
})

test('a failed or broken exam merges nothing; a merge GitHub refuses stays in the queue', async () => {
  const r = root(); recordInspected(r, OK)
  for (const exam of [async () => false, async () => { throw new Error('boom') }]) {
    const h = hub([PR()])
    await review({ root: r, github: h, exam, merge: true, say: () => {}, write: false })
    assert.deepEqual(h.merged, [])
  }
  const h = { open: () => [PR()], merge: () => { throw new Error('head moved') } }
  const out = await review({ root: r, github: h, exam: async () => true, merge: true, say: () => {}, write: false })
  assert.deepEqual(out.merged, [])
  assert.equal(out.rows.length, 1)
})

test('at most three merge in one run; the record keeps one entry per branch', async () => {
  const r = root()
  const prs = [1, 2, 3, 4, 5].map((n) => PR({ number: n, headRefName: `contractor/b${n}` }))
  for (const p of prs) recordInspected(r, { branch: p.headRefName, sha: 'abc', passed: true })
  recordInspected(r, { branch: 'contractor/b1', sha: 'abc', passed: true })
  assert.equal(readInspected(r).length, 5)
  const h = hub(prs)
  await review({ root: r, github: h, exam: async () => true, merge: true, say: () => {}, write: false })
  assert.equal(h.merged.length, 3)
})

test('the page escapes titles and says merging never deploys', () => {
  const html = queueHtml(queue([PR({ title: '<b>x</b>' })], { now: new Date('2026-11-28T00:00:00Z') }), { at: 'now' })
  assert.ok(!html.includes('<b>x</b>'))
  assert.match(html, /merging never deploys/)
  assert.match(html, /3 day\(s\) old/)
})
