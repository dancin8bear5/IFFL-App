// The review queue's hands: reads open pull requests with `gh`, runs the exam,
// and — only with `--merge` — merges what ops/contractor/review.mjs allows.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as R from '../contractor/review.mjs'

export const inspectedPath = (root) => join(root, 'out/contractor/inspected.json')
export function readInspected(root) { try { const l = JSON.parse(readFileSync(inspectedPath(root), 'utf8')); return Array.isArray(l) ? l : [] } catch { return [] } }
/** The contractor's own record that its inspector passed (or not) one exact version of a branch. Mac only. */
export function recordInspected(root, entry) {
  const p = inspectedPath(root)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify([...readInspected(root).filter((e) => e.branch !== entry.branch), entry].slice(-200), null, 1))
}

export function realGitHub(root) {
  const gh = (...a) => execFileSync('gh', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  return {
    /** Asking is what makes GitHub work out `mergeable`; right after main moves the first answer is UNKNOWN, so ask again. */
    open() {
      let prs = []
      for (let n = 0; n < 4; n++) {
        prs = JSON.parse(gh('pr', 'list', '--state', 'open', '--limit', '50', '--json', 'number,title,url,labels,isDraft,headRefOid,headRefName,baseRefName,mergeable,createdAt,files,statusCheckRollup'))
        if (!prs.some((p) => p.mergeable === 'UNKNOWN')) break
        execFileSync('/bin/sleep', ['4'])
      }
      return prs
    },
    // --match-head-commit: if the branch moved after it was judged, GitHub refuses.
    merge: (pr) => gh('pr', 'merge', String(pr.number), '--squash', '--match-head-commit', pr.headRefOid),
  }
}

/**
 * @param exam   async () => true | false — the answer-key exam; run only if something could merge on it
 * @param merge  false = look only
 */
export async function review({ root, github = realGitHub(root), exam, merge = false, say = console.log, now = new Date(), write = true }) {
  const prs = github.open()
  const inspected = readInspected(root)
  const inspectedFor = (pr) => inspected.find((e) => e.branch === pr.headRefName) ?? null
  // First pass with the exam assumed passed: is there anything it would decide?
  const hopeful = R.queue(prs, { inspectedFor, exam: true, now }).some((r) => r.self)
  let examOk = null
  if (hopeful && exam) { try { examOk = (await exam()) === true } catch { examOk = false } }
  let rows = R.queue(prs, { inspectedFor, exam: examOk, now })
  const merged = []
  if (merge) {
    for (const r of rows.filter((x) => x.self).slice(0, R.MERGES_PER_RUN)) {
      const pr = prs.find((p) => p.number === r.number)
      try { github.merge(pr); merged.push({ number: r.number, title: r.title }); say(`[review] merged #${r.number} — ${r.title}`) } catch (e) { say(`[review] #${r.number} did not merge: ${String(e.stderr || e.message).trim().split('\n').at(-1)}`) }
    }
    rows = rows.filter((r) => !merged.some((m) => m.number === r.number))
  }
  say(R.queueText(rows))
  const file = join(root, 'out/contractor/review.html')
  if (write) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, R.queueHtml(rows, { at: now.toISOString().slice(0, 16).replace('T', ' '), merged })) }
  return { rows, merged, file, exam: examOk }
}
