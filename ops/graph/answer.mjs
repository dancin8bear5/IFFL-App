// answer — the contractor's ANSWER mode. You ask a question about the
// league; a crew works it out; you get a private report on this Mac.
//
//   node ops/graph/contractor.mjs ask "who is the best keeper value from 2026"
//
//   contractor
//     ├─ analyst     decides HOW to answer, from the commissioner's
//     │              definitions and the real data. If a term is not
//     │              defined it stops and asks — it never picks a meaning.
//     ├─ calculator  writes calc.mjs. The CONTRACTOR runs it, sealed (no
//     │              network, no writes, no reads outside its folder), and
//     │              takes every number from what it prints.
//     ├─ checker     a different, stronger model reads the calculation and
//     │              its output and names what is wrong; one fix round.
//     └─ writer      a headline and a few paragraphs. A digit in the words
//                    that the calculation did not print throws them away,
//                    and the report shows the numbers alone.
//
// It reads the committed league files plus four things from the live
// database — rosters and prices, FINISHED trades, draft picks, weekly
// scores (the list is LIVE in ../contractor/answer.mjs) — fetched by this
// code with the Mac's gcloud login and handed to the crew as files. The crew
// holds no login and cannot reach the database. Nothing is ever written
// to it, and nothing here touches the repo — reports live in
// out/contractor/answers/, which git ignores.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as A from '../contractor/answer.mjs'
import * as L from '../contractor/learn.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const PROJECT = 'iffl-auth'
const FS_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
const DATA = /\.(csv|json|md)$/
const NOT_DATA = /^big-board/ // the commissioner's private keep/drop calls never reach a crew

export class Stop extends Error {}

/** One collection, read-only, trimmed to its allowlist. */
async function fetchCollection(spec, token) {
  const rows = []
  let page = ''
  do {
    const res = await fetch(`${FS_BASE}/${spec.collection}?pageSize=300${page ? `&pageToken=${page}` : ''}`, { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) throw new Error(`Firestore answered ${res.status} for ${spec.collection}`)
    const body = await res.json()
    rows.push(...(body.documents ?? []).map((d) => A.trimLive(spec, d)).filter(Boolean))
    page = body.nextPageToken ?? ''
  } while (page)
  return rows
}

/** Everything in A.LIVE, read-only: { 'players.json': [...], … }. Throws if the gcloud login is gone. */
export async function fetchLive() {
  const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  const got = await Promise.all(A.LIVE.map((spec) => fetchCollection(spec, token)))
  const out = Object.fromEntries(A.LIVE.map((spec, i) => [spec.file, got[i]]))
  if (!out['players.json'].length) throw new Error('the players collection came back empty')
  return out
}

/**
 * macOS sandbox for the calculation: no network, no writes, no reading the Mac
 * beyond its own folder and Node itself. Node resolves its script's real path
 * by lstat-ing every folder above it, so those folders (home included) may be
 * stat-ed — their existence, never their contents.
 */
export function sealProfile(folder, home = process.env.HOME, node = resolve(process.execPath, '../..')) {
  const above = new Set()
  for (const p of [folder, node]) {
    for (let d = dirname(p); d.startsWith(home) && d.length >= home.length; d = dirname(d)) { above.add(d); if (d === home) break }
  }
  const stat = above.size ? `(allow file-read-metadata ${[...above].sort().map((d) => `(literal "${d}")`).join(' ')})` : ''
  return `(version 1)(allow default)(deny network*)(deny file-write*)(allow file-write* (literal "/dev/null"))(deny file-read* (subpath "${home}"))(allow file-read* (subpath "${folder}") (subpath "${node}"))${stat}`
}

/** Everything that touches the disk, the database or a process — faked in tests. */
export function realDesk(root = ROOT) {
  return {
    preflight() {
      let status = ''
      try { status = execFileSync('claude', ['auth', 'status'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: Object.fromEntries(Object.entries(process.env).filter(([k]) => !['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'].includes(k))) }) } catch (e) { status = String(e.stdout ?? '') }
      let ok = false
      try { ok = JSON.parse(status).loggedIn === true } catch { /* unreadable = signed out */ }
      if (!ok) throw new Stop('Claude Code is signed out on this Mac — run `claude auth login` in Terminal, then ask again')
    },
    /** A fresh folder holding copies of the league files and today's rosters. */
    async open(folder) {
      mkdirSync(join(folder, 'data'), { recursive: true })
      for (const f of readdirSync(join(root, 'data'))) if (DATA.test(f) && !NOT_DATA.test(f)) copyFileSync(join(root, 'data', f), join(folder, 'data', f))
      copyFileSync(join(root, 'ops/contractor/definitions.md'), join(folder, 'definitions.md'))
      try {
        const live = await fetchLive()
        for (const [file, rows] of Object.entries(live)) writeFileSync(join(folder, file), JSON.stringify(rows))
        return { at: new Date().toISOString(), count: live['players.json'].length, files: Object.fromEntries(Object.entries(live).map(([f, rows]) => [f, rows.length])) }
      } catch (e) {
        return { missing: String(e.message ?? e).slice(0, 160) }
      }
    },
    /** The exam's desk: the SAME data an approved answer ran on, with TODAY'S definitions. Nothing is fetched. */
    reopen(from, folder) {
      mkdirSync(join(folder, 'data'), { recursive: true })
      for (const f of readdirSync(join(from, 'data'))) copyFileSync(join(from, 'data', f), join(folder, 'data', f))
      for (const { file } of A.LIVE) if (existsSync(join(from, file))) copyFileSync(join(from, file), join(folder, file))
      copyFileSync(join(root, 'ops/contractor/definitions.md'), join(folder, 'definitions.md'))
    },
    files(folder) { return readdirSync(folder).filter((f) => f !== 'data') },
    read(folder, name) { return existsSync(join(folder, name)) ? readFileSync(join(folder, name), 'utf8') : '' },
    write(folder, name, text) { mkdirSync(folder, { recursive: true }); writeFileSync(join(folder, name), text) },
    /** Move a file the calculator should not have left out of its way — never deleted. */
    shelve(folder, name) { mkdirSync(join(folder, 'crew/strays'), { recursive: true }); renameSync(join(folder, name), join(folder, 'crew/strays', `${Date.now()}-${name}`)) },
    /** Run calc.mjs sealed; returns what it printed. */
    run(folder) {
      const real = execFileSync('/bin/pwd', ['-P'], { cwd: folder, encoding: 'utf8' }).trim()
      return execFileSync('/usr/bin/sandbox-exec', ['-p', sealProfile(real), process.execPath, 'calc.mjs'], { cwd: real, encoding: 'utf8', timeout: 90 * 1000, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], env: { PATH: '/usr/bin:/bin' } })
    },
    show(path) { try { execFileSync('/usr/bin/open', [path], { stdio: 'ignore' }) } catch { /* the path is printed anyway */ } },
    /** Every answer folder's name, oldest first (the name ends in its date and time). */
    list(dir) { return existsSync(dir) ? readdirSync(dir).filter((f) => existsSync(join(dir, f, 'state.json'))).sort((a, b) => a.slice(-13).localeCompare(b.slice(-13))) : [] },
    /** The ONE write this mode ever makes to the live database: a League Feed post, on `share --yes`. */
    async post(path, doc) {
      const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      const res = await fetch(`${FS_BASE}/${path}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: A.encodeFields(doc) }) })
      if (!res.ok) throw new Error(`Firestore answered ${res.status} writing ${path}`)
    },
    /** The phone's inbox: every request, oldest first. */
    async asks() {
      const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      const res = await fetch(`${FS_BASE}/contractorAsks?pageSize=200`, { headers: { Authorization: `Bearer ${token}` } })
      if (!res.ok) throw new Error(`Firestore answered ${res.status} reading the inbox`)
      const docs = ((await res.json()).documents ?? []).map((d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields ?? {}).map(([k, v]) => [k, A.decodeValue(v)])) }))
      return docs.sort((a, b) => String(a.askedAt ?? '').localeCompare(String(b.askedAt ?? '')))
    },
    /** Change only the named fields of one request — never the question. */
    async patch(id, fields) {
      const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
      const res = await fetch(`${FS_BASE}/contractorAsks/${encodeURIComponent(id)}?${mask}&currentDocument.exists=true`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: A.encodeFields(fields) }) })
      if (!res.ok) throw new Error(`Firestore answered ${res.status} writing the inbox`)
    },
    async exists(path) {
      const token = execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      const res = await fetch(`${FS_BASE}/${path}`, { headers: { Authorization: `Bearer ${token}` } })
      if (res.status === 404) return false
      if (!res.ok) throw new Error(`Firestore answered ${res.status} reading ${path}`)
      return true
    },
  }
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'question'

export class Answers {
  /**
   * @param dir   where answers live (out/contractor/answers)
   * @param hire  async ({kind, prompt, cwd, schema}) => {out, cost}
   * @param desk  disk, database and sandbox (realDesk, or a fake in tests)
   */
  constructor({ dir, hire, desk = realDesk(), say = console.log, now = () => new Date() }) {
    Object.assign(this, { dir, hire, desk, say, now })
    this.state = null
  }

  /** The mistakes log: one file for every answer, on the Mac only. */
  lessons() { try { const l = JSON.parse(this.desk.read(this.dir, 'lessons.json') || '[]'); return Array.isArray(l) ? l : [] } catch { return [] } }
  learn(role, source, problems) {
    try { this.desk.write(this.dir, 'lessons.json', JSON.stringify(L.addLessons(this.lessons(), { answer: this.state.id, role, source, problems, at: this.now().toISOString() }), null, 1)) } catch { /* a lesson lost is not an answer lost */ }
  }
  /** What this role is told before it starts: mistakes made on at least two earlier questions. */
  told(role) { return L.lessonsNote(L.standing(this.lessons().filter((l) => l.answer !== this.state.id), role)) }
  /** The analyst's examples: the methods of answers on the key. Never during an exam — that would hand over the answer. */
  examples() {
    return this.keys().slice(-4).map((k) => { try { const st = JSON.parse(this.desk.read(join(this.dir, k.id), 'state.json')); return st.plan?.method ? { question: st.question, title: st.plan.title ?? '', method: st.plan.method } : null } catch { return null } }).filter(Boolean)
  }

  save() {
    const s = this.state
    this.desk.write(s.folder, 'state.json', JSON.stringify(s, null, 2))
    this.desk.write(s.folder, 'report.html', A.reportHtml(s))
  }

  note(msg) {
    this.state.log.push(`${this.now().toTimeString().slice(0, 8)}  ${msg}`)
    this.say(`[contractor] ${msg}`)
    this.save()
  }

  /** Hire, check by code, one retry shown why, then stop. */
  async work(id, name, { kind, schema, brief, check, cwd = null }) {
    const s = this.state
    let a = s.agents.find((x) => x.id === id)
    if (!a) s.agents.push(a = { id, name, status: 'hired', tries: 0, cost: 0 })
    let problems = []
    for (const attempt of [1, 2]) {
      const prompt = brief([this.told(kind), problems.length ? A.rejected(problems) : ''].filter(Boolean).join('\n\n'))
      this.desk.write(join(s.folder, 'crew'), `${id}-brief.md`, prompt)
      a.tries += 1
      a.status = 'working'
      this.note(`${name}: at work (try ${attempt})`)
      let got
      try {
        got = await this.hire({ kind, prompt, cwd: cwd ?? s.folder, schema })
        a.cost = Math.round((a.cost + (got.cost ?? 0)) * 10000) / 10000
        problems = await check(got.out)
      } catch (e) {
        // Signed out mid-run is nobody's failed try: a retry cannot succeed, and it is not the hire's fault.
        if (/not logged in|please run \/login/i.test(String(e.message ?? e))) { a.status = 'stopped'; throw new Stop('Claude Code was signed out on this Mac part-way through — run `claude auth login` in Terminal, then ask again') }
        problems = [`the session did not finish: ${String(e.message ?? e).slice(0, 200)}`]
      }
      if (!problems.length) { a.status = 'passed'; this.note(`${name}: passed its check`); return got.out }
      a.note = problems.join('; ')
      this.learn(kind, 'code', problems)
      // Kept so a refusal can be read afterwards: what it said, and why code said no.
      this.desk.write(join(s.folder, 'crew'), `${id}-rejected-${attempt}.json`, JSON.stringify({ problems, answer: got?.out ?? null }, null, 2))
      this.note(`${name}: REJECTED — ${a.note.slice(0, 200)}`)
    }
    a.status = 'failed'
    throw new Stop(`${name} failed its check twice: ${problems.join('; ').slice(0, 240)}`)
  }

  /** The calculator's check: only calc.mjs is left on the desk, the text is allowed, and it runs sealed to a usable result. */
  calcCheck(before, { folder = this.state.folder, keep = null } = {}) {
    const s = { folder }
    const st = this.state
    return async (out) => {
      if (!out?.done) return [`it stopped without finishing: ${String(out?.notes || out?.summary || 'no reason given').slice(0, 300)}`]
      // Scratch files it left behind are shelved, not held against it: it has no
      // way to delete them, and a calculation that still needs one fails below.
      const extra = this.desk.files(s.folder).filter((f) => !before.has(f) && f !== 'calc.mjs')
      for (const f of extra) this.desk.shelve(s.folder, f)
      if (extra.length) this.note(`Calculator left ${extra.join(', ')} behind — moved to crew/strays`)
      const bad = A.calcProblems(this.desk.read(s.folder, 'calc.mjs'))
      if (bad.length) return bad
      let printed
      try { printed = await this.desk.run(s.folder) } catch (e) { return [`calc.mjs did not run: ${String(e.stderr || e.message || e).trim().split('\n').slice(-4).join(' ').slice(0, 300)}`] }
      let result
      try { result = JSON.parse(printed) } catch { return [`calc.mjs must print one JSON object and nothing else — it printed: ${String(printed).slice(0, 120)}`] }
      const wrong = A.resultProblems(result)
      if (wrong.length) return wrong
      if (keep) keep(result); else st.result = result
      this.desk.write(s.folder, 'result.json', JSON.stringify(result, null, 2))
      return []
    }
  }

  /**
   * A second calculator, alone, in a folder of its own with the same data.
   * It runs BEFORE the first is hired, so there is nothing of the first's
   * for it to find. If it cannot finish, the answer goes on with one.
   */
  async secondOpinion() {
    const s = this.state
    const folder = `${s.folder}-second`
    this.desk.reopen(s.folder, folder)
    const before = new Set([...this.desk.files(folder), 'result.json'])
    let result = null
    try {
      await this.work('second', 'Second calculator', {
        kind: 'calculator', schema: A.SCHEMAS.calc, cwd: folder,
        brief: (extra) => A.calculator({ question: s.question, plan: s.plan, snapshot: s.snapshot, note: [A.SECOND_NOTE, extra].filter(Boolean).join('\n\n') }),
        check: this.calcCheck(before, { folder, keep: (r) => { result = r } }),
      })
    } catch (e) {
      if (!(e instanceof Stop)) throw e
      s.second = { failed: true }
      this.note('The second calculator did not finish — going on with one calculation')
      return null
    }
    return { folder, result }
  }

  /** Put the second's work beside the first's and record where they part. */
  compareSecond(sec) {
    const s = this.state
    this.desk.write(s.folder, 'second-calc.mjs', this.desk.read(sec.folder, 'calc.mjs'))
    this.desk.write(s.folder, 'second-result.json', JSON.stringify(sec.result, null, 2))
    const missing = A.missingNumbers(s.result, sec.result), extra = A.missingNumbers(sec.result, s.result)
    s.second = { missing, extra, agreed: (s.result.facts ?? []).filter((f) => typeof f.value === 'number').length - missing.length }
    return s.second
  }

  async calculate(note = '') {
    const s = this.state
    const before = new Set([...this.desk.files(s.folder), 'result.json'])
    const out = await this.work('calculator', 'Calculator', {
      kind: 'calculator', schema: A.SCHEMAS.calc,
      brief: (extra) => A.calculator({ question: s.question, plan: s.plan, snapshot: s.snapshot, after: s.after ?? null, note: [note, extra].filter(Boolean).join('\n\n') }),
      check: this.calcCheck(before),
    })
    s.calcSummary = out.summary ?? ''
  }

  /** A finished answer's saved state, by id or `last`. Throws Stop with a plain reason. */
  load(id) {
    const all = this.desk.list(this.dir)
    const read = (x) => { try { return JSON.parse(this.desk.read(join(this.dir, x), 'state.json')) } catch { return null } }
    const pick = id === 'last' ? [...all].reverse().find((x) => read(x)?.status === 'done') : id
    if (!pick) throw new Stop('there is no finished answer yet')
    const st = read(pick)
    if (!st) throw new Stop(`there is no answer called ${pick}`)
    if (st.status !== 'done') throw new Stop(`the answer ${pick} never finished (${st.status})`)
    return st
  }

  /**
   * @param after   the id of a finished answer this question follows up on, or `last`
   * @param frozen  an approved answer's saved state: answer on ITS data, not today's (the exam)
   * @param twice   hire a second calculator whatever the analyst chose
   */
  async ask(question, { after = null, frozen = null, twice = false } = {}) {
    if (!question) { this.say('[contractor] ask what? — ask "your question"'); return 2 }
    let parent = null
    if (after) {
      try { parent = this.load(after) } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
    }
    const at = this.now().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-')
    const id = `${slug(question)}-${at}`
    const s = this.state = { id, question, status: 'asking', folder: join(this.dir, id), agents: [], log: [], snapshot: null, plan: null, result: null, words: null, openProblems: null, ...(parent ? { after: { id: parent.id, question: parent.question, title: parent.plan?.title ?? '', method: parent.plan?.method ?? '' } } : {}) }
    const report = join(s.folder, 'report.html')
    try {
      await this.desk.preflight()
      let snap
      if (frozen) {
        this.desk.reopen(join(this.dir, frozen.id), s.folder)
        snap = frozen.snapshot ?? { missing: 'the approved answer was made without the live database' }
      } else snap = await this.desk.open(s.folder)
      s.snapshot = snap.missing ? null : snap
      this.note(`Contractor started. You asked: ${question}`)
      if (frozen) this.note(`Exam: answering on the data kept with ${frozen.id}, not today's`)
      if (parent) {
        // The earlier, checked calculation goes on the desk: a follow-up changes it rather than starting over.
        this.desk.write(s.folder, 'calc.mjs', this.desk.read(join(this.dir, parent.id), 'calc.mjs'))
        this.note(`A follow-up to: ${parent.question}`)
      }
      this.note(snap.missing ? `The live database could NOT be read (${snap.missing}) — answering from the league files alone` : `Read the live database: ${snap.count} players${snap.files ? `, ${snap.files['trades.json']} finished trades, ${snap.files['picks.json']} picks, ${snap.files['weekly-scores.json']} seasons of scores` : ''}`)

      s.plan = await this.work('analyst', 'Analyst', {
        kind: 'analyst', schema: A.SCHEMAS.method,
        brief: (extra) => A.analyst({ question, snapshot: s.snapshot, after: s.after ?? null, note: [frozen ? '' : L.examplesNote(this.examples()), extra].filter(Boolean).join('\n\n') }),
        check: (out) => A.methodProblems(out),
      })
      if (!s.plan.answerable) {
        s.status = 'needs-you'
        this.note(`The analyst cannot answer this yet: ${s.plan.reason || s.plan.ask.join(' / ')}`)
        this.desk.show(report)
        return 1
      }
      this.note(`Method: ${s.plan.title}`)
      s.crew = A.crewFor(s.plan, { twice })
      this.note(`Crew for this question: calculator${s.crew.second ? ', a second calculator working alone' : ''}, checker${s.crew.writer ? ', writer' : ' — no write-up'}${s.crew.why ? ` (${s.crew.why.slice(0, 160)})` : ''}`)

      const sec = s.crew.second ? await this.secondOpinion() : null
      await this.calculate()
      const parted = () => {
        if (!sec) return ''
        const c = this.compareSecond(sec)
        this.note(c.missing.length || c.extra.length ? `${c.missing.length + c.extra.length} headline number(s) appear in only one of the two calculations (${c.agreed} agree) — the checker is shown both` : `The two calculations agree on all ${c.agreed} headline number(s)`)
        return c.missing.length || c.extra.length ? A.secondDisagrees(c) : ''
      }
      let split = parted()
      for (const round of [1, 2]) {
        const rep = await this.work('checker', 'Checker', {
          kind: 'checker', schema: A.SCHEMAS.check,
          brief: (extra) => A.checker({ question, plan: s.plan, note: [split, extra].filter(Boolean).join('\n\n') }),
          check: (out) => A.checkerProblems(out),
        })
        s.caveats = rep.caveats ?? []
        s.openProblems = rep.pass ? [] : rep.problems.slice(0, 4)
        if (!s.openProblems.length) { this.note('Checker: the calculation passes'); break }
        this.note(`Checker found ${s.openProblems.length} problem(s): ${s.openProblems.map((p) => p.slice(0, 90)).join('; ')}`)
        this.learn('calculator', 'checker', s.openProblems)
        if (round === 2) break
        await this.calculate(`## A second, stronger model read your calculation and found it WRONG\n${s.openProblems.map((p) => `- ${p}`).join('\n')}\n\ncalc.mjs is still in this folder. Fix exactly these and leave the rest.`)
        split = parted()
      }

      // Words are optional; numbers are not. A write-up that fails twice is dropped, not the answer.
      if (!s.crew.writer) this.note('No write-up for this one — the analyst chose numbers only')
      else try {
        s.words = await this.work('writer', 'Writer', {
          kind: 'writer', schema: A.SCHEMAS.words,
          brief: (extra) => A.writer({ question, plan: s.plan, result: s.result, note: extra }),
          check: (out) => A.wordProblems(out, s.result, [question, s.after?.question].filter(Boolean).join(' ')),
        })
      } catch (e) {
        if (!(e instanceof Stop)) throw e
        s.words = null
        this.note('The write-up was dropped — the report shows the numbers alone')
      }
      s.status = 'done'
      this.note(`Done${s.openProblems.length ? ' — but the checker still has doubts; they lead the report' : ''}. Report: ${report}`)
      this.desk.show(report)
      return 0
    } catch (e) {
      if (!(e instanceof Stop)) e.message = `something broke outside the crew — ${e.message}`
      s.status = 'stopped'
      try { this.note(`STOPPED: ${e.message}`) } catch { this.say(`[contractor] STOPPED: ${e.message}`) }
      return 1
    }
  }
  /**
   * Run a finished answer's calculation again on fresh data. No hire: the
   * calculation was checked once, and a new week of scores does not change
   * what it does — only what it prints. The earlier write-up is not reused
   * (its numbers are last week's), so a refresh is numbers, charts and what moved.
   */
  async refresh(from) {
    let parent
    try { parent = this.load(from) } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
    const at = this.now().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-')
    const id = `${slug(parent.question)}-${at}`
    const s = this.state = { id, question: parent.question, status: 'asking', folder: join(this.dir, id), agents: [], log: [], snapshot: null, plan: parent.plan, result: null, words: null, openProblems: parent.openProblems ?? [], caveats: parent.caveats ?? [], calcSummary: parent.calcSummary ?? '', refreshedFrom: parent.id, refreshedAt: this.now().toISOString(), checkedIn: parent.checkedIn ?? parent.id, changes: [] }
    try {
      const snap = await this.desk.open(s.folder)
      s.snapshot = snap.missing ? null : snap
      this.note(`Refreshing: ${parent.question}`)
      if (snap.missing) throw new Stop(`the live database could not be read (${snap.missing})`)
      const src = this.desk.read(join(this.dir, parent.id), 'calc.mjs')
      const bad = A.calcProblems(src)
      if (bad.length) throw new Stop(bad.join('; '))
      this.desk.write(s.folder, 'calc.mjs', src)
      let result
      try { result = JSON.parse(await this.desk.run(s.folder)) } catch (e) { throw new Stop(`the calculation no longer runs on today's data: ${String(e.stderr || e.message || e).trim().split('\n').slice(-3).join(' ').slice(0, 240)}`) }
      const wrong = A.resultProblems(result)
      if (wrong.length) throw new Stop(`the calculation's output is no longer usable: ${wrong.join('; ').slice(0, 240)}`)
      s.result = result
      s.changes = A.factChanges(parent.result, result)
      this.desk.write(s.folder, 'result.json', JSON.stringify(result, null, 2))
      s.status = 'done'
      this.note(`Done — ${s.changes.length} headline number(s) moved. Report: ${join(s.folder, 'report.html')}`)
      return 0
    } catch (e) {
      if (!(e instanceof Stop)) e.message = `something broke — ${e.message}`
      s.status = 'stopped'
      try { this.note(`STOPPED: ${e.message}`) } catch { this.say(`[contractor] STOPPED: ${e.message}`) }
      return 1
    }
  }

  // ── the answer key ───────────────────────────────────────────
  // out/contractor/answers/key.json — [{ id, question, addedAt }]. An answer
  // the commissioner approved. Its folder already holds the calculation, the
  // data it ran on and what it printed, so the folder IS the exam question.
  keys() { try { const l = JSON.parse(this.desk.read(this.dir, 'key.json')); return Array.isArray(l) ? l : [] } catch { return [] } }

  key(verb, id) {
    const list = this.keys()
    if (verb === 'list' || !verb) {
      this.say(list.length ? list.map((k, i) => `${i + 1}. ${k.question}\n     ${k.id}`).join('\n') : '[contractor] the answer key is empty — key add <answer id>')
      return 0
    }
    if (verb === 'add') {
      let st
      try { st = this.load(id || 'last') } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
      if (st.openProblems?.length) { this.say('[contractor] not added — the checker still doubts that answer'); return 1 }
      if (list.some((k) => k.id === st.id)) { this.say('[contractor] that answer is already on the key'); return 0 }
      this.desk.write(this.dir, 'key.json', JSON.stringify([...list, { id: st.id, question: st.question, addedAt: this.now().toISOString() }], null, 2))
      this.say(`[contractor] on the answer key: ${st.question}`)
      return 0
    }
    if (verb === 'remove') {
      const n = Number(id)
      const keep = list.filter((k, i) => k.id !== id && i + 1 !== n)
      if (keep.length === list.length) { this.say('[contractor] nothing on the key matches that — key list'); return 1 }
      this.desk.write(this.dir, 'key.json', JSON.stringify(keep, null, 2))
      this.say('[contractor] removed from the key (the answer itself is untouched)')
      return 0
    }
    this.say('[contractor] key list | key add <answer id> | key remove <number or id>')
    return 2
  }

  /** What each role is told today, and how many questions each line came from. */
  lessonsList() {
    const log = this.lessons()
    const roles = [...new Set(log.map((l) => l.role))]
    const lines = roles.flatMap((r) => L.standing(log, r).map((l) => `  ${r}: ${l.text}  — caught by ${l.source === 'checker' ? 'the checker' : 'a code check'} on ${l.times} questions`))
    this.say(lines.length ? `[contractor] told to every new hire:\n${lines.join('\n')}` : `[contractor] nothing is standing yet — ${log.length} rejection(s) logged; a mistake is told to new hires once it shows up on ${L.LESSON_MIN} different questions`)
    const ex = this.examples()
    if (ex.length) this.say(`[contractor] the analyst is shown ${ex.length} approved method(s) from the answer key:\n${ex.map((e) => `  ${e.question}`).join('\n')}`)
    return 0
  }

  /** Every question still stopped on the commissioner, newest first, with the ruling the analyst drafted. */
  rulings() {
    const read = (x) => { try { return JSON.parse(this.desk.read(join(this.dir, x), 'state.json')) } catch { return null } }
    const open = this.desk.list(this.dir).map(read).filter((st) => st?.status === 'needs-you' && st.plan?.ask?.length).reverse().slice(0, 10)
    if (!open.length) { this.say('[contractor] no question is waiting on a ruling'); return 0 }
    for (const st of open) {
      this.say(`\nYou asked: ${st.question}`)
      st.plan.ask.forEach((q, i) => this.say(`  ${i + 1}. ${q}${st.plan.drafts?.[i] ? `\n     Draft ruling: ${st.plan.drafts[i]}` : ''}`))
    }
    this.say('\nA draft is a suggestion. Say yes, or what to change, and it is added to ops/contractor/definitions.md by pull request.')
    return 0
  }

  /**
   * Re-run every approved calculation on the data it was approved on, sealed,
   * and compare with what it printed then. No hire, no network, nothing
   * written. It proves the contractor still RUNS a checked calculation the
   * same way; it does not prove a new crew would write the same one — that
   * is `examFull`.
   */
  async exam() {
    const passed = [], failed = []
    for (const k of this.keys()) {
      const folder = join(this.dir, k.id)
      let why = []
      try {
        const was = JSON.parse(this.desk.read(folder, 'result.json'))
        const now = JSON.parse(await this.desk.run(folder))
        why = A.resultDiff(was, now)
      } catch (e) { why = [`it no longer runs: ${String(e.stderr || e.message || e).trim().split('\n').slice(-3).join(' ').slice(0, 200)}`] }
      if (why.length) failed.push({ ...k, why }); else passed.push(k)
      this.say(`[contractor] ${why.length ? 'FAILED' : 'passed'}  ${k.question}${why.length ? `\n     ${why.slice(0, 4).join('\n     ')}${why.length > 4 ? `\n     … and ${why.length - 4} more` : ''}` : ''}`)
    }
    this.say(passed.length + failed.length ? `[contractor] exam: ${passed.length} passed, ${failed.length} failed` : '[contractor] the answer key is empty — key add <answer id>')
    return { passed, failed }
  }

  /**
   * Ask ONE approved question again — a real crew, today's definitions and
   * briefs, the approved answer's data. Passes when every headline number of
   * the approved answer comes back. This is what catches a ruling or a brief
   * that quietly changed an answer.
   */
  async examFull(which) {
    const list = this.keys()
    const k = list.find((x, i) => x.id === which || i + 1 === Number(which))
    if (!k) { this.say('[contractor] which one? — exam --full <number or id> (see: key list)'); return 2 }
    let key
    try { key = this.load(k.id) } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
    const code = await this.ask(k.question, { frozen: key })
    const s = this.state
    if (code !== 0 || !s?.result) { this.say(`[contractor] exam FAILED — the crew did not finish: ${s?.log.at(-1)?.slice(10) ?? 'unknown'}`); return 1 }
    s.exam = { of: k.id, missing: A.missingNumbers(key.result, s.result) }
    this.note(s.exam.missing.length ? `Exam FAILED — ${s.exam.missing.length} approved number(s) did not come back: ${s.exam.missing.slice(0, 4).map((m) => `${m.label} (${m.value})`).join('; ')}` : 'Exam passed — every approved number came back')
    return s.exam.missing.length ? 1 : 0
  }

  // ── the weekly list ──────────────────────────────────────────
  // out/contractor/answers/repeat.json — [{ id, question }]. `id` is always
  // the NEWEST run, so next week's "since last time" compares with this week's.
  repeats() { try { const l = JSON.parse(this.desk.read(this.dir, 'repeat.json')); return Array.isArray(l) ? l : [] } catch { return [] } }

  repeat(verb, id) {
    const list = this.repeats()
    if (verb === 'list' || !verb) {
      this.say(list.length ? list.map((r, i) => `${i + 1}. ${r.question}\n     ${r.id}`).join('\n') : '[contractor] nothing repeats yet — repeat add <answer id>')
      return 0
    }
    if (verb === 'add') {
      let st
      try { st = this.load(id || 'last') } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
      if (list.some((r) => r.question === st.question)) { this.say('[contractor] that question already repeats'); return 0 }
      this.desk.write(this.dir, 'repeat.json', JSON.stringify([...list, { id: st.id, question: st.question }], null, 2))
      this.say(`[contractor] will re-run after every week's scores: ${st.question}`)
      return 0
    }
    if (verb === 'remove') {
      const n = Number(id)
      const keep = list.filter((r, i) => r.id !== id && i + 1 !== n)
      if (keep.length === list.length) { this.say('[contractor] nothing on the list matches that — repeat list'); return 1 }
      this.desk.write(this.dir, 'repeat.json', JSON.stringify(keep, null, 2))
      this.say('[contractor] removed')
      return 0
    }
    this.say('[contractor] repeat list | repeat add <answer id> | repeat remove <number or id> | repeat run')
    return 2
  }

  /** Refresh everything on the list. One that stops does not stop the rest; it keeps last week's id and is tried again next time. */
  async repeatRun() {
    const list = this.repeats()
    const done = [], stopped = []
    for (const r of list) {
      const code = await this.refresh(r.id)
      if (code === 0) { r.id = this.state.id; done.push({ question: r.question, id: r.id, moved: this.state.changes.length }) } else stopped.push({ question: r.question, why: this.state?.log.at(-1)?.slice(10) ?? 'unknown' })
    }
    if (list.length) this.desk.write(this.dir, 'repeat.json', JSON.stringify(list, null, 2))
    return { done, stopped }
  }

  /**
   * The phone's inbox (Admin → Ask). Answers what is waiting, a few per knock,
   * and writes each report back to the request it came from. A run the Mac
   * died in the middle of is closed out, never left spinning on the phone.
   */
  async inbox({ max = 3 } = {}) {
    const all = await this.desk.asks()
    const nowMs = +this.now()
    for (const d of all.filter((x) => x.status === 'working' && nowMs - +new Date(x.startedAt ?? 0) > A.ASK_STALE_MIN * 60 * 1000)) {
      await this.desk.patch(d.id, { status: 'stopped', finishedAt: this.now().toISOString(), note: 'The Mac stopped in the middle of this one. Ask it again.' })
    }
    const waiting = all.filter((x) => x.status === 'asked').slice(0, max)
    let answered = 0
    for (const d of waiting) {
      const bad = A.askProblems(d)
      if (bad.length) { await this.desk.patch(d.id, { status: 'stopped', finishedAt: this.now().toISOString(), note: bad.join('; ') }); continue }
      await this.desk.patch(d.id, { status: 'working', startedAt: this.now().toISOString() })
      this.state = null
      try {
        await this.ask(d.question.trim(), { after: d.after || null })
      } catch (e) {
        this.say(`[contractor] inbox: ${e.message}`)
      }
      const s = this.state
      const html = s ? this.desk.read(s.folder, 'report.html') : ''
      await this.desk.patch(d.id, s ? A.inboxResult(s, html, this.now().toISOString()) : { status: 'stopped', finishedAt: this.now().toISOString(), note: 'That follow-up names an answer this Mac does not have.' })
      answered += 1
    }
    return { waiting: waiting.length, answered }
  }

  /** Show an answer as the League Feed post it would become; with `yes`, publish it. The only write to the live database. */
  async share(id, { yes = false } = {}) {
    let st
    try { st = this.load(id || 'last') } catch (e) { this.say(`[contractor] ${e.message}`); return 1 }
    const problems = A.shareProblems(st)
    if (problems.length) { this.say(`[contractor] not shared: ${problems.join('; ')}`); return 1 }
    const post = A.sharePost(st, this.now().toISOString())
    const path = `leagueFeed/answer-${st.id}`
    this.say(`\n  ${post.title}\n\n${post.body.split('\n').map((l) => `  ${l}`).join('\n')}\n`)
    if (!yes) { this.say(`[contractor] that is what the WHOLE LEAGUE would see on the Dashboard. Nothing was posted. To post it:\n  node ops/graph/contractor.mjs share ${st.id} --yes`); return 0 }
    try {
      if (await this.desk.exists(path)) { this.say('[contractor] that answer is already on the League Feed — edit or pull it in Admin → Notes → League Feed'); return 1 }
      await this.desk.post(path, post)
    } catch (e) { this.say(`[contractor] NOT posted — ${e.message}`); return 1 }
    this.say(`[contractor] posted to the League Feed as ${path}. Edit or pull it in Admin → Notes → League Feed.`)
    return 0
  }
}

/** What `build --answer <id>` hands the build crew: the request, and the files to lay on its desk. */
export function answerForBuild(dir, id) {
  const folder = join(dir, id)
  if (!existsSync(join(folder, 'state.json'))) throw new Stop(`there is no answer called ${id} in ${dir}`)
  const s = JSON.parse(readFileSync(join(folder, 'state.json'), 'utf8'))
  if (s.status !== 'done') throw new Stop(`the answer ${id} never finished (${s.status}) — ask again first`)
  return {
    request: `Put this on the site for the whole league: "${s.question}" (${s.plan.title}). A checked calculation that answers it is in .contractor/calc.mjs and its plain-English method in .contractor/method.md. Rebuild it as a tested service and a page or section, reading the app's own data sources rather than the files calc.mjs read.`,
    attach: { 'calc.mjs': readFileSync(join(folder, 'calc.mjs'), 'utf8'), 'method.md': `# ${s.plan.title}\n\n${s.plan.method}\n\n${(s.plan.steps ?? []).map((x, i) => `${i + 1}. ${x}`).join('\n')}\n` },
  }
}
