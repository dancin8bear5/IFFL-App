# 9 — The contractor

You say what you want changed on the site. A contractor hires a crew of Claude
agents to build it and hands you a pull request. It is the builder lab's
contractor (`~/claude-agents/agent-builder-lab`) pointed at the real app.

## Run it

```bash
cd ~/claude-agents/iffl-web-app && node ops/graph/contractor.mjs build "what you want changed"
```

| command | what it does |
|---|---|
| `build "…"` | the whole job, ending in a pull request |
| `plan "…"` | hires only the architect — shows who *would* be hired; changes nothing |
| `build` | picks up a planned or stopped build where it left off |
| `build --no-pr "…"` | builds and inspects, opens nothing; `build` afterwards opens its pull request |
| `status` | who was hired and how each did |
| `reset` | shelves the current build in `out/contractor/archive/` (nothing is deleted) |

Watch it work: open `out/contractor/build/tree.html` — who made whom, refreshing
itself. Each hire's exact brief is in `out/contractor/build/crew/<id>/brief.md`.

A build uses a few dollars' worth of the Claude plan allowance (a list-price
estimate, not a charge) and takes 15–40 minutes.

## Who does what

| who | what it is | what it does |
|---|---|---|
| contractor | `ops/graph/contractor.mjs`, the only hand-written part | hire · check · commit · record · stop |
| architect | Claude, read-only | reads the app and your request; writes the blueprint: the trades and each one's brief. May answer "this cannot be built" |
| trades | Claude, one at a time | each works in ONE area and sees the work before it |
| helpers | Claude | the architect may mark one big trade a **lead**; the lead writes briefs for 1–2 helpers of its own, then joins their work. A helper hires no one |
| inspector | Claude, a different and stronger model | reads the finished change, names what is wrong; those trades get one fix |

## Answer mode — ask a question, get a private report (Nov 27, 2026)

```bash
node ops/graph/contractor.mjs ask "who is the best keeper value from 2026"
```

No site change, no pull request. A second crew works the question out and
opens `out/contractor/answers/<id>/report.html` on this Mac (git ignores
`out/`).

| Hire | Does | Checked by code |
|---|---|---|
| Analyst | Decides HOW to answer, from `ops/contractor/definitions.md` and the real data. An undefined term stops the run and puts the question to the commissioner in the report. | Has a title, a method and steps — or a reason. |
| Calculator | Writes `calc.mjs`, one file. | Only that file; reads files and nothing else; the CONTRACTOR runs it sealed and the output has no holes. |
| Checker | A different, stronger model reads the calculation and its output. One fix round. | Names a problem if it fails. Doubts that survive lead the report. |
| Writer | A headline and a few paragraphs. | Every digit must be in the calculation's output (rounding allowed). Two misses and the report ships with numbers only. |

**The crew is chosen for the question** (Nov 28, 2026). A calculator and a
checker are always hired. The analyst decides two things and must say why:

- **A second calculator** (`crew.second`) for a question where a wrong
  number would be hard to spot — a ranking, several joins, money and points
  mixed. It works alone, in a folder of its own with the same data, and it
  is hired BEFORE the first, so there is nothing of the first's for it to
  find. Code compares the two outputs. Where they part, the checker is shown
  both and decides from the data, not by majority; the report says whether
  they agreed. A second that cannot finish does not stop the answer.
- **No writer** (`crew.writer: false`) for a plain lookup.

`ask --twice "…"` hires the second calculator whatever the analyst chose.
It costs about as much again as the calculation.

**Code computes every number.** The calculator's own claims are ignored; the
numbers are what `calc.mjs` printed when run under `sandbox-exec` with no
network, no writes and no reads outside its folder.

**What it reads from the live database** (the commissioner's list, Nov 27,
2026). Four collections, fetched by the contractor's own code with the Mac's
gcloud login, each trimmed to an allowlist of fields and handed to the crew
as a file:

| Collection | File | What leaves |
|---|---|---|
| `players` | `players.json` | today's rosters and prices |
| `trades` | `trades.json` | FINISHED trades only (`completed`, `historical`) — never an offer, a decline, or the notes members typed |
| `draftPicks` | `picks.json` | each pick, who holds it, who it came from |
| `weeklyScores` | `weekly-scores.json` | team scores by week and records |

The list is `LIVE` in `ops/contractor/answer.mjs`; a fifth is one entry and
a line in `definitions.md`. **Never on it:** `config/league` (member emails
and UIDs), `bigBoard`, `powerRankings`, `users`. A test fails if the list
changes. The crew holds no login. Nothing is ever written. If the gcloud
login is gone the run continues from the league files and says so.
`data/big-board-*` is never copied to a crew.

**Definitions are the commissioner's.** `ops/contractor/definitions.md`
holds his rulings (keeper price, keeper value, trade analysis, scores
against a team). Add a ruling there; do not let a crew guess.

**Put an answer on the site:** `node ops/graph/contractor.mjs build --answer <id>`
starts an ordinary build whose crew finds the checked calculation and its
method on the desk (`.contractor/calc.mjs`, `.contractor/method.md`). It
ends in a pull request like any other build.

### The answer key — did a change break an answer? (Nov 28, 2026)

An answer you approve goes on the key. Its folder already holds the
calculation, the data it ran on and the numbers it printed, so the folder is
the exam question. The key is `out/contractor/answers/key.json` — on this
Mac, never in git.

| command | what it does | cost |
|---|---|---|
| `key add <id\|last>` | approve an answer (refused while the checker doubts it) | none |
| `key list` · `key remove <n>` | see or shorten the key; the answer is untouched | none |
| `exam` | re-runs every approved calculation, sealed, on the data it was approved on; any number that differs is named | none — no hires |
| `exam --full <n>` | asks ONE approved question again: a real crew, today's definitions and briefs, the approved answer's data. Fails when a headline number does not come back | a full answer |

`exam` proves the contractor still RUNS a checked calculation the same way —
run it after any change to `ops/`. `exam --full` proves a new crew still
REACHES the same numbers — run it after a ruling or a brief changes. A
number that moved because you ruled it should is not a bug: approve the new
answer and remove the old one.

An answer does not resume: four hires, so a stopped one is asked again.

## After an answer (Nov 28, 2026)

| Command | What it does | Hires |
|---|---|---|
| `ask --after <id\|last> "…"` | A follow-up. Starts from the earlier checked `calc.mjs`. | the full crew |
| `refresh <id\|last>` | The same calculation on fresh data, with what moved since. No write-up. | none |
| `repeat add\|list\|remove\|run` | The weekly list. The Monday-night job runs it after the scrape. | none |
| `share <id\|last>` | Prints the League Feed post. `--yes` publishes it. | none |
| `inbox` | Answers what was asked from the phone (Admin → Ask). | the full crew |

- **Charts.** `calc.mjs` may print `charts: [{ title, type: bar|line, table,
  label, value }]`. A chart is the name of a table and two of its columns —
  code draws it, so it cannot disagree with the table under it.
- **Sharing.** Refused if the checker still has doubts or the answer has no
  write-up. The post is `leagueFeed/answer-<id>`, `type: answer`; it is
  never overwritten, and it is edited or pulled in Admin → Notes like any
  other post.
- **The phone.** Admin → Ask writes `contractorAsks/{id}`
  (`question`, `after`, `status: asked`, `askedAt`). Rules: commissioner-only
  create and read, no browser update. The Mac writes back `status`
  (`working` → `done` | `needs-you` | `stopped`), `title`, `headline`,
  `note`, `answerId` and `reportHtml`. Install:

      cp ops/com.iffl.contractor-inbox.plist ~/Library/LaunchAgents/
      launchctl load ~/Library/LaunchAgents/com.iffl.contractor-inbox.plist
      python3 ~/claude-agents/agent-control-center/scripts/register_launchd_units.py --auto

- **What the contractor writes to Firestore:** its own inbox documents, and
  one feed post per `share --yes`. Nothing else, and never from a hire.

## The rules it cannot break

Enforced by `ops/contractor/checks.mjs`, not by the briefs.

- **Areas.** A trade may change files only in its area: `web` (`web/src`,
  `web/e2e`, `web/public`), `functions`, `scripts` (`web/scripts`), `rules`
  (`firestore.rules`, indexes, `tests/rules`), `docs`.
- **Off limits to everyone:** `.github/`, `ops/`, `data/`, `.env`,
  `package.json`, `firebase.json`, keys, plists, unreleased rankings text.
  No deleted files. No test may lose more lines than it gains.
- **Checked.** After each trade: its files against its area, then that area's
  tests. At the end: the whole change, `npm test`, `npm run build`, and the
  functions tests if functions changed.
- **One retry.** A rejected hire gets one more try with the reason. A second
  failure stops the build; `build` again resumes there.
- **Capped.** 6 trades and helpers, 8 hires in all, 30 files, 2,000 lines.
- **Private checkout.** The crew works in `out/contractor-work/`, cut from
  `origin/main` — never the checkout the Mac's scheduled jobs run from.
- **It ends at a pull request.** Never merges, never deploys, never runs a
  script against live data. If the inspector still lists problems after the
  fix round, the pull request opens as a **draft** with them at the top.
- **Warned.** A change to security rules, server functions, sign-in, Admin or
  the database layer is allowed — and named under "Look at this before
  merging".
- **Hand-run.** No schedule, no secrets, nothing registered.

## How it differs from the lab and from the scouts

- **The lab** seals each hire in its own folder (`sandbox-exec`) and glues
  one-file parts into a page. A real app can't be built from one-file parts,
  so here the seal is the private checkout plus the code checks, and the glue
  is git: one commit per trade.
- **The scouts** decide for themselves what to build, once a week, in the
  browser app only. The contractor builds what you ask, when you ask, and
  may reach rules and functions. Both end in a pull request you merge.

## What it cannot do

- "Update data" means code and bundled data in the repo. It cannot read or
  write live Firestore, ESPN or GroupMe — it has no secrets. A change that
  needs live data arrives as a script plus a line under "Only you can do".
- It cannot see the signed-in app. The inspector reads code; it does not
  click through screens.
- It cannot add a dependency.

## Tests

`ops/graph/contractor.test.mjs` — a fake crew and a fake checkout, no Claude,
no git. Runs in CI with the other `ops/graph` tests.

## What the crew learns, and from whom (Nov 28, 2026)

No model is retrained. Learning is text put into the next hire's brief by
`ops/contractor/learn.mjs`, and each line comes from one of two places.

| What is learned | Where it comes from | Who is told | Kept in |
|---|---|---|---|
| A league term's meaning | The commissioner's ruling | Everyone | `ops/contractor/definitions.md` (git) |
| How a kind of question is answered | Answers he put on the key | The analyst | `out/contractor/answers/key.json` |
| A mistake not to repeat | A code check, or the checker, on two different questions | New hires in that job | `out/contractor/answers/lessons.json` |
| What kind of build is wanted | Pull requests he merged or closed | The architect | GitHub |

- `lessons` prints what each job is told today and how many questions each line came from.
- `rulings` lists questions stopped on him, each with the ruling the analyst drafted. A draft is a suggestion; nothing is computed from it.
- A hire's opinion of its own work is never a source. Approved methods are withheld during `exam --full`.

## The review queue (Nov 28, 2026)

`node ops/graph/contractor.mjs review` lists every open pull request, oldest
first, and says what each waits on. It writes `out/contractor/review.html`.

`review --merge` lets a pull request merge itself when ALL of this holds:

| | |
|---|---|
| Low-risk | Only docs, or a small change under `web/src` (5 files, 150 lines). Judged from the files. |
| Test 1 | GitHub's tests and build passed. |
| Test 2 | The inspector approved exactly this version. |
| Test 3 | The answer-key exam passes. |
| Also | Built by the contractor on this Mac, not a draft, targets `main`, merges cleanly. |

Merging never deploys. At most three merge per run. Everything else waits.
The weekly schedule (`ops/com.iffl.contractor-review.plist`, Sundays 6pm) is
not installed by default.

## Lasting agents (Nov 28, 2026)

A build ends in a pull request and is over. A lasting agent is the one thing
the crew can make that keeps running: it watches something and tells the
commissioner when it changes.

```bash
node ops/graph/contractor.mjs build "every Tuesday at 7am tell me when …"
node ops/graph/contractor.mjs agent list
node ops/graph/contractor.mjs agent run <id>            # one run now
node ops/graph/contractor.mjs agent install <id>        # says what it would do
node ops/graph/contractor.mjs agent install <id> --yes  # schedules + registers it
node ops/graph/contractor.mjs agent remove <id> --yes   # stops it
```

**What the crew writes** — one new folder, four files, nothing else:

| File | What it is |
|---|---|
| `ops/agents/<id>/manifest.json` | name, what it watches, when it runs, which live files it needs |
| `ops/agents/<id>/agent.mjs` | one pure function, `run({files, last, now})`; imports nothing |
| `ops/agents/<id>/agent.test.mjs` | its tests: one where it alerts, one where it stays quiet |
| `ops/agents/<id>/README.md` | for the commissioner, in plain English |

**What keeps it narrow** (all code, `ops/contractor/agents.mjs` and `checks.mjs`):

- The crew may ADD an agent folder. It may not change an existing one, and
  may touch nothing else under `ops/`. One agent per build.
- `agent.mjs` is refused if it imports anything, reaches for the process,
  the network or the clock. The seal is the real lock: it runs under
  `sandbox-exec` with no network and no write access, started by the
  contractor's `agent-runner.mjs`, not by itself.
- It reads the committed league files, `definitions.md`, and only the live
  files its manifest lists — the same four collections an answer may read.
- Its only memory is `last`, what it returned the time before.
- Its only output is a private report (`out/agents/<id>/report.html`) and a
  Mac notification when it returns `alert: true` or fails.
- No hire writes a schedule file or a script. The contractor builds the
  launchd file from the manifest at install time: a time of day, once a day
  at most, and it can start only `ops/contractor-agent.sh <id>`.

**Installing is the commissioner's act.** `install --yes` refuses a folder
that differs from `main`, does one trial run, writes
`~/Library/LaunchAgents/com.iffl.agent-<id>.plist`, loads it, and runs the
estate's `register_launchd_units.py --auto` so the job is a registered unit.
Then commit and push `agent-control-center` and run its `scripts/rudy.command`.

A pull request that adds an agent touches `ops/`, so the review queue never
merges it by itself.

## Self-improvement — `improve` (Nov 28, 2026)

The crew may propose changes to the contractor itself. Three rules, the
commissioner's: **always a draft · never its own checks or tests · the answer
key must pass.**

```bash
node ops/graph/contractor.mjs improve "what should be better"
node ops/graph/contractor.mjs improve --lessons     # the request is built from logged, repeated mistakes
node ops/graph/contractor.mjs improve --exam 2 "…"  # which approved answer is asked again (default 1)
node ops/graph/contractor.mjs improve               # pick up a stopped one (re-sits the exam)
```

| It may change (words only) | It may never change |
|---|---|
| `ops/contractor/briefs.mjs` — what a build crew is told | `checks.mjs`, `answer.mjs`, `agents.mjs`, `review.mjs`, `learn.mjs` |
| `ops/contractor/answer-briefs.mjs` — what an answer crew is told | every `*.test.mjs`, `definitions.md`, anything else in `ops/` |

How each rule is held, in code:

- **Only `improve` opens those two files.** `blueprintProblems` refuses a
  `self` trade in an ordinary build, and anything but `self`/`docs` in an
  `improve` one. `diffProblems` treats them as off limits otherwise.
- **Words only.** `selfProblems` reads the lines the crew added: an import, a
  started process, an eval or a file write is refused.
- **The tests still judge it.** `ops-test` (the whole `ops/` suite) runs on
  the change; the crew cannot edit a test to make it pass.
- **The exam.** `repo.exam` runs the checkout's `exam` against the key on this
  Mac. When `answer-briefs.mjs` changed it also runs `exam --full <n>`: a real
  crew, briefed with the changed words, must bring back every headline number
  of an answer the commissioner approved. No pass, no pull request.
- **Always a draft.** Marked at the top as the crew's work on itself. The
  review queue cannot merge it: it is a draft, it touches `ops/`, and its
  inspection is recorded as not passed.

What it cannot improve: a rule, a check, a ruling, a new command. The
architect is told to answer "not buildable" and name the file the
commissioner would change by hand.

