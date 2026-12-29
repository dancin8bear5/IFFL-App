// What the contractor's crews are told about the past.
//
// No model is retrained here. "Learning" is text put into the next hire's
// brief, and every line of it traces to one of two sources:
//   1. THE COMMISSIONER — a ruling he wrote, an answer he approved onto the
//      key, a pull request he merged or closed.
//   2. CODE — a check that rejected a hire's work, or the stronger checker
//      whose finding made the calculator fix its file.
// A hire's opinion of its own work is never a source.

export const LESSON_MIN = 2 // different answers a mistake must show up in before it is told to everyone
export const LESSON_MAX = 6 // told per brief
export const LOG_MAX = 400

/** The same mistake, whatever names and numbers it was made with. Checks word a rejection as "the rule — what you did"; the rule is the lesson. */
export const lessonKey = (text) => String(text).split(' — ')[0].toLowerCase().replace(/`[^`]*`|"[^"]*"|'[^']*'/g, '_').replace(/\d+(\.\d+)?/g, '#').replace(/[^a-z#_ ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70)

// Not the hire's mistake, so nothing to learn from.
const NOISE = /the session did not finish|signed out|not logged in/i

/** The log with these rejections added. `source` is `code` or `checker`. */
export function addLessons(log, { answer, role, source, problems, at }) {
  const add = (problems ?? []).filter((p) => p && !NOISE.test(p)).map((p) => ({ at, answer, role, source, text: String(p).slice(0, 300), key: lessonKey(p) }))
  return [...(Array.isArray(log) ? log : []), ...add].slice(-LOG_MAX)
}

/** Mistakes made in at least `min` different answers by this role, most common first. */
export function standing(log, role, { min = LESSON_MIN, max = LESSON_MAX } = {}) {
  const groups = new Map()
  for (const l of Array.isArray(log) ? log : []) {
    if (l.role !== role || !l.key) continue
    const g = groups.get(l.key) ?? { text: l.text, source: l.source, answers: new Set() }
    g.answers.add(l.answer); g.text = l.text
    groups.set(l.key, g)
  }
  return [...groups.values()].filter((g) => g.answers.size >= min).sort((a, b) => b.answers.size - a.answers.size).slice(0, max).map((g) => ({ text: g.text, source: g.source, times: g.answers.size }))
}

export const lessonsNote = (list) => (list.length ? `## Mistakes earlier hires in your job made — do not repeat them
Each was caught on more than one question, by ${list.some((l) => l.source === 'checker') ? 'an automatic check or the checker' : 'an automatic check'}:
${list.map((l) => `- ${l.text} (${l.times} questions)`).join('\n')}` : '')

/** Approved answers, for the analyst: how the commissioner has accepted a question being answered. */
export const examplesNote = (examples) => (examples.length ? `## Methods the commissioner has APPROVED
He put these answers on his answer key. If the new question is the same kind, follow the same method and the same reading of the terms; if it is a different kind, ignore them.
${examples.map((e) => `- Asked: ${e.question}\n  Method (${e.title}): ${String(e.method).slice(0, 700)}`).join('\n')}` : '')

/** Past contractor pull requests, for the architect. Titles only. */
export function prHistoryText(prs) {
  const of = (state) => (prs ?? []).filter((p) => p.state === state).map((p) => `- ${p.title}`).slice(0, 15)
  const merged = of('MERGED'), closed = of('CLOSED')
  if (!merged.length && !closed.length) return ''
  return `## What happened to this crew's earlier pull requests
${merged.length ? `MERGED — the commissioner wanted these:\n${merged.join('\n')}\n` : ''}${closed.length ? `CLOSED WITHOUT MERGING — he did not; do not design the same thing again:\n${closed.join('\n')}\n` : ''}Build what was asked now; use this only to judge size and style.`
}
