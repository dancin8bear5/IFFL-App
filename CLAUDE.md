# IFFL App — Working Notes

> **The app is called "IFFL" everywhere a member can see it** (commissioner's
> ruling, Nov 20, 2026). It used to carry three names at once — "Insanity
> League" in the browser tab, home-screen icon, login and Settings, "IFFL" in
> the sidebar, and "The Belt" in these notes. "The Belt" survives below only as
> the old project name, and "Insanity League" only where ESPN says it: its trade
> emails name the league that way, so the parser fixtures in `functions/` must
> keep it. The Firebase project id is still `iffl-auth` (ids can't be renamed).

> **WEB-ONLY since Sep 28, 2026.** Repeated App Store rejections (Aug 2026) led to a
> full web port in `web/` (Vite + React + Firebase JS SDK, same `iffl-auth` backend),
> served from Firebase Hosting — league members open one URL, Add to Home Screen.
> The native SwiftUI app (Xcode target `CodeRed`, bundle `com.thebelt.app`) was
> deleted from this repo; it lives on in git history before that date. Xcode Cloud's
> workflow for it must stay OFF in App Store Connect, or every push to `main` emails
> a failed "CodeRed" build. See `web/DEPLOY.md`.

## Pinned Commands

```bash
# Deploys are ON DEMAND (Oct 5, 2026): merging to main only runs tests. To ship, run
# .github/workflows/deploy.yml by hand: `gh workflow run deploy.yml --ref main` (or Actions → Deploy + verify
# → Run workflow). It tests, deploys, smokes the live site and auto-rolls hosting back on failure.
# No Claude fixer, no Telegram report — retired with the automation. The ONE auto-merge is the
# contractor's review queue (Nov 28, 2026): low-risk + three tests, and it never deploys.

# Deploy Cloud Functions
cd ~/claude-agents/iffl-web-app && firebase deploy --only functions

# Deploy WEB APP + security rules (hosting serves web/dist — see web/DEPLOY.md)
cd ~/claude-agents/iffl-web-app/web && npm run build && cd .. && firebase deploy --only hosting,firestore:rules

# Web app local dev (http://localhost:5173 — add ?preview=1 for sample data, no sign-in)
cd ~/claude-agents/iffl-web-app/web && npm run dev

# Pull from active branch
cd ~/claude-agents/iffl-web-app && git pull --no-rebase origin claude/insanity-league-ios-app-g73Jo
```

## Agents (Sep 25, 2026) — specs in `docs/agents/`
| # | Agent | Where | Key files |
|---|---|---|---|
| 1 | Deploy + verify | GitHub Actions on `main` | `.github/workflows/deploy.yml`, `web/e2e/`, `tests/rules/`, `functions/pollerHealth.js` |
| 2 | Weekly scores | **Mac launchd Mon 11:30pm** (Tue 08:00 until Nov 25, 2026) `ops/espn-weekly.sh` (the one ESPN job) + `onWeeklyScoresWritten` for the DM/recap | `web/scripts/scrape-espn-week.mjs`, `web/scripts/export-trades.mjs`, `functions/weeklyRecap.js` |
| 3 | League notes | `sendLeagueNotes` every 5 min + Admin → Notes | `functions/leagueNotes.js` |
| 4 | Waiver targets | Mac launchd, analytics repo | `iffl-analytics-agent/waiver_scout.py` |
| 5 | Start/sit | Mac launchd, analytics repo | `iffl-analytics-agent/start_sit.py` |

- **launchd does not decide when the score job runs — `ops/graph/due.mjs`
  does** (Nov 25, 2026). Week 11 was skipped for a reason that is launchd's
  nature: the Mac was shut down at 08:50, ten minutes before the slot, and
  launchd never makes up a run missed while POWERED OFF (only while asleep).
  It also keeps the time zone the Mac BOOTED in, so "08:00" had fired at
  06:00, 08:00 and 10:00 Central across three weeks of travel.
  - The plist now only knocks: every 5 minutes, at :59 of every hour, and at
    login, with `--scheduled`. `due.mjs` answers from the America/Chicago
    clock: a week is owed from **Monday 11:59pm Central** until it is done.
    On at 11:59pm → runs at 11:59pm. Off or asleep → runs at the first knock
    after it is back; two missed Mondays run as `--weeks 11-12`.
  - Memory is `out/espn-weekly-state.json` (`lastDoneWeek`), written by the
    wrapper after a good run. Missing or unreadable → it RUNS the due week;
    a re-scrape replaces rows, a skipped week is the failure.
  - A failed scheduled run waits an hour, six tries per week, then stops
    (each failure already notifies). `out/espn-weekly.lock` keeps a second
    knock from starting a second scrape during a 30-minute wait.
  - A knock with nothing owed writes NOTHING to the log — the fixer's
    watcher reads that log, and 288 lines a day would bury a failure.
  - It still cannot run on a Mac that is off. `pmset` wakes it at 5:55am
    daily, so the worst case for a Mac asleep on Monday night is Tuesday
    just after 5:55am. `IFFL_NOW=<iso> node ops/graph/due.mjs` asks what
    would be owed at another moment.
  - The "11:30pm" and "plist is `Weekday 1, 23:30`" in the next bullet are
    superseded by this one; the 6pm rollover and the 30-minute waits stand.
- **The score job runs MONDAY NIGHT at 11:30pm** (Nov 25, 2026), not Tuesday
  morning. Names did not move: the graph is still `tuesday.mjs`, and "the
  Tuesday job/scrape" below means this job. Three things moved with the
  clock: `lastFinishedWeek` rolls over at 6pm Central on Monday (it assumed
  a Tuesday run and would have pulled the week before); "not final" now
  waits 30 minutes up to six times instead of 3 hours three times; and the
  plist is `Weekday 1, 23:30` in the MAC'S local time, wherever it is.
  Recaps post minutes after the scrape, so they now land Monday night.
- **A Claude reply cut off at the token limit is rejected** (`claudeDraft`
  throws on `stop_reason: max_tokens`). Week 11's first run published a
  recap ending "a 50.7-"; it passed the number check because it had no
  wrong numbers.
- **Weekly scores have ONE writer: the Mac's Tuesday scrape** (Nov 2026). The
  `pollWeeklyScores`/`pollWeeklyForce` Cloud Functions are retired — they fetched
  the same team totals the scrape already validates against ESPN's scoreboard.
  `scrape-espn-week.mjs` now writes `weeklyScores/{season}` (merge by week, same
  shape) and `config/weeklyPoller` (health) after the history docs. A new week
  landing fires `onWeeklyScoresWritten`, which DMs the commissioner and drafts
  the recap from `historyMatchups` + `espnStandings` — no ESPN call. Admin →
  Areas → Agents `weeklyAgent` now gates only that DM + recap. **If the Mac is
  off on Tuesday the league's charts wait** until it wakes (launchd catches up).
  After the first deploy of this change, once:
  `firebase functions:delete pollWeeklyScores pollWeeklyForce --project iffl-auth --force`.
- **Finished trades are exported weekly** to `data/trades-2025-on.csv` by
  `web/scripts/export-trades.mjs` (same 11 columns as `trades-2022-2024.csv`),
  right after the scrape, and pushed with the history CSV. Only `completed` /
  `historical` trades — never proposals, declines or notes; this repo is public.
- **The League Feed DOES publish itself** (Nov 21, 2026) — the opposite of
  league notes, on purpose, and website-only. `functions/leagueFeed.js`
  writes `leagueFeed/{id}` the moment a week's scores land (one post per
  game + a week-in-review, from `onWeeklyScoresWritten`) or a trade
  completes (`onTradeWrite`). What replaces the approval is a loop:
  Claude writes → `factCheck` → on a flagged number it rewrites with the
  flags fed back (2 writes max) → still flagged, or Claude down, and the
  **template** publishes instead. The template is built only from the facts,
  so the worst case is a dull post, never an invented number.
  - Ids are fixed (`game-2026-w11-bill-v-jared`, `week-2026-w11`,
    `trade-<tradeId>`), so a re-run replaces. **A post the commissioner
    edited or pulled is never overwritten** (`isLocked`).
  - Only a trade completed in the last 7 days is news (`isFreshTrade`) —
    without that, a backfill recorded as `completed` floods the feed.
    Proposals and declines never post; this repo and its data are public-facing.
  - **A trade write-up covers the WHOLE trade, in 50 words** (Nov 25, 2026).
    The first two posts each left out a 2027 second-rounder: Jason's feed
    created the trade with the players and filled the pick in on its next
    poll, five minutes later, and `handleTradeWrite` ignored any write that
    didn't change `status`. Now a completed trade whose assets change is
    rewritten (`tradeChanged`; no second DM). `tradeFacts` lists players and
    picks separately per side, and `tradeCheck` rejects a draft over 50 words
    or one that leaves an asset out — rewrite, three tries, then the template.
    An ESPN-email trade the chat tied to a pick is created `picksPending` and
    posts NOTHING until a pick is on it or the commissioner dismisses the
    pick item (`tradeIsWhole`). Setting `feedRefresh` on a trade doc forces
    a rewrite by hand.
  - Two switches in Admin → Areas: `feed` hides the Dashboard section,
    `feedAgent` stops new posts being written. Edit / pull single posts in
    **Admin → Notes → League Feed**. (Admin → **Feed** is something else:
    Jason's roster export.)
  - Members' query MUST filter `hidden == false` or the rules refuse it
    (`fs.listenToLeagueFeed`). Two equality filters, sorted in the browser —
    no composite index needed.
  - **Record alerts.** `functions/recordWatch.js` is the ONE definition of
    the seven single-game record cards: `import-history.mjs` calls it for
    the Trophy Room, and `watchRecords` runs it when a week lands, comparing
    the book WITH and WITHOUT that week (never against the stored cards —
    those can be hand-edited). A fallen record rewrites its
    `leagueRecords/auto-*` card that Tuesday and posts. The card update is
    data and ignores `feedAgent`; the post obeys it. Player, streak and
    season cards still come only from a re-import.
  - **Calendar notices.** Day-of posts for every milestone, plus a heads-up
    2 days before any with a clock time (the deadlines). They ride the
    hourly `pollEspnStandings` job — no new Scheduler job — and each is
    written once (fixed id). **`functions/calendar.json` is GENERATED** from
    `milestones` by `web/scripts/generate-functions-calendar.mjs --write`;
    `calendarExport.test.js` fails `npm test` if you move a date and forget.
    Nothing posts before 7am Central, and only dates actually written in the
    calendar post — a stale calendar goes quiet rather than guessing.
  - Not built yet: cap figures in trade write-ups; "playoffs set" and
    "champion crowned" posts (they need bracket data, not the calendar).
- **The watchdog** (Nov 21, 2026) — `functions/watchdog.js`, run at the end
  of the hourly `pollEspnStandings` (no Scheduler job of its own). It
  evaluates `pollerHealth.watchdogChecks()` and DMs the commissioner only
  when a job BREAKS, RECOVERS, or has been down another 24h; state lives in
  `config/watchdog`. A watchdog that repeats hourly gets muted, which is the
  silent failure it replaced.
  - `watchdogChecks` = the deploy's `checks()` **plus** the league feed sync,
    failed league notes and the backup. Those extras are deliberately NOT in
    `checks()`: `check-health.js` fails a deploy on any red, and a stale
    backup must not block a hotfix.
  - The backup's heartbeat is `config/backupHealth`, stamped by
    `backup-firestore.mjs` only after a VERIFIED snapshot. Failures can't
    write it (an expired gcloud login is one of the two ways that job
    fails), so the watchdog reads staleness (8 days).
  - It cannot see `pollEspnStandings` itself dying — the deploy check and
    the fixer on the Mac cover that.
- **The Tuesday job is a graph** (Nov 21, 2026) — `ops/graph/tuesday.mjs`
  on the 150-line runner in `ops/graph/runner.mjs`; `ops/espn-weekly.sh` is
  only the launchd wrapper now.
  `preflight → scrape → (trades | scores-check | feed-check) → commit → digest`.
  - Nodes declare what they NEED, so independent steps run side by side and
    a failed branch blocks only what depends on it.
  - **Only `preflight` and `scrape` can fail the run.** Everything after is
    `optional`: once the scrape is in, the scores are safe.
  - The scrape's failures get different answers (`scrapeRetry`): a stall
    retries in 10 minutes, "not final" waits 3h up to three times, a
    logged-out ESPN session stops and names the `--login` command.
  - State is saved to `out/runs/tuesday-<key>.json` after every wave; a
    re-run after a failure RESUMES. `--fresh` ignores it. `preflight` and
    `digest` are `always`, so they re-run on resume.
  - `--plan` prints the steps and runs nothing. `--dry-run` is the
    scraper's own flag; the write-side nodes skip under it.
  - `feed-check` only LOOKS: the posts are written by Cloud Functions when
    `weeklyScores` lands. A node's return value is written to `out/runs/`,
    so `preflight` returns `'ok'`, never the token.
  - No LangGraph or SDK: the estate has no framework, and the app's style
    is one declared object per thing. A second graph is one more file.
  `ops/weekly-backup.sh` notifies on failure — it used to fail silently.
- **The scouts — agents that build** (Nov 21, 2026). `ops/graph/scouts.mjs`,
  on the same runner as the Tuesday job. Weekly, three scouts (visuals,
  usability, data) each look at the app and may propose ONE change; a
  builder writes it; a reviewer on a different model tier approves or
  rejects; what survives is a pull request labelled `scout` + `scout:<name>`.
  **Nothing merges or deploys from there.** Specs: `docs/agents/08-scouts.md`.
  - **Bounds are enforced by code, not by the prompt.** After the builder
    stops, the graph itself runs `ops/scouts/policy.mjs` on the diff and
    then `npm test` + `npm run build`. Scouts may change `web/src` and
    `web/e2e` only — never rules, functions, `ops/`, `.github/`,
    `firestoreService.js`, `context/`, Admin, Login, or dependencies; no
    deleted files; no gutted tests; 12 files / 700 lines. One repair round,
    then the change is dropped.
  - **Their memory is GitHub.** A scout is shown its past pull requests:
    merged = wanted, closed without merging = not wanted. Closing a scout
    PR is how you teach it. A scout with a PR still OPEN proposes nothing.
  - They work in a `git worktree` under `out/scout-work/`, cut from
    `origin/main` — never in the checkout the launchd jobs run from.
  - Claude runs headless exactly as the estate's fixer runs it
    (`--restricted`, no permission prompts, no MCP, API key stripped so it
    uses the subscription). Models come from the estate tier map
    (`_shared/estate/models.json`): author = `default`, reviewer = its
    `review_tier`.
  - The visuals and usability scouts see ONLY sample-data mode
    (`ops/scouts/capture.mjs` → `?preview=1`), so no member data reaches a
    screenshot. The data scout reads the committed CSVs.
  - **Not installed by default.** `ops/com.iffl.scouts.plist` (Wed 10:00)
    is in the repo but must be copied to `~/Library/LaunchAgents` and
    loaded by hand. `node ops/graph/scouts.mjs --plan` shows the steps;
    `--only data --no-pr` is a safe trial.
  - **Deliberately NOT built: data stories auto-posted to the League Feed.**
    The feed's safety is a fact check against numbers computed by CODE. A
    scout's "finding" has numbers computed by Claude, so checking Claude
    against Claude proves nothing. Findings become tested code in a PR.
- **The contractor — you ask, a crew builds** (Nov 26, 2026).
  `node ops/graph/contractor.mjs build "what you want"`. The builder lab's
  contractor (`~/claude-agents/agent-builder-lab`) pointed at this app; spec
  in `docs/agents/09-contractor.md`. It hires an architect (who defines the
  trades), the trades, a lead's own helpers, and an inspector on a different
  model tier — and ends in a pull request labelled `contractor`.
  **Nothing merges or deploys from there.**
  - **It trusts no hire.** `ops/contractor/checks.mjs` judges the blueprint,
    a lead's request for helpers, and every trade's diff against its ONE
    area (`web`, `functions`, `scripts`, `rules`, `docs`), then runs that
    area's tests. One retry, then the build stops; `build` again resumes.
  - Wider than a scout on purpose — it builds what was ASKED, so rules,
    functions, Admin and `firestoreService.js` are allowed and are named in
    the pull request under "Look at this before merging". Still off limits:
    `.github/`, `ops/` (but see lasting agents below), `data/`,
    dependencies, `.env`, plists.
  - Problems the inspector still lists after one fix round open the pull
    request as a DRAFT with them at the top, rather than dropping the work.
  - The record is `out/contractor/build/` (`tree.html` = who made whom, and
    each hire's exact brief). `reset` shelves it; nothing is deleted.
  - Hand-run: no schedule, so no unit in `agent.json`. It has no secrets and
    cannot touch live data — "update data" means files in the repo.
- **The contractor answers questions too** (Nov 27, 2026).
  `node ops/graph/contractor.mjs ask "…"` → a private report in
  `out/contractor/answers/<id>/report.html`, never the site. Analyst →
  calculator → checker (stronger model) → writer.
  - **Code computes every number.** The calculator writes `calc.mjs`; the
    contractor runs it under `sandbox-exec` (no network, no writes, no reads
    outside its folder) and takes the numbers from what it prints. A digit
    in the write-up that the calculation did not print drops the write-up,
    not the answer.
  - **The league's terms live in `ops/contractor/definitions.md`** — the
    commissioner's rulings (keeper price, keeper value, trade analysis,
    scores against a team). An undefined term stops the run and asks him.
  - **It reads four Firestore collections** (widened Nov 27, 2026, the
    commissioner's list): `players`, FINISHED `trades` (never offers,
    declines or notes), `draftPicks`, `weeklyScores`. The list is `LIVE` in
    `ops/contractor/answer.mjs`; each is fetched by the contractor's code
    with the gcloud login, field-allowlisted and handed over as a file.
    `config/league` is never on it. The crew holds no login and cannot write
    anywhere; the contractor's own two writes are listed below.
  - `build --answer <id>` turns an answer into an ordinary build (a pull
    request) with the checked calculation on the crew's desk.
  - **Five things an answer can do next** (Nov 28, 2026):
    - `ask --after <id|last> "…"` — a follow-up. The earlier, checked
      `calc.mjs` is put on the desk and the crew is told what was asked
      before, so "now only RBs" changes a calculation instead of starting one.
    - **Charts hold no numbers.** A calculation may add `charts`, each only
      the title of one of its tables and two of its columns; the contractor
      draws the bar or line chart. A chart cannot show what a table does not.
    - `refresh <id>` — the same calculation on fresh data, **no hires**, with
      a "since last time" table (facts matched by label, compared by code).
      There is no write-up: last week's words carry last week's numbers.
    - `repeat add|list|remove|run` — the weekly list, in
      `out/contractor/answers/repeat.json`. The Monday-night graph's optional
      `answers` node runs it after the scrape. Because a refresh hires no
      one, a signed-out Claude at midnight cannot break it.
    - `share <id>` prints the League Feed post; `share <id> --yes` writes
      `leagueFeed/answer-<id>`. **This and the phone inbox are the only
      writes the contractor makes to Firestore.** Refused when the checker
      has doubts or there is no write-up (so never a refresh), and it never
      overwrites a post. This is NOT the "data stories" the scouts were
      denied: these numbers were printed by sealed code, and he reads the
      post before it goes out.
  - **The crew is chosen per question** (Nov 28, 2026). The analyst may add
    a second calculator who works alone (hired first, own folder, same data)
    and may drop the writer; it must say why. Code compares the two
    outputs; where they part the checker sees both. `ask --twice` forces
    the second. Calculator and checker are never optional.
  - **What the crew learns, and from whom** (Nov 28, 2026). No model is
    retrained; learning is text added to the next hire's brief, built by
    `ops/contractor/learn.mjs`. Every line traces to the commissioner or to
    code, never to a hire's view of its own work:
    - **Mistakes.** A code check's rejection, or a checker finding that made
      the calculator fix its file, is logged in
      `out/contractor/answers/lessons.json` (the Mac only). Once the same
      mistake shows on TWO different questions, every new hire in that job
      is told it. `lessons` prints what is being told.
    - **Approved methods.** The analyst is shown the methods of the last four
      answers on the key. Never during `exam --full` — that would hand over
      the answer being examined.
    - **Draft rulings.** An analyst that stops on an undefined term also
      drafts the ruling it would suggest. `rulings` lists them. Nothing is
      computed from a draft; it becomes law only in `definitions.md`.
    - **Pull requests.** The architect is shown this crew's merged and closed
      pull requests (titles only). Closing one is how you say no.
  - **The review queue, and the one way a pull request merges itself**
    (Nov 28, 2026 — the commissioner's ruling). `contractor.mjs review` lists
    every open pull request and what it waits on (`out/contractor/review.html`).
    `review --merge` merges one ONLY when it is low-risk AND passes all three
    tests. **Merging never deploys.** Rules: `ops/contractor/review.mjs`.
    - **Low-risk is judged from the files**, never the title: docs (`*.md`),
      plus a SMALL change under `web/src` (5 files, 150 lines). Never rules,
      functions, `ops/` (so never `definitions.md` — a ruling is his), data,
      dependencies, e2e, Admin, Login, `context/` or `firestoreService.js`,
      and never a deleted or emptied file.
    - **Three tests:** GitHub's `test` check passed; the contractor's
      inspector approved EXACTLY this commit (`out/contractor/inspected.json`,
      written when the pull request opens — a later push voids it); the
      answer-key exam passes with at least one answer on the key.
    - Only pull requests the contractor built on this Mac can qualify. A
      scout's, a person's or a draft always waits. Three merges a run at most;
      GitHub refuses the merge if the branch moved after it was judged.
    - `ops/com.iffl.contractor-review.plist` (Sundays 6pm) is **NOT installed
      by default**; installing it means registering it as a unit.
  - **Lasting agents — the one thing a build leaves running** (Nov 28, 2026).
    Ask for something that keeps going ("every Tuesday tell me when…") and the
    crew writes ONE new folder, `ops/agents/<id>/`: `manifest.json`,
    `agent.mjs`, `agent.test.mjs`, `README.md`. Rules: `ops/contractor/agents.mjs`.
    - **It is one pure function**, `run({files, last, now})`, that imports
      nothing. The contractor's own runner hands it the league files (and the
      live files its manifest names, from the same four collections), runs it
      sealed like a calculation, and takes back a headline, a yes-or-no
      `alert`, facts and tables. `last` — its previous result — is its only
      memory. It cannot use the network, write, hire, post or change the site.
    - **The crew adds an agent; it never edits one**, and never anything else
      under `ops/`. An existing agent is changed by hand.
    - **No hire writes a schedule.** `agent install <id>` describes;
      `agent install <id> --yes` does one trial run, then writes the launchd
      file itself (`com.iffl.agent-<id>`, once a day at most, able to start
      only `ops/contractor-agent.sh <id>`) and runs the estate's
      `register_launchd_units.py --auto`. It refuses a folder that differs
      from `main`. **Merged but not installed = does nothing.**
    - `agent run <id>` runs one now; reports are `out/agents/<id>/report.html`,
      private to the Mac. A scheduled run notifies only on an alert or a
      failure. `agent remove <id> --yes` unloads it and moves its schedule
      file to `~/claude-agents/_to_delete`.
    - A pull request that adds one touches `ops/`, so it never merges itself.
      `ops/graph/agents.test.mjs` holds every agent folder to the rules and
      runs its tests in CI.
  - **Self-improvement — `improve`** (Nov 28, 2026). The crew may propose
    changes to the contractor itself, inside the commissioner's three rules:
    always a draft, never its own checks or tests, the answer key must pass.
    `contractor.mjs improve "what should be better"`, or `improve --lessons`
    (code writes the request from mistakes logged on two or more questions).
    - **It can change two files, and only words:** `ops/contractor/briefs.mjs`
      (what a build crew is told) and `ops/contractor/answer-briefs.mjs` (what
      an answer crew is told — split out of `answer.mjs` for exactly this, so
      the briefs sit apart from the checks, the data allowlist and the seal).
      Nothing else under `ops/`: not `checks.mjs`, `answer.mjs`, `agents.mjs`,
      `review.mjs`, `learn.mjs`, `definitions.md`, or any test.
    - **Only `improve` opens them.** An ordinary `build` whose architect plans
      a trade in the `self` area is refused, and an `improve` build may plan
      nothing but `self` and `docs`.
    - A brief is a template string, so a line the crew ADDS that imports,
      starts a process, evals or writes is refused (`selfProblems`). That is
      a first look; the lock is that he reads it.
    - **The exam, before any pull request.** Every approved calculation is
      re-run; and when the answer crew's briefs changed, approved answer 1
      (`--exam <n>` picks another) is asked again by a real crew briefed with
      the CHANGED words, and every headline number must come back. A failed
      exam stops the build; `improve` again re-sits the exam, not the crew.
    - **Always a DRAFT**, marked as the crew's work on itself. Its inspection
      is recorded as not passed and it touches `ops/`, so the review queue
      can never merge it. Existing tests pin some brief phrases; the crew
      cannot edit a test, so a change that breaks one fails.
  - **The answer key** (Nov 28, 2026). `key add <id>` approves an answer;
    `exam` re-runs every approved calculation on the data it was approved
    on and names any number that moved — no hires, run it after touching
    `ops/`. `exam --full <n>` asks one approved question again with a real
    crew on that same data and fails when a headline number does not come
    back — run it after a ruling or a brief changes. The key is
    `out/contractor/answers/key.json`, on the Mac only.
  - **Asking from the phone — Admin → Ask** (Nov 28, 2026). The page writes
    `contractorAsks/{id}`; the rules let only the commissioner create or read
    one and let NO browser update one. `contractor.mjs inbox` (the Mac, every
    5 minutes from `ops/com.iffl.contractor-inbox.plist`) answers up to three
    a knock and writes status, headline and the whole `report.html` back,
    shown in an `<iframe sandbox="">`. A run the Mac died in is closed out
    after 45 minutes instead of spinning forever.
    - **The plist is NOT installed by default**, and until the rules are
      deployed the page cannot write. Turning it on is: deploy, copy the
      plist to `~/Library/LaunchAgents`, `launchctl load` it, and register
      it (`register_launchd_units.py --auto`).
    - A knock with nothing waiting writes nothing to the log.
- **League notes never send themselves.** Drafts are commissioner-only; only
  `sendLeagueNotes` writes `sending`/`sent`, and the rules forbid clients both.
- **`web/src/services/rulesCoverage.test.js` fails `npm test` when a collection
  the client reads has no rule.** Add the rule, not an exception.
- **Cloud Functions run in UTC.** Anything reading day/hour must go through
  `centralDayHour()` in `espnScores.js`; `getDay()` shifted TNF out of the
  scoreboard window until Sep 25.

## Web app (`web/`) at a glance
- Vite + React 18 + Firebase JS SDK v10. Same Firebase project/collections as iOS — zero data migration.
- Structure mirrors iOS: `src/context/AppContext.jsx` = AppState; `src/services/firestoreService.js` = FirestoreDataService; `src/services/marketEngine.js` = MarketEngine (unit-tested, `npm test`).
- Auth: Google popup/redirect + email/password. Apple Sign-In intentionally omitted (was an App Store requirement only).
- `firestore.rules` (repo root): reads require league membership (uid in `config/league.userTeamMap` or `authorizedUIDs`); roster/config writes commissioner-only. Deployed with hosting.
- `web/.env` holds Firebase web config (from Console → Project settings → Your apps → Web). Never committed; template in `web/.env.example`.
- PWA: manifest + icons → Add to Home Screen gives near-native feel. `public/privacy.html` still served at `/privacy.html`.

## Backups (Aug 26, 2026)
Weekly Firestore snapshot → **the NAS** (`/Volumes/homes/jaredrogtaylor/Backups/IFFL`,
SMB on 192.168.1.124), Sundays 09:00 via `ops/com.iffl.weekly-backup.plist`.
Never to the Mac or iCloud, and **never to git — this repo is PUBLIC** and
`config/league` holds every member's email and Firebase UID. Details and the
restore procedure: `data/README.md`. Firestore delete protection is ON;
point-in-time recovery is OFF (paid, declined), so the weekly snapshot is the
only undo for a bad write.

## Historical data — full ESPN export imported (Aug 26, 2026)
The complete ESPN league history 2008–2025 (every team, player, week, and
draft) lives in Firestore, imported from `iffl_fantasy_history_2008-2025.csv`
by `web/scripts/import-history.mjs` (re-runnable; fixed doc ids, so re-import
replaces rather than duplicates). Auth: the script uses
`gcloud auth print-access-token` + Firestore REST — **there is no
serviceAccountKey.json on this Mac**; the gcloud CLI login (jaredrogtaylor@)
is the admin path.

Collections (doc id = season year unless noted; member-read/commissioner-write
rules deployed):
- `historyTeamSeasons/{year}` — per-team W-L-T, PF/PA, finalRank, playoffSeed,
  espnTeamId + espnName + master `team` name (the per-season identity map).
- `historyMatchups/{year}` — every game, one row per team per week (incl.
  playoffs), with margin, result, benchPoints.
- `historyPlayerSeasons/{year}` — every rostered player's season totals.
- `historyPlayerWeeks/{year}-{WW}` — weekly player lines (**2018+ only**;
  ESPN kept no weekly player data before 2018).
- `historyDrafts/{year}` — full draft results (auction prices, keeper flags)
  + keeperRoundPicks (2020+).
- `weeklyScores/{year}` — backfilled in the app's native
  `{weeks: {"1": [{teamName, points}]}, records}` format for all 18 seasons,
  so historical seasons power the same charts/True-Record math as the current
  one. The import skips any season that already has entered weeks.
- `leagueRecords/auto-*` — 9 computed Trophy Room record cards (highest/lowest
  game, biggest blowout, closest margin, best player game, etc.).
- `leagueHistory/{year}` — standings **rebuilt from ESPN data**: real
  pointsFor/pointsAgainst/playoffSeed added, record strings corrected (the
  hand-seeded records had many errors — e.g. Jared 2019 is 8-5, not 11-3),
  and 2008 filled in (10 teams; champion M. Zurek, runner-up Bill).
  champion/runnerUp/notableTrades preserved from the seeds.

### 2026 weekly player lines — scraped every Tuesday (Oct 29, 2026)
ESPN's box-score view keeps no history (past weeks show today's roster at
0.0), but the **team clubhouse page with `scoringPeriodId=N`** keeps the
week-of lineup. `web/scripts/scrape-espn-week.mjs` reads all 12 of those
pages plus the scoreboard with Playwright (real Chrome, persistent profile
`.espn-chrome-profile/`, gitignored) and, only if every starter's game is
final, every team's starters sum to its ESPN total and those totals match
the scoreboard, writes:
- `PlayerWeek` + `TeamWeek` rows into `data/iffl_fantasy_history_2008-2025.csv`
  (same 40 columns; that season+week's rows are replaced, never duplicated;
  a timestamped copy goes to `out/history-csv-backups/` first),
- `historyPlayerWeeks/{year}-{WW}` and a season-to-date
  `historyPlayerSeasons/{year}` (read back and row-counted after the write).

Runs Tuesdays 08:00 from `ops/com.iffl.espn-weekly.plist` →
`ops/espn-weekly.sh` (log `out/espn-weekly.log`, Mac notification on failure).
ESPN sign-in expires occasionally: `node scripts/scrape-espn-week.mjs --login`.
Backfill/redo: `--week N` or `--weeks 1-7`; `--dry-run` writes nothing.
The League History season picker lists completed seasons **plus the season in
progress on Player Scores only** (`services/historySeasons.js`).
`espn-team-identity-map.json` now carries 2026, and `import-history.mjs` falls
back to it for a season with no TeamSeason rows — without that, a re-import
would relabel every 2026 player line `ESPN#5`.

### Big Board — REMOVED from the app (Aug 31, 2026)
The view, `bigBoardFilter.js`, the Firestore helpers, the `#board` tab and
its nav toggle are all gone. **The `bigBoard` Firestore collection was NOT
deleted** and its commissioner-only rule is still in place, so restoring
the feature means restoring UI against the same documents — removing code
is not removing data.

**Backups live on the NAS, never in git.** `data/big-board-*.csv` is
gitignored: the board is the commissioner's keep/drop calls on other
people's rosters, its Firestore rule is commissioner-only for READ, and
this repo is public. A copy was briefly committed on Aug 31, 2026 and
removed the same day — it remains in git history, so treat those calls as
public and don't add another.

Two offline copies exist and they are NOT equivalent:
- The snapshot taken the day it was retired — 299 players plus the per-owner
  cap table. Has **NFL Team**, has **no tier**.
- `web/scripts/export-big-board.mjs` — dumps the live collection (298 rows,
  which has **tier** but no NFL team) via `gcloud auth print-access-token`.
  Run it for an authoritative copy before ever deleting the collection, and
  put the CSV on the NAS.

Old `#board` and `#bigboard` links land on the Dashboard; the routing alias
was retired with the tab.

### League History page (`#history`) — six tabs, exportable (Aug 31, 2026)
Replaced the two Dashboard pop-ups ("Last Season" and "League History"),
which were the same question at two zoom levels and could not be linked to,
sorted or exported. One tile now opens the page; Trophy Room stays separate.

**Declaration-driven.** Each tab is one object in
`web/src/services/historyCategories.js` — its columns and how to flatten its
source. `web/src/services/historyTable.js` (24 tests) derives everything
else: what the search reads, which filter controls appear, the sort, and the
CSV. Six tabs are not six screens, and a seventh is one object and no new
UI. Tabs are alphabetical: Auction · Games · Player Scores · Rookie Drafts ·
Standings · Trades. Deep-linked as `#history/player-scores`.

**Loading is staged by each category's declared `cost`:**
- `bundled` — Auction (4,066 rows) and Games (3,480) generated into
  `web/src/data/{auctionHistory,gamesHistory}.js` by
  `generate-history-data.mjs`; rookie drafts, trades and standings likewise.
  2008–2025 never changes and gzips to 82KB in a lazy chunk, so fetching it
  bought a round trip and a dependency on the import having been run.
- `season` — Player Scores only. The weekly lines are 32,000 rows, so the
  season selector decides what is FETCHED, not what is filtered afterwards.
  **Needs the `historyPlayerWeeks` composite index** (season + week) in
  `firestore.indexes.json`, or that view returns empty with no error.

Standings carries an all-time toggle reusing `leagueStats.computeAllTimeStats`.
The tab is switchable from Admin → Areas under key **`historyQuery`** (NOT
`history` — that key already switches the Trophy Room tiles).

### Season phases — the calendar drives the app (Sep 2, 2026)
The app used to know one thing about the season: a manual `isOffSeason`
boolean the commissioner flipped by hand, read in six places on the
Dashboard and by no tab at all. It is now **five phases derived from the
league calendar**, and `isOffSeason` is a computed value
(`offseason || dead`) kept only so its existing readers didn't have to
change. The Firestore field is still WRITTEN for the iOS app; nothing on
the web reads it.

| # | Phase | Opens at | 2026–27 |
|---|---|---|---|
| 1 | Pre-season | Rookie Draft | Jul 16, 2026 |
| 2 | Regular season | NFL Season Start | Sep 9, 2026 |
| 3 | Playoffs | Week 15 | Dec 16, 2026 |
| 4 | Dead period | Week 18 — rosters frozen | Jan 6, 2027 |
| 5 | Off-season | Day after the Super Bowl | Feb 15, 2027 |

**The calendar is the model.** `milestones` in `web/src/data/staticData.js`
went from 6 dates to 20, and five of them carry a `phase` key — those five
ARE the boundaries. Move the Rookie Draft date and pre-season moves with
it; there is no second place to update. Two corrections landed with it: the
**trade deadline is Nov 25 @ 2:00pm CST** (it said Nov 18, a week early, in
a spot members read as the rule) and **rosters freeze in week 18 / Jan 6**,
not week 17.

**The off-season boundary moves every year** — it is the day after the
Super Bowl. Never hardcode a month/day for it; update the milestone when
the NFL sets the date. Left stale, the engine repeats last year's date and
drifts about a week, which is what the override is for.

`web/src/services/seasonPhase.js` (13 tests) is pure and takes `now` as an
argument — that is what makes both the tests and the "view as" preview
one-argument changes. It expands the one written cycle by whole years into
a repeating one, so dates outside the calendar still resolve. **A malformed
calendar degrades to `dead`, not `offseason`** — deliberately the most
restrictive phase, since guessing "open" against dates we can't read would
open a trade window nobody sanctioned.

**Gate composition** — `areaEnabled` (kill switch) and `podOnly` are
admin-exempt; `liveOnly` and `phases` are NOT, because they are schedules.
The commissioner sees what the league sees and previews another phase with
`?phase=`.

- **Tabs** declare `phases` in `TabLayout.jsx`; absent = every phase. It
  gates `inNav`, **not** `canSee` — so an out-of-phase tab vanishes from
  the navigation but `#worksheet` still opens. Only the Worksheet declares
  one today (`preseason`, `dead`, `offseason`).
- **The Dashboard** is a registry (`SECTIONS` in `DashboardView.jsx`), not
  a conditional per block — the blocks are assembled TWICE (desktop
  main/rail and mobile), and a condition written into each would have to be
  right in two places forever. Dropping the three `rail: true` entries
  leaves exactly the desktop main order, so one array reproduces both
  layouts. `lead` floats a section to the top in named phases (the bracket
  during the playoffs).
- **Override vs preview.** `config/league.phaseOverride` pins the whole
  league (persisted, commissioner-only); `?phase=` changes one browser and
  saves nothing. Both live in **Admin → Season**, which also lists the
  whole calendar with the five boundaries in bold.

**`config/league` is a listener now**, not a one-shot `getDoc`. It had to
be for an override to reach anyone without a reload — and the same latent
bug was there for `disabledAreas`, `liveScores` and `rulesVotingOpen`, all
of which are flipped during the thing they affect. The one-shot read still
runs first because it gates team resolution and the `claimTeam` fallback.

### Dashboard rework (Sep 10, 2026)
**Nav.** The sidebar brand reads **IFFL** and IS the Dashboard link, so the
rail has no Dashboard row. The mobile tab bar still does — a phone has no
brand to click, and without it there'd be no way home from another tab. That
is why Dashboard carries `hideInSidebar` rather than `urlOnly`, which would
take it out of both. **Admin** is now a rail row (`adminOnly` + `sidebarOnly`
in `TabLayout.jsx`) — `adminOnly` was already supported by `canSee` and had
never been used. It is appended to `TABS`, because the screen map is
positional (`activeTab === 8 && <AdminView />`) and inserting anywhere else
shifts every index after it. On a phone Admin stays inside Settings.

**Hidden, not deleted.** The Power Rankings chart and In-Season Scoring came
off the Dashboard — two entries removed from the `SECTIONS` registry, with the
lines kept in a comment right there. `PowerRankingsChart`,
`LegacyPowerRankings`, `SeasonScoringChart`, `PowerRankingsView` and their
Admin → Areas kill switches are all still wired. Restoring either is
re-adding its one line.

**Odds** moved from the main column to the top of the rail as a tile that
opens the board in a `DetailOverlay`. `<OddsBoard embedded />` drops its own
collapse control there — inside a popup the overlay is the reveal.

### Admin → Layout — the Dashboard is arranged, not coded (Sep 18, 2026)
Every "put X above Y" used to be a code change and a deploy, because the
order and the columns were an array written inside `DashboardView`. The
static half of that array is now `web/src/services/dashboardSections.js`
(key, label, glyph, `rail`, `railSafe`, `phases`, `lead`) and the view keeps
only a `key → node` map. `config/league.dashboardLayout` — an array of
`{ key, column }` written from **Admin → Layout** — is folded over it by
`web/src/services/dashboardLayout.js` (19 tests). `config/league` is a
listener, so a rearrangement reaches the league with nobody reloading.

**Four rules, each there because of how it fails without one:**
- A section the stored layout doesn't mention keeps its **registry**
  position — inserted after its nearest earlier neighbour, never appended.
  Otherwise every section added later sinks to the bottom of the page weeks
  after the change that caused it.
- An unknown stored key is ignored, so deleting a section can't strand the
  layout.
- A stored `rail` for a section that isn't `railSafe` is **refused in the
  resolver**, not just greyed out in the editor — a rule only the UI
  enforces is a rule the database doesn't have. The rail is 270px (300px
  past 1250px) and the twelve-team grid is not going in it.
- A stored value that isn't a list reads as NO override, never as an empty
  Dashboard.

**Layout answers WHERE only.** Visibility is Admin → Areas, scheduling is
`phases`, and `lead` still beats the stored order in its phase (the bracket
during the playoffs is a schedule, not an arrangement). On a phone there is
one column, so the column choice does nothing there — but the ORDER applies,
because mobile renders the same list. Below 1120px the rail stacks under
main.

No drag-and-drop: the app has none anywhere and needs no dependency for
this. Arrows move a section within its own column; changing column puts it
at the end of the new one, which is the only position that means anything.

### Team TDA strip, shorter calendar, parlay pulled (Sep 26, 2026)
**TDA = `contracts.teamCapTotal`**, not a second definition of the league's
money. A strip of twelve tiles under the calendar shows what every roster
has committed: auction buys, rookie picks and kept players, and NOT
in-season waiver pickups, which are cap-exempt until they're kept the
following year at $2 and escalate like everyone else. That is exactly what
`countsTowardCap` already encodes, so the tile for your own team always
matches the My Team card's cap figure — if those two ever disagree,
something has grown its own copy of the rule.

Sorted highest first (a strip of twelve totals is a comparison), your team
outlined, over $300 shown in the accent colour. Desktop is a **grid of six
fixed columns** (Sep 28), so twelve teams are two even rows: a wrapping flex
row stretches the last row's few tiles, and `auto-fit` packs 8 + 4 on a wide
screen — either way the same number reads as a bigger tile purely because of
where it landed. Hidden until rosters load — twelve $0 tiles read as a
league that sold everybody, not as a page still loading.

**The All Teams grid is gone** (Sep 28) — same twelve teams, same avatars,
same link to the same rosters, one section below a strip that also carries
the money. Its **belts moved onto the TDA tiles**: that grid was the only
place they showed, so removing it would have taken them off the Dashboard
too. Both its registry entry and its node are left as comments.

**Calendar tiles are a strip now**, not portrait cards: `MilestoneCard` takes
`fill`, laying out left-to-right and sharing the row (`flex: 1 1 0`,
minWidth 168 so four-plus dates wrap rather than shrink to slivers). The
phone's scroller has no row to fill, so there it keeps a fixed 208px.

**Low Points Parlay is off the Dashboard** pending a rework — one entry out
of `dashboardSections.js` and one out of the `NODES` map, both left as
comments. `parlayCard`, `ParlayView`, Admin → Parlay and the `parlay` kill
switch are all still wired; restoring it is re-adding those two lines.

**The line on the Standings card is the playoff cutoff — between 8th and
9th** (Nov 25, 2026). It sat under 6th because `standingsReel.js` kept its
own `PLAYOFF_SPOTS = 6`; it now reads `PLAYOFF_TEAMS` from `staticData.js`.

### The Dashboard is one column; Feed and Archive are in the nav (Dec 29, 2026)
The commissioner's rearrangement. **The right-hand column is gone** — no
section is `rail` or `railSafe` any more (a test says so, so a stored Admin
→ Layout value can't bring it back), and desktop renders the same single
list the phone does (`.dash-solo`, capped at 1040px).
- **League Feed is its own page** (`#feed`, `views/FeedView.jsx`, tab index
  11) and **Archive is in the left nav** (index 10, no longer `urlOnly`).
  On a phone the bar is full, so Archive is `sidebarOnly` there and is the
  button at the top of the Feed page.
- **`NAV_ORDER` in `TabLayout.jsx` decides where a tab SHOWS.** `TABS` is
  still positional and append-only; the two are separate on purpose
  (`services/navOrder.test.js`).
- **`ruleRow`** sits under the calendar and above the playoff card (it
  leads in every phase): the "N rule proposals on the table" card on the
  left, **＋ Propose a rule** on the right, which opens the form directly
  (`RulesOverlay startProposing`). The card always renders — with nothing
  proposed it says so — so the button never changes place.
- **Rules & Reminders moved to the Archive page** (`components/
  SeasonRules.jsx`): the season's passed rules and the "All rules" link.
- **Trophy Room is a button at the top right of League History.** Its
  `history` area switch still hides it.
- Dropped from the Dashboard, at his request: the Trade Matches banner
  (matches are on the Trades tab), the League History tile, and the Power
  Rankings / Odds tiles (both are in the Archive — checked in the preview).
  Their nodes and registry lines are left as comments.

### The scrape accepts the playoff seeding bonus (Dec 29, 2026)
Weeks 15 and 16 of 2026 were refused for two weeks ("clubhouse 110.42 vs
scoreboard 135.42") and the log called it "ESPN pages failed to load". The
pages loaded fine: **ESPN's scoreboard includes the seeding bonus and the
clubhouse page does not**, so in the playoffs the two totals differ by 5 a
win on purpose. `seedingBonusOf` in `scrape-espn-week.mjs` allows that gap
from week 15 on — a whole (or half, for a tie) multiple of 5, scoreboard
higher, one side of a game only — and anything else is still an error.
- A playoff `TeamScore` is ESPN's OFFICIAL score, bonus included; player
  lines are untouched. Each bonus is logged as `note wkN: …`.
- Regular-season docs (`weeklyScores`, records) already skip weeks past 14,
  so no chart moves. `generate-championship.mjs` likewise counts the record
  and the score spread from weeks 1–14 only.
- Tests: `src/services/scrapeSeedingBonus.test.js`, on the logged numbers.

### The final replaces the bracket, with a projection (Dec 29, 2026)
The Dashboard's Playoffs section shows ONE card for 2026: Bill v Cantone,
each side's nine starters with a projected score, and an implied favourite.
`PlayoffBracket` is untouched and still renders for any season with no entry.
- **The finalists are written in the generator** (`FINALISTS` in
  `web/scripts/generate-championship.mjs`), not read from `playoffs/{season}`
  — the picks and winners were never entered in Admin, so the live bracket
  never advanced.
- **Every number is computed by code** from the history CSV and bundled as
  `web/src/data/championship2026.js` (GENERATED — `--write` to refresh;
  a test fails `npm test` when the file and the CSV disagree, so a new
  scrape means re-running it).
- **The projection** (`services/championshipProjection.js`, 7 tests): half a
  player's season average, half his last five games, counting only non-zero
  weeks (the scrape writes 0 for a bye and an injury alike). The lineup is
  the best nine by projection from the roster in the LAST SCRAPED WEEK,
  IR excluded — not the lineup the owner sets, which the repo cannot know.
- The favourite's margin includes the seeding bonus; the win chance treats
  each team's week as a bell curve as wide as its own season.
- **`RULED_OUT` in the generator** (Dec 31, 2026) drops a player before the
  best nine are picked — CeeDee Lamb for Bill, the commissioner's call, so
  Ladd McConkey takes the spot and Bill's edge falls from 12.1 to 5.1. The
  card's footnote names anyone ruled out.
- First built on data through week 14; regenerated the same day once weeks
  15–16 were scraped (the card says "through Week 16"). That run moved
  Bijan Robinson, Zach Charbonnet and Carnell Tate out — all on IR.

### A screen that won't download reloads the app once (Dec 17, 2026)
"Admin is broken" was not Admin. Every tab but the Dashboard is its own
file, and each deploy renames them. A copy of the app opened BEFORE a
deploy (the home-screen icon keeps one alive for days) asks for the old
name; Hosting's catch-all rewrite answers with `index.html`, and the screen
never arrives — "Admin hit a snag" from the sidebar, and from Settings a
"Loading admin…" that never ended (that import had no `catch`). "Try again"
asked for the same missing file.
- `services/chunkReload.js` (6 tests): `lazyRetry` replaces `React.lazy`
  everywhere, and a file-load error reloads the page ONCE (a 60-second
  stamp in `sessionStorage` stops a loop when the file is truly gone or the
  phone is offline). A test fails if a view uses bare `lazy()` again.
- `firebase.json` now sends `/index.html` as `no-cache` and `/assets/**` as
  immutable, so a reload always gets the current file names.
- Preview mode is dev-only, so a BUILT copy can't show Admin without a real
  `.env`. Reproduce in dev by having Playwright answer
  `**/src/views/AdminView.jsx*` with HTML, then open `#admin`.

### Standings card off the Dashboard, calendar pinned on top (Dec 17, 2026)
At the commissioner's request the season standings card (`StandingsReel`)
is off the Dashboard — its registry line is a comment in
`dashboardSections.js` and `STANDINGS_ON_DASHBOARD = false` in
`DashboardView.jsx` also stops the `espnStandings` listener that fed only
that card. Restoring it is the line plus the flag. The **League Calendar
now `lead`s in every phase**, so it sits directly under the page title
whatever Admin → Layout stored and above the playoff bracket (it is listed
before `playoffs`, and the lead sort is stable).

### Dashboard cleanup + the playoff gate (Sep 29, 2026)
**The League Calendar leads the Dashboard.** It is the one block useful in
every phase to every member, and it is three short tiles.

**The live scoreboard is off the Dashboard**, at the commissioner's request
— one line out of `dashboardSections.js` and one out of the `NODES` map,
both left as comments. `LiveScoreboard`, `pollEspnScores` and the
`config/league.liveScores` visibility mode are ALL still wired, so the
poller keeps writing `espnLiveScores/{season}` that nothing currently
renders. Pause the function if that bothers you; restoring the section is
re-adding the two lines.

> **Tightened Nov 25, 2026: nothing playoff-shaped until the regular season
> is OVER.** `PLAYOFF_PREVIEW_WEEK` is now `REGULAR_SEASON_WEEKS` (14), not
> 10 — the section opens when the last regular-season week has been scraped
> and stays through the playoffs. Everything below about HOW it is gated
> still holds; only the number moved. Admin is still exempt.

**NOTHING PLAYOFF-SHAPED BEFORE WEEK 10** (now week 14 — see above). `PLAYOFF_PREVIEW_WEEK` in
`staticData.js`, enforced by `playoffPreviewOpen(weeklyScores)` in
`services/playoffs.js` (tested), which gates the whole Playoffs section —
seeds, the opponent draft, the on-the-clock banner and the quarterfinals
together, since the bracket renders all of them.

**How the league got a quarterfinal bracket in week 3:** the old gate was
"any weeklyRecords exist", which was a fair proxy while the commissioner
typed records in by hand late in the season. Agent #2 started writing them
from week 1 (Sep 25), so the condition went true immediately. A data source
changing under a UI condition is the shape of this bug — the condition was
never wrong, its assumption was.

The gate counts **weeks PLAYED, not the calendar date**: a postponed week or
a late import should hold the bracket back with it. A week written empty
doesn't count, and an unreadable season fails CLOSED (no preview), which is
the same instinct as the season calendar degrading to `dead`.

**Admin is deliberately exempt** — the commissioner sets seeds and runs the
opponent draft from Admin → League → Standings, and needs the math whenever.
No agent publishes playoff seeds: `parseStandings` reads ESPN's
`playoffSeed` only to order a standings table and drops the field.

### Appearance saves on the tap (Oct 3, 2026)
Picking an era/accent/text size didn't stick. There was no single bug —
**four** separate ways the same choice got lost, and the first two are the
ones that bit:

1. **It was Save-gated while labelled "changes preview live."** The picker
   applied the theme instantly but only `saveUserSettings` persisted it, and
   that button is at the BOTTOM of a long page. Leaving by `‹ Back` — or by
   tapping the backdrop, which `DetailOverlay` also wires to `onBack` — threw
   the choice away after showing it working. Appearance now writes on the
   click via `savePartialSettings`; everything else still waits for Save.
   That split is the design, not an inconsistency: a theme is judged by
   looking at it, a nickname isn't.
2. **The panel seeded its local state once, at mount.** Settings is reachable
   from the sidebar immediately, while `fetchUserSettings` is still a round
   trip away — so `useState(userSettings)` could capture the DEFAULTS, and
   any later Save wrote those defaults over the real document, erasing a
   theme chosen earlier. It re-seeds (once, so it can't stomp an edit in
   progress) when `didLoadSettings` goes true.
3. **The theme lived ONLY in Firestore**, read after auth, so every load
   painted Modern and then switched. The applied "recipe" is now mirrored to
   `localStorage` (`iffl.appearance`) and replayed from `main.jsx` before
   React mounts. Firestore stays the source of truth — that is what follows
   you to another browser; this is the fast path.
4. **A failed read silently repainted the defaults.** `didLoadSettings` goes
   true on failure too (so the app stops waiting), so appearance is applied
   from state only once `settingsAuthoritative` is set — which happens on a
   SUCCESSFUL read, doc or no doc. A read that never lands leaves the cached
   theme up rather than replacing it with Modern.

**`appearanceRecipe()` is pure and resolves the accent to a hex** (14 tests
in `services/appearance.test.js`). That is what makes the boot replay
possible: `accentColor: 'team'` needs a team to resolve and at boot there is
no team yet, so the cache stores the four values that actually hit `<html>`
(`retro`, `era`, `accent`, `fontSize`), not the settings that imply them.
Every cache read is coerced and `try`/`catch`ed in both directions — this
runs before React, so a throw there is a blank app, and private mode makes
the accessor itself throw.

**`fs.saveUserSettings` MERGES now.** It has to: the picker saves
`{uiTheme}` alone and must not drop the nickname, default tab or FMK
preference in the same doc. `setDoc`+merge rather than `updateDoc` because
the document doesn't exist until the first save.

Write failures are surfaced in the panel instead of swallowed —
`savePartialSettings` reverts the optimistic local value and rethrows, and
`save()` finally has a `catch` (it had none, so a rejected write left the
panel open with no explanation and the change still on screen).

The unmount cleanup that restores saved appearance was **kept, but is
unmount-only** via a ref. It is a no-op for the auto-saving controls and
exists for the ESPN Team dropdown, which previews the "My Team" accent live
and is commissioner-gated. The old version listed `userSettings` in its deps,
so every save re-ran its cleanup with the PRE-save values and briefly
re-applied the look just replaced.

`services/appearance.js` imports `../data/staticData.js` **with the
extension** — `node --test` can't resolve it otherwise. Same trip-up as
`./odds/index.js` and `./rankingsRelease.js`.

### Default Tab is stored by slug (Nov 20, 2026)
Settings → Default Tab opened the wrong page: "Market" landed on Players and
"League" on Trades. The picker saved a POSITION (0–3) and `App.jsx` passed it
straight to `setTab`; then Players was inserted and the League tab retired, so
the same numbers meant different tabs. Neither file was wrong alone.

It now saves `defaultTabSlug` — the key the URL already uses — and
`services/defaultTab.js` (6 tests) reads an old numeric `defaultTab` by the
LABEL it was saved under: 2 was "Market" → `trades`, 3 was "League" →
`dashboard`, since standings moved there. One test reads `TabLayout.jsx` and
fails if the picker ever offers a slug the app doesn't have. The screen map is
still positional (see Dashboard rework); anything a member SAVES must not be.

### Live scoreboard polling — the commissioner's window (Sep 28, 2026)
> **PAUSED since Sep 29, 2026** at the commissioner's request, until he says
> otherwise. `LIVE_SCORES_PAUSED = true` in `functions/espnScores.js`.
> Everything below still stands and resuming is that one flag plus a deploy.
>
> **The flag gates the EXPORT, not just the body** (Oct 5, 2026). It used to
> `return` early inside the handler, which stopped the ESPN calls and the
> writes — but the function still existed, so Cloud Scheduler still held a
> job for it and still fired it every 5 minutes: 8,640 invocations a month to
> run one `return`, and **$0.10/month for the job** (only 3 scheduler jobs
> are free per billing account, and this project has 7 left). `if
> (!LIVE_SCORES_PAUSED) exports.pollEspnScores = …` means a deploy removes
> the function and its job outright. **Scheduler bills per JOB, not per run**
> — slowing a poller down saves nothing, removing one saves $0.10.
>
> **The deploy DOES delete it — no manual step.** An earlier version of this
> note said `firebase deploy --non-interactive` leaves a function that has
> vanished from source in place, and that flipping the flag ON therefore
> needed a `firebase functions:delete`. That was wrong: run 50 (Oct 11,
> 2026) removed `pollEspnScores` and its scheduler job by itself, and
> `firebase functions:list` afterwards showed 12 functions with seven
> scheduled — the exact set this flag predicts. Flipping the flag either way
> needs nothing but a deploy.
>
> **`firebase functions:list --project iffl-auth` is the check**, and it is
> the only one that settles it: the deploy log is drowned in apt and
> Playwright download progress bars, so the CLI's own line about the deleted
> function is not realistically findable in CI output.
>
> **`pollerHealth` reads the same flag, and that is load-bearing.** Its
> live-scores check only expects a write DURING a game window, so pausing the
> poller without it would report a stale document every Sunday, fail the
> health step, and fail the deploy with it. `checks()`/`evaluate()` take
> `paused` as an argument so BOTH halves stay provable — paused never expects
> a write, running expects one in the window — rather than the flag silently
> retiring one of those tests. A paused skip reports `paused`, not "outside
> its window", which would read as "no games on".

`pollEspnScores` runs **every 5 minutes**, and `inGameWindow` in
`espnScores.js` allows **all day Sunday and Monday 7pm–midnight Central**.
29 hours a week, 348 runs. Nothing was broken when this was raised: health
said "outside its window", which was correct — the old window had no Monday
daytime in it, so a Monday-morning look showed Sunday's last poll and read
as frozen.

**It deliberately gives up three times games are really played**, and the
tests assert each one so the absence reads as a decision: Thursday Night
Football, late-season Saturdays (week 16+), and a Monday game still running
after midnight. The cost is that the board holds the previous poll until the
next window opens — a TNF result now waits until Sunday. Each is one line.

The `week` argument went with them. It had been passed as a hardcoded `1`
from index.js, which made the old `week >= 16` Saturday rule false forever —
the rule was right and unit-tested, and only the call site was wrong. An
unused parameter that looks like it gates something is how that happened.

`forcePoll` on `espnLiveScores/{season}` still forces a poll out of window,
and **nothing in the app or Admin writes it** — it means editing the
document by hand in the console.

### The archive — `#archive` (Sep 18, 2026)
> **TWO WEEKS, THEN THE ARCHIVE (Nov 25, 2026).** The rule below ("the
> newest edition of each kind stays on the Dashboard") left the PRESEASON
> rankings and odds leading the rail in week 12. There are now two ways off
> the Dashboard: a newer edition replaced it, OR it is more than
> `ARCHIVE_AFTER_DAYS` (14) old. One number in `services/archive.js` for
> every kind — rankings, odds, League Feed posts, and any kind added later
> (true records would follow it by being listed in `data/articles.js`).
> - `dashboardArticle(articles, kind)` is what the Dashboard tiles ask;
>   `archivedArticles` is replaced + aged. Each article carries an ISO
>   `publishedAt`, and a test fails if one is missing — an article with no
>   readable date never ages out. Strings must be ISO: `Date.parse` reads
>   "September 2026?" as a real date.
> - **AGE DOES NOT UNLOCK.** `releasedFor` still opens an edition in full
>   only when it has been REPLACED. An edition in the archive because it is
>   two weeks old is still the current edition and keeps its release gate —
>   otherwise the embargo would expire fourteen days after the first drop.
> - **The League Feed leads the RAIL** and shows its last two weeks
>   (`leagueFeed.splitFeed`); older posts are a section on the archive page.
>   Cards clamp to four lines and open on a tap, because seven full recaps
>   would push everything else out of a 270px column. Its grid is
>   `auto-fit`, so it is one column in the rail and on a phone and only
>   grows if Admin → Layout moves it somewhere wider.
> - **Matchup write-ups last ONE week** (Nov 25, 2026). The rail shows only
>   the latest week's game recaps and week-in-review; when a newer week's
>   land, the older ones go to the archive however young they are
>   (`staleWeekPosts`, by season + week, never by date — so a backfilled
>   week can't reach the rail). Trades, records and notices keep two weeks.
> - So the archive is no longer empty, its tile shows, and "it ships empty"
>   below is history.

**The Dashboard shows the NEWEST edition of each kind; everything older is
archive.** No date to set, no switch to forget. `web/src/data/articles.js`
is the index — one entry per edition, metadata only, no prose — and
`web/src/services/archive.js` (17 tests) derives current vs retired from it.
`data/powerRankingsMeta.js` is now DERIVED from that index, so publishing
next year's rankings is one entry in one file and last year's retires itself
in the same edit.

**It ships empty.** There is one edition of each kind today and both are
current, so the archive is empty and its Dashboard tile is hidden — by
design, since a tile leading to an empty page is worse than no tile. It
fills the first time an edition is superseded.

**A retired edition unlocks completely** (the commissioner's call). The
release gate applies to the CURRENT edition only: `releasedFor()` returns
the commissioner's list for the live edition and `DROP_KEYS` for a retired
one. It costs one substitution because everything downstream — which drops
are FETCHED, which sections render, whether the grade sheet appears — was
already derived from that one list. **A malformed release list on the
current edition still fails closed**, and there is a test that says so.

**The odds moved to one module per edition** (`web/src/data/odds/2026.js`,
listed in `odds/index.js`; `preseasonOdds.js` is now just a pointer at the
newest). They stay BUNDLED, deliberately: the rankings are in Firestore
because of the embargo, the odds have none, the prose has to be structured
into tiers by hand so a deploy happens either way, and an edition is ~6KB.
Revisit if the odds ever want a staged reveal. `OddsBoard` takes an
`edition` prop and its collapse-state localStorage key is per-edition;
favourite/longshot are derived per edition rather than at module scope.

**Editions open in an OVERLAY on the archive page, not by navigating.**
TabLayout normalises the hash back to the bare tab slug, so an in-session
jump to `#power-rankings/2025-preseason` would lose the edition before that
lazy view mounted. Shared links still work on a COLD load: `rankingsDeepLink`
reads `INITIAL_ROUTE`, and which segment is the edition is decided by
matching the known editions, not by counting — an unknown segment is read as
a team, so a link to an edition that no longer exists doesn't blank the page.

Archive is TAB INDEX 10, appended: the screen map is positional, so
inserting anywhere else shifts every index after it.

### Power Rankings page — `#power-rankings` (Sep 10, 2026)
Twelve collapsible team cards in **four independently gated sections**:
Introduction (lookback + intro + the Machine's foreword), Ranks 12–9, 8–5,
4–1. Built from the generated payload against the analytics agent's
reference render (`IFFL_PR_CARDS__HANDOFF.md`).

**THE CONTENT IS NEVER BUNDLED, AND THE PAYLOAD IS NOT IN THIS REPO.**
`powerRankings/{edition}` holds only edition, date and `released[]`; each
section is its own doc under `/drops/{intro,12-9,8-5,4-1}` and the client
fetches only what is released. An unreleased write-up is never sent to a
browser. `web/src/data/powerRankings2026.json` is **gitignored** — it is
generated in the analytics agent and pushed straight to Firestore by
`web/scripts/publish-power-rankings.mjs` (gcloud access token + REST, same
pattern as `import-history.mjs`; `--dry-run` needs no auth).

**A dev-only import was tried and rejected.** `import.meta.env.DEV` does get
eliminated from the output, but Rollup still RESOLVES the import, so the
payload would have to stay committed to a public repo for the build to
pass. There is deliberately no import of the content anywhere in the view.
The page therefore needs Firestore to render — `npm run dev` works because
`web/.env` is real; `?preview=1` shows the empty state.

**The check that proves the embargo:** grep the built `dist/` for a phrase
from an unreleased card (`GIBBS AND ACHANE`, `THIS IS MY MASTERPIECE`) and
expect zero hits. Do NOT check that a chunk is absent — a stray import can
inline strings elsewhere. Hits on `Kyler Murray`, `Meta Knights` or
`bill pony club` are the 2019 draft, old trades and `staticData` espnNames,
not rankings prose.

**The Grade Sheet waits for the LAST drop.** Every team's six grades, pivot
and score in one grid is the whole document at a glance, so
`isGradeSheetOut()` gates it on `4-1` — tested, not a JSX conditional. It is
DERIVED from the payload, never hardcoded: a second copy would go stale the
next time the generator ran and would put twelve placements in the bundle.
Owner names come from `teamByEspnName` → `fantasyTeams`, so the grid shows
`M. Zurek` where the cards show `Matt Zurek`. Abad's QB grade is
`B (with Watson)` — too wide for a column, so the cell shows the letter and
the full string is the `title`.

**The Ladder is gone** (Sep 11) — the Grade Sheet replaced it at the bottom
of the page. Same twelve rows, strictly more information, and two tables of
the same teams is one too many. `ladderRows()` and its tests went with it;
git has them if it ever comes back. Consequence worth knowing: the Grade
Sheet is gated to `4-1`, so before the last drop there is now NO summary
table at the bottom, where the ladder used to fill in progressively.

**Columns sort on click, and grades sort on the LEAGUE SCALE.**
`services/gradeScale.js` (7 tests) exists because alphabetical sorting of
grades is wrong in a way that looks almost right: `"A+" < "A" < "A-"` by
string comparison, so an alphabetical Verdict column puts A above A+ and
buries the best team mid-table. Bench/Owner sorts on the mean of its pair.
A missing value sinks in BOTH directions, and rank is the tiebreak
everywhere so equal grades don't shuffle between clicks.

**Sort on `rank`, never on `score`.** Two placements deliberately contradict
the weighted number — Dugan #2 over Faybik #3 on an identical 3.110, and
Cantone #5 above two teams that outscore him. The score column reads out of
order in exactly two rows. That is correct; do not "fix" it.

**Do not normalise whitespace in the voice bodies.** Blank line is a new
paragraph, single newline is a `<br>`. Abad writes one thought per line and
that shape is the joke — his card renders 44 breaks.

**Do not hand-edit page copy.** Everything is generated by
`power_rankings.py` in `~/claude-agents/iffl-analytics-agent`; a
hand-edit is lost on the next run. Copy changes go back to Jared.

Two departures from the handoff, both deliberate: **system fonts** rather
than Barlow/Barlow Condensed/IBM Plex Mono (the app has no web fonts, and
three families would make one page typographically foreign — the condensed
and mono *roles* survive as tracked-out caps and `tabular-nums`), and **dark
only** (the spec's dark palette IS BeltTheme renamed; its light half has
nowhere to go in an app with no light mode). Also dropped the `.sec.locked`
middot: §7 says locked sections have no visual difference, and an
unexplained dot leaks generator state to readers who can't read it.

**Deep links** are `#power-rankings/2026-preseason/<slug>` (the edition
segment is optional). Two fixes were needed: `parseRoute` returned only the
first segment and threw the team away — it exposes `params` now, with
`param` unchanged so Rosters is untouched — and the view is lazy, so
TabLayout's URL writer had already normalised the hash to the bare slug
before it mounted. `routing.INITIAL_ROUTE` captures the route at module
init, the same fix `AppContext` documents for `deepLinkedTeam`.

**On the Dashboard it is a RAIL TILE** (Sep 18, 2026), directly above the
Championship Odds tile, opening `<PowerRankingsView embedded />` in the same
`DetailOverlay` the odds board uses. It rendered inline in the main column
until then; the two long reads of the preseason now sit together at the top
of the rail instead. `embedded` stays on INSIDE the overlay — it drops the
760px reading wrapper and starts every section COLLAPSED, which is what makes
eight thousand words navigable in a popup. The standalone `#power-rankings`
route is unchanged and still opens its sections, since there the piece is the
only thing on screen. The tile renders only when a section is actually
released, and its sub-line is `releaseSummary()` — it says how much is out.
Release toggles live in **Admin → Season**.

### Earlier draft, built then pulled back out (Sep 10, 2026)
A full implementation shipped and was **removed the same day** at the
commissioner's request: the text was superseded and a design spec was coming.
Worth knowing before rebuilding it.

**Why it was stripped rather than left dark.** The release gate meant nothing
rendered at level 0, but the draft still shipped as a **fetchable JS chunk** —
twelve write-ups and the full 1–12 order, readable from page source. A feature
whose entire purpose is a staged reveal cannot ship the answer in a
downloadable file. When it returns, verify by grepping the built `dist/` for a
phrase from the content, not by checking that the chunk is absent — a stray
import can inline strings elsewhere.

**What survives:** `web/src/services/rankingsRelease.js` (10 tests) — the wave
mapping (0 nothing · 1 Introduction · 2 +12–9 · 3 +8–5 · 4 +4–1 and the
ladder). A malformed level reads as 0, **never as "publish everything"**, and
the ladder rides only with the last wave since it gives away all twelve at
once. Its tests use an inline fixture, deliberately: coupling them to a
season's prose meant the suite broke when the prose was swapped out.

**What was removed:** `data/powerRankings2026.js`,
`components/PowerRankings.jsx`, the Dashboard registry entry, the Admin →
Season release panel, the `rankings` area key, and the
`config/league.powerRankingsRelease` plumbing in `AppContext` /
`firestoreService`. Rebuild against the spec doc; the release service is ready
to wire back up.

**Content lessons if the writing returns unchanged in kind:** it is twelve
owners' voices verbatim — emoji, capitalised shouting, lowercase sections and
typos all intentional, none of it to be "fixed". Line breaks are load-bearing;
several owners write in one-line bursts and that rhythm IS the voice, so each
line wants to render as its own paragraph rather than being reflowed. Verify
by scripted diff against the source, never by eye.

### POD awards & bold calls — redacted until clicked (Sep 10, 2026)
The three hosts enter their picks before the show and then screen-share the
page while recording, so plain text spoiled every pick the moment the tab
opened. Each entry now renders as a **black bar until it is clicked**; click
again to re-hide. Blank entries are left alone — a bar over an empty cell
would advertise a pick nobody made.

**The rule worth knowing: a reveal is tied to the VALUE, not the cell.**
`web/src/services/podSpoiler.js` (10 tests) stores id → the exact string that
was revealed, and an entry counts as revealed only while the current value
still matches. Key it by position instead and next season's MVP pick shows up
already revealed the instant it is saved, because that cell was clicked a year
ago. Editing a pick therefore sends it back to black, which is the behaviour
you want and the bug nobody would think to test for.

Reveal state is per-browser (`localStorage`, key `iffl.pod.revealed`) and is
**never written to `config/pod`** — it is a viewing preference, not league
data. That doc is a one-shot `getDoc` with no listener, so a stored reveal
would not reach the other two hosts live anyway.

The hidden text stays in the DOM at `color: transparent` rather than being
swapped for a placeholder, which is what keeps the awards table's column
widths identical before and after a reveal — a placeholder reflows the rows
mid-show. `user-select` is off while hidden so a stray drag-select can't leak
an unrevealed pick. The `.pod-spoiler` transition lives in `theme.css`, not
inline, so `prefers-reduced-motion` can actually turn it off (the rule set by
`.legacy-bar`).

**A host owns exactly ONE column** (Sep 11). `services/podAwards.js`
(11 tests) maps POD team → award column: `Jared`→Jared, `Bill`→Bill,
`M. Zurek`→**Zurek**. Note the column names differ from the teams AND from
the RANKINGS predictors, which use `Taylor Made` where awards use `Jared` —
hence an explicit map. **No commissioner override**: a prediction somebody
else can edit is not a prediction. An unknown team is read-only, never
handed a column.

**A save carries only what changed.** The old save replaced the whole
awards array, so two hosts editing the same evening meant the second one
wiped the first, and clearing a box wiped an existing pick. `mergeAwardPicks`
now applies only the author's column, ignores blanks, and merges onto a
**fresh `fetchPodContent()`** rather than the copy the editor opened with —
`config/pod` has no listener, so the screen can be minutes stale. Stated
trade-off: you cannot clear a pick by emptying the box, because that is
indistinguishable from "didn't fill this one in". Retype over it.

**The bar fills the whole field**, not just the words. Sized to the text it
leaked pick LENGTH — "CMC" and "Jacory Croskey-Merritt" are different
shapes, and in a column of three that is a real tell. The text still sets
the column width, so revealing changes colour only and the table does not
reflow (verified by measuring `<th>` widths before and after).

**True Record was REMOVED (Sep 11) — and with it, weekly score entry.**
The paste-a-week box lived inside that module and was the ONLY writer of
`weeklyScores/{season}`. Nothing writes scores now, so standings, playoff
seeds, the bracket and the scoring chart sit at whatever was already
entered. Removed at the commissioner's request, with the consequence
stated. **`fs.saveWeekScores` and `trueRecord.parseWeekScores` are
deliberately still there** — restoring score entry is a form, not a rebuild.

**The POD Rankings tab is now the Taylor Made grade sheet.**
`components/GradeSheet.jsx` is shared by the Dashboard block and this tab
so sorting and formatting cannot drift apart, and
`hooks/usePowerRankings.js` owns the Firestore plumbing for both. **The
release gate still applies in the POD** — the hosts see what the league
sees; fetching an unreleased drop to show it here would undo the rule the
whole feature rests on. The POD's own preseason rankings
(`config/pod.rankings`, `POD_RANKINGS_2025`, `RankingsModule`) are
untouched in data and code; the tab just stops showing them.

**`locked` is the third Spoiler state.** Hidden is a button you can click
open; `locked` is a plain `<span>` — no click, no keyboard, no reveal —
used for everyone else's fields while you are editing yours, on Awards AND
Bold Calls. Test it by asserting the TEXT stays absent after a click, not
that a class is present: a bar that only looks locked is the exact failure
this guards against.

**Bold Calls has the same one-card rule and the same merge** as Awards
(`mergeBoldCalls`), including the trailing-blank rule — "+ Add call" then
Save without typing leaves no empty call behind.

**Reset** in the POD header clears the reveal store and re-masks the page.
It only appears once something is revealed.

Read-mode only for OTHER people's columns: your own becomes an input when
you hit Edit, theirs stay behind their bars — editing your picks is not a
reason to see theirs. **Bold calls already had one `<textarea>` per call** — that
half of the request needed no restructuring. `RankingsModule` has the same
bare-expression shape at `PodView.jsx:314` and is a one-line addition if the
rankings ever want the same treatment.

### Trade history 2022–2024 (Aug 31, 2026)
101 trades / 409 asset movements, from the league's hand-kept workbook
(`data/Trades_2022-2024.xlsx`). **2025 was never kept — 2022-24 plus 2026 is
all the trade history that exists.** Pipeline:
`convert-trade-sheet.py` → `data/trades-2022-2024.csv` (the committed source
of truth, one row per asset that moved) → `generate-trades-history.mjs
--write` → `web/src/data/tradesHistory.js`, which is bundled with the app in
the same shape as `trades2026.js` so `seedHistoricalTrades()` can push it to
Firestore without a second translation.

The workbook carries TWO layouts (it was rebuilt between seasons): 2022–23
use a dated row plus undated rows beneath it, blank row as terminator; 2024
drops the position column and the blanks, and marks a new trade only by a
date reappearing in column A. Draft picks appear in three notations
("2023 1.05 (Ryan)", "2023 2nd (Bill's)", "Foley 2024 1.02") and all 102
parse.

**Commissioner ruling on names: `Zurek` = M. Zurek, `Andrew` = A. Zurek**
(also `Corey` = Abad, `Matt` = M. Zurek). This is the opposite of
`functions/groupmeParser.js`, which leaves an ambiguous Zurek unresolved on
purpose — that scans unconfirmed live chat, this reads a finished record.

Worth chasing later: the 2022 rows name specific rookie slots ("2022 1.01"),
which the price-ladder recovery can't reach for 2022+ because the rookie
scale went flat that year.

### Rookie draft history — recovered by fingerprint (Aug 30, 2026)
**The rookie draft began in 2017.** Corey Davis at 1.01 was the first rookie
pick in league history, so `rookieDraftHistory` (2017–2025) plus
`rookieDraft2026` is the COMPLETE record — there is nothing earlier to find,
and ladder-priced players in 2013–2016 are auction buys, not picks.

ESPN never recorded the rookie draft as its own event: there is one draft per
season in the export (228 rows = 19 rounds x 12) and the rookie picks hide
inside it, because a rookie taken in July is simply on the roster when the
August auction happens. `web/scripts/extract-rookie-history.mjs` recovers each
class from a three-part fingerprint. Re-run it (`--write`) after any ruling:

1. **A real NFL rookie that season**, checked against `data/nfl-rookie-seasons.csv`
   (nflverse's player table trimmed to espn_id → rookie_season, committed so the
   extraction stays re-runnable; 93.5% of draft rows join, the misses are D/ST
   and kickers). NOT "first time we've seen him" — that's wrong for anyone who
   spent a year in the NFL before the league rostered him.
2. **The price is the slot.** Rookie contracts were a sliding scale through
   2021 — **$12=1.01, $10=1.02, $8=1.03, $6=1.04, $4=1.05**, with $2 covering
   1.06–1.12 and $1 the whole second round. **From 2022 the scale went flat:
   $2 = any first-rounder, $1 = any second-rounder.** So slots are exact only
   for the top five of 2017–2021; everything else carries a round and a null
   slot, which is the honest answer rather than a guessed one.
3. **Kept, not bought.** $1 and $2 are also ordinary auction prices. From 2020
   ESPN flags the picks as keepers and that settles it. Before 2020 it flags
   the returning keepers but NOT the rookies, so position stands in: ESPN
   writes the keeper block first, the league entered its rookie class
   immediately after it, and the auction follows — so the picks sit in one
   run before the first live bid. Walking that run is what separates a
   second-rounder from a dollar flyer (Mahomes, $1, overall 188 of 228 in
   2017) and it settled two ties the prices couldn't: **Joe Mixon (2017,
   overall 134) and Tony Pollard (2019, overall 172) were auction buys**, so
   Haskins holds 2019's 1.05.

Commissioner rulings live in the script's `RULINGS` table — 2018 1.05 is
Ronald Jones (not John Kelly Jr.), 2020 1.05 is D'Andre Swift (not Darrynton
Evans), and 2018 1.03 was made but the owner dropped the player before the
auction, so the slot is recorded with no name.

**Still open** (see the review artifact / `--json` dump): 2017 came back 18 of
24 with no 1.05 at all — was year one a full two rounds? 2022 has thirteen at
$1 for twelve second-round slots; 2023 has thirteen at $2 for twelve firsts.
2018/2020/2021 land 1–2 short, which is just what a dropped rookie looks like.

### Trophy Room analytics built on it (Aug 26, 2026)
Eight new sections, all fed by the collections above. Services are unit-tested
(`npm test`); components live beside the existing `TrophyAnalytics`:
- `services/historyAnalytics.js` + `TrophyHistoryCharts.jsx` — **Rivalry
  Dominance** (12×12 head-to-head grid), **Schedule Luck** (real wins minus
  all-play expected wins), **Clutch Factor** (postseason PPG − regular PPG).
- `services/draftAnalytics.js` + `TrophyDraftCharts.jsx` — **Scoring Eras**
  (per-team PPG vs that season's league average, sparklines), **Where the
  Money Goes** (auction spend share by position), **Draft Return** (career
  points per auction dollar).
- `services/lineupOptimizer.js` + `TrophyLineupCharts.jsx` — **Bench Regret**
  and **Roster DNA** (2018+ only).
- `leagueRecords` now holds **23 computed cards** (16 game, 7 player), written
  by the import script with fixed `auto-*` ids so re-running replaces them.

Three things worth knowing before touching this code:
1. **`historyAggregates/{scoring,draft,lineups}` are precomputed on purpose.**
   Those three charts each need a join across all 36 draft/player-season docs
   (~1MB). The import script does the join once; the browser reads 3 small docs.
   Re-run the import after any change to that math.
2. **The optimal-lineup solver is greedy and that is exact here.** Slot
   eligibility forms a laminar family ({RB} ⊂ {RB,WR} ⊂ {RB,WR,TE} ⊂
   {QB,RB,WR,TE}), so most-restrictive-slot-first is optimal. The test suite
   proves it against brute force on 300 randomized rosters — keep that test.
   IR players are never candidates; required slots are read from what was
   actually started that week, since the lineup shape changed across eras.
3. **ESPN's `Winner` column disagrees with its own scores on 7 playoff rows**
   (bracket bookkeeping). Margin records derive W/L from the scores; streaks
   and the rivalry grid use ESPN's official verdict, which is what the
   standings were built from. Similarly, starter points sum ≠ `TeamScore` on
   211 team-weeks, so bench regret is measured entirely within the player
   lines, and only the "would this loss have flipped" check uses the official
   score.

Every record card names the best CURRENT member and notes the all-time mark in
its detail line when a departed one did better — the Trophy Room hides cards
whose holder has left, so a former member's record would otherwise erase the
whole card rather than read as history.

Team identity across eras: ESPN team ids are stable franchise slots. The
import joined ESPN FinalRank against the seeded `leagueHistory` standings
per season to name each slot's owner per year (former members: Eric, Jim,
Lukas, Kerry, Chad, Vaswani, Vince, Yuancie, Nick, James, DeMott…). 2008
owners were borrowed from each slot's 2009 owner (validated: slot 5 =
M. Zurek = known 2008 champion). The full mapping prints when the script runs.

## Project at a glance
- Web app (`web/`, Vite + React) + Cloud Functions (`functions/`), Firebase backend (Auth/Firestore/Messaging), Google Sign-In.
- Firebase project: **IFFL Auth** (id `iffl-auth`, sender `876749980452`). The archived `codered-2b3b4` project is dead — never reference it.
- **Deploy box — one clone, verified Oct 17, 2026:** `~/claude-agents/iffl-web-app`
  (home is `/Users/jaredtaylor`). **THREE** earlier paths in these notes were
  wrong, and each cost a session:
  `~/Documents/Claude/Projects/IFFL-App`,
  `~/Documents/Claude/Projects/IFFL/"iOS App"`, and — recorded here as
  verified from Aug 26 until Oct 17 — `~/claude-agents/apps/iffl-web-app`.
  **There is no `apps/` directory.** None of the three exists. There is
  also `~/Desktop/IFFL-backup-2026-08-16`, a dated snapshot — never deploy
  from it.
  **Don't trust this line; prove it.** It has now been wrong three times,
  and a `cd` to a missing directory is easy to miss because the NEXT command
  often still works — `firebase functions:list --project iffl-auth` reported
  the whole estate happily from the home directory, which is exactly how a
  stale path survives. One command finds the truth:
  `find ~ -maxdepth 6 -name firebase.json -not -path "*/node_modules/*"`.
  It also returns `reel-shelf` and two `agent-fixer-agent/work/*` copies —
  those are OTHER projects, not The Belt.
  **There is only ever one machine**, and it is a **MacBook Pro**
  (`Mac15,6`, M3 Pro) despite being *named* "Mac Pro" — not a Mac Pro
  desktop. Verified Sep 4, 2026: `ComputerName` = `Taylor Mac Pro`,
  `LocalHostName` = `Taylor-Mac-Pro-4`, `HostName` unset, Tailscale node
  `taylor-mac-pro`. An earlier note here claimed the hostname had changed
  to `taylor-pro-2`; it had not, and no system name on this laptop has ever
  been that. `taylor-pro-2` survives only in the name of the
  `archive/taylor-pro-2-local` git branch below.
- **`web/.env` is gitignored and always will be.** It holds the Firebase
  web config. A fresh clone therefore builds *successfully* and produces an
  app that cannot reach Firebase — a silent failure that reads like a
  broken deploy. Copy the file across by hand; template at
  `web/.env.example`, values from Console → Project settings → Your apps → Web.
- **`archive/taylor-pro-2-local` is a git BRANCH, not a folder** (it exists
  locally and on `origin`; there is no `archive/` directory to look in). It
  holds work that once existed on that laptop only: the parallel Supabase
  backend (`backend/` — migrations, seed scripts, `2026_IFFL_Master.xlsx`)
  and a second native app (`ios/IFFL/`, separate from the CodeRed target). Both are gitignored on
  the working branch; `ios/build` alone is 600MB.
- Branch protection on `main` — pushes are rejected, PRs required.
- Active development branch: `claude/insanity-league-ios-app-g73Jo`.

## Design system (`web/src/styles/theme.css`)
**Nothing scrolls sideways (Nov 25, 2026 — commissioner's ruling).** A box
that scrolls horizontally hides whatever is past its edge and says nothing
about it. Every row of things now FITS its box instead:
- **Card rows and chip rows wrap.** The phone carousels on the Dashboard
  (calendar, Team TDA, messages) are grids; `ChipScroller` keeps its name
  but wraps; Trophy Room banners wrap.
- **Tables become cards when narrow.** Wrap in `.stack-wrap`, add
  `.stack-table` and a `data-label` per `<td>`; under 700px of ITS OWN
  width (a container query, not a media query) each row is a card with the
  column names inline. A table that sorts by clicking headers must offer a
  `.stack-only` sort control in their place — History does.
- **Grids of fixed cells flex.** The rivalry grid, the season heat grid and
  the auction-spend chart share their row equally and scale their type with
  `cqw`, so twelve or nineteen columns fit a phone. The cost is small type
  (about 7px in the rivalry grid at 375px).
- **Desktop tables tighten.** Rosters and Players narrow their gutters and
  let a name take two lines when their pane is squeezed. `.alltime-table`'s
  `min-width: 860px` is what used to force the scroll; Players overrides it.
- **Three boxes still scroll, because the preview can't show them:** the
  POD awards table (`PodView`), and the Power Rankings table and Grade
  Sheet (`.tablewrap`). They need real data and a signed-in session to
  check, and the POD table's column widths are load-bearing for the
  spoiler bars. Fix them with eyes on them, not blind.
- **How to check:** in the preview, at 375 / 820 / 900 / 1280px, look for
  any element whose `scrollWidth` exceeds its `clientWidth` with
  `overflow-x: auto|scroll`. Don't add `overflowX: 'auto'` to make a
  layout problem go away.

Color tokens (hex → use): `beltBg #0A0D1A` (screens), `beltSurface #141827` (cards), `beltElevated #1E2235` (modals), `beltAccent #E63946` (CTAs/active), `beltGold #F4A261` (prices), `beltText #FFFFFF`, `beltSubtext #9EA8B8`.

## Hard-won lessons (read before touching these areas)

### Secrets must stay out of git
`.gitignore` covers `GoogleService-Info.plist`, `serviceAccountKey.json`, `*.pem`, `*.p8`, `*.p12`; `web/.gitignore` covers `web/.env`. If either credential file was previously committed, rotate the keys in Firebase / Google Cloud Console — git history still has them.

## V2 feature status (branch: `claude/insanity-league-ios-app-g73Jo`)

### Shipped (all committed + pushed)
- **FMK trade interest system** — Tinder swipe deck (right=Fuck, left=Kill, up=Marry), FMK-aware matching algorithm (bilateral F/M signals + ≤10% price parity), FMK summary + picker on player detail, league-wide FMK listener in AppState
- **Rosters** — horizontal chip team switcher, player row shows position only (not "WR · Jared"), NFL team row in player detail, Settings gear on every tab
- **League tab** — History tab (SeasonHistoryCard expand/collapse), off-season overlay on standings/scores when `isOffSeason = true`
- **Admin** — Jared-only gate (`email == "jaredrogtaylor@gmail.com"`, email check only — no isCommissioner dependency), Sync NFL Teams action, Seed League History action, Season Mode toggle
- **Settings page** — all users; profile (name read-only, ESPN team picker, nickname), appearance (logo icon presets), league prefs (default tab, show trade values, FMK privacy), sign out button, privacy policy link
- **Trade Portal** — full negotiate loop shipped: Accept/Decline/Counter buttons in TradeDetailView, CounterOfferView, counter-offer service (batch Firestore write), proposal notes, FMK → TradePreset pre-fills both sides of trade builder, chain history display, statusBadge with .countered case, Cloud Function (onTradeWrite, 2nd Gen Node 22) deployed to `iffl-auth` — push notifications live
- **Data model** — `FMKSignal`, `PlayerFMK`, `UserSettings`, `SeasonHistory`/`TeamFinish`, `nflTeam` on Player/DisplayAsset, `isOffSeason` on LeagueConfig, `beltWins` on FantasyTeam, `TradePreset`, `Trade.message`, `Trade.parentTradeId`, `TradeStatus.countered`
- **Privacy & legal** — `IFFLLegal.privacyPolicyURL` constant, consent notice on login screen, Privacy Policy link in Settings → About, policy hosted at `iffl-auth.web.app/privacy.html`
- **League history data** — ALL 17 seasons (2009–2025) seeded in `DataSeeder.historySeeds` including standings, records, notable trades. Run "Seed League History" from Admin > Database to push to Firestore.
- **Belt wins** — hardcoded in `DataModels.swift`: Jared 3, Bill 2, Ryan 2, Abad/Cantone/Faybik/M.Zurek/Wayne 1 each, others 0

### Pending / next session
- [x] **DEPLOY RESPONSIVE WEB APP** — ✅ DONE Aug 13, 2026. R1–R5 responsive redesign live at iffl-auth.web.app (desktop sidebar layout; phones unchanged). NOTE: repo path on Mac is `~/claude-agents/iffl-web-app` (verified Aug 26 — earlier notes had two wrong paths). Build warning about 500kB+ chunk is cosmetic (Firebase SDK size); code-splitting is a future nice-to-have.
- [x] **EMAIL AUTO-LINK ONBOARDING** — ✅ LIVE Aug 13, 2026. `claimTeam` callable matches verified Google email against `config/league.teamEmailMap` → auto-assigns team on first sign-in. All 11 member emails entered via web Admin → Teams → Auto-Link by Email. League onboarding = just share iffl-auth.web.app. NOTE: one legacy @icloud.com auth account exists (Sign in with Apple era) — can't be used on web; that member auto-links via their Gmail instead.
- [x] **TRADE PORTAL v2 + GROUPME NOTIFICATIONS** — ✅ SHIPPED & VERIFIED LIVE Aug 13, 2026 (web). Incoming-offer badges + Dashboard banners, offer notes, counter-offer loop w/ chain history, ESPN execution checklist (players swap in ESPN / picks app-only), GroupMe DMs on propose/accept/decline/counter/execute via onTradeWrite (GROUPME_TOKEN secret in Secret Manager; team→GroupMe mapping in `config/groupme`, managed from web Admin → GroupMe). Jared confirmed end-to-end GroupMe test successful.
- [x] **ROOKIE DRAFT ROOM** — ✅ BUILT Aug 29, 2026 (hidden until opened).
  New `Rookie Draft` tab (`#rookie`), visible to the league only when
  `config/rookieDraft.live == true`; the commissioner always sees it.
  Order rules live in `web/src/services/draftOrder.js` (28 tests): 1.01–1.04
  lottery among the bottom four, 1.05–1.08 first-round playoff losers by
  inverse finish, 1.09–1.12 those who advanced with the champion at 1.12;
  round two repeats. Before the order exists the page shows who holds which
  generic 1sts/2nds, which is how the league trades them all year.
  **Only the slot's owner can pick**, enforced in `firestore.rules` against
  the published `config/rookieDraft.slotOwners` map (doc id is the slot, so
  two people can't take the same pick and a made pick can't be rewritten) —
  republish the board after any pick trade or the database still believes
  the old owner. Commissioner panel lives in the room: enter the order,
  publish, open/close, undo a pick, and "Push N to rosters" at the end
  (reuses `seedRookieClass`; R1 $2, R2 $1 on the +$5×years curve).
- [ ] **Trade Portal UX review** — superseded by web Trade Portal v2 (above); iOS flow unchanged
- [ ] **Retire legacy `PlayerInterest` collection** — old star-flag interest system superseded by FMK; remove once FMK is fully adopted
- [ ] **Firestore security rules** — add composite indexes for `playerFMK` (userId, assetId) and `leagueHistory` (year desc)
- [ ] **Honor `showTradeValues`** — toggle saved in UserSettings but not yet used to hide/show price columns in Rosters/Market
- [ ] **Cap threshold support** — data model and UI need to support a minimum cap floor in addition to the $300 cap ceiling. No minimum currently but coming. `LeagueConfig` will need a `capFloor` field. NOTE (Aug 2026): $200 = auction budget (THE planning number pre-draft); $300 = post-draft roster cap CEILING, not a budget. Constants in web/src/data/staticData.js.

## Backlog

### Customization
- [ ] **Custom app icon selector** — allow each user to choose their app icon from a set of presets (iOS alternate icons via `CFBundleAlternateIcons`). Add picker in Settings > Appearance.
- [ ] **ACCENT COLOR PICKER** — user picks their team color; entire app re-skins (cards, badges, tab bar glow, CTAs). Store in `UserSettings.accentColorName`.
- [ ] **Team banner image** — user uploads/picks a custom photo shown behind their team card on Dashboard. Store in Firebase Storage.
- [ ] **Custom team nickname** — displayed everywhere in the app instead of last name. Already in UserSettings model (`displayNickname`), just needs to propagate to all views.
- [ ] **Dark mode intensity** — pure black / current navy / charcoal slider in Settings > Appearance.
- [ ] **Dashboard layout + reorder** — toggle grid vs list for team cards; drag-to-reorder dashboard sections (My Team, Calendar, Trades, Messages, etc.).
- [ ] **Stat columns** — user chooses which columns appear on their roster view (salary, contract years, position, NFL team, etc.).
- [ ] **Trade card style** — compact vs expanded view in trades list.
- [ ] **FMK CARD ANIMATIONS** — let user pick swipe animation style: Tinder snap, fade, or spin-out. Add picker in Settings > Appearance.
- [ ] **TEAM COLOR THEME** — user picks primary color; app fully re-skins to that color across all surfaces, badges, and tab highlights.
- [ ] **DYNAMIC DASHBOARD WALLPAPER** — team's current record/rank generates a live gradient on the My Team card (winning = green glow, losing = red). Needs live ESPN scores integration (see below).
- [ ] **TROPHY CASE SCREEN** — personal stats page: career W-L record, championships, playoff record, total trades, best/worst seasons, belt wins as belt icons. Data source: `leagueHistory` Firestore collection (all 17 seasons seeded). Historical ESPN data + trade history 2022-2025 uploaded to session context.
- [ ] **Player card art (FMK)** — pull NFL headshots or generate pixel/illustrated art per player for the FMK swipe deck. Start with headshots from a public NFL image API; stretch goal: AI-generated art.
- [ ] **Text size preference** — small / medium / large font scale saved in UserSettings.

### Dashboard
- [ ] **IN-SEASON CHART** — when `isOffSeason == false`: previous week high scores across league, rolling avg points per game, top scorer at each position (QB/RB/WR/TE — no DST). Use Swift Charts (iOS 16+, no extra dependency). Data pulled from ESPN public API.
- [ ] **OFF-SEASON CHART** — when `isOffSeason == true`: historical season summary data — W-L trend over career, championship timeline, playoff appearances. Source: `leagueHistory` Firestore collection.
- [ ] **LIVE SCORES** — when `isOffSeason == false`, fetch live ESPN scores via their free public API (no key required) and show current week matchup score on Dashboard My Team card.

### POD / Content
- [ ] **Supplemental workbook integration** — during the weekly POD (the league's podcast/show), Jared shares Google Sheets workbooks live: "true record" (record adjusted for schedule luck), a standings/scoreboard sheet, and others as they come up episode to episode. Want these to also live on the website instead of staying POD-only, so members can check them anytime. Open questions before scoping:
  - Which sheets are the *recurring* ones (worth a permanent spot in the app) vs. one-off POD visuals that don't need to persist?
  - Live pull from Google Sheets (Sheets API — needs a service account + the sheet shared with it, updates automatically whenever Jared edits) vs. a manual import/sync into Firestore (more control, but someone has to trigger it each week)?
  - Where does it live in the app — a new section, folded into the existing League/History tabs, or something else?
  - Does "true record" already have an agreed formula, or does that need to be nailed down first (same kind of truth-up S0 did for scoring rules)?

### Infrastructure
- [ ] **Fastlane release automation** — one command (`fastlane beta`) to increment build number, archive, and upload to TestFlight. `fastlane/` folder already in `.gitignore`.
- [ ] **Merge open branches** — `claude/repo-cleanup-and-security` and `claude/claude-md-init` into main once build is confirmed working on device.
- [ ] **Rotate serviceAccountKey.json** — old key was committed to git history; rotate in Google Cloud Console.

### ESPN trade auto-import (webhook — needs one-time secret + Make.com wiring)
Trades that happen directly in ESPN (never proposed in this app) used to require manually re-entering them via Admin → Trades → Record External Trade. As of Aug 2026 there's a webhook (`exports.ingestEspnTrade` in `functions/index.js`) that the existing Gmail-scraper Make.com scenario can POST parsed trade emails to, and it applies them automatically.

**One-time setup on the Mac:**
```bash
# Generate a secret and set it (needed once; never in git)
openssl rand -hex 32
firebase functions:secrets:set TRADE_INGEST_SECRET
firebase deploy --only functions
```
Then in the Make.com scenario, add a final HTTP module: `POST https://us-central1-iffl-auth.cloudfunctions.net/ingestEspnTrade`, header `X-Ingest-Secret: <the secret above>`, JSON body:
```json
{
  "sourceId": "<Gmail message id — anything stable and unique per email>",
  "tradeDate": "2026-08-14T18:32:00Z",
  "moves": [
    { "player": "Justin Jefferson", "fromEspnTeam": "bill pony club", "toEspnTeam": "Shoot the Moon: IV" },
    { "player": "Patrick Mahomes",  "fromEspnTeam": "Shoot the Moon: IV", "toEspnTeam": "bill pony club" }
  ],
  "rawText": "optional — the raw email text, kept for audit only"
}
```
One `moves` entry per player that changed teams (`fromEspnTeam`/`toEspnTeam` are ESPN's own team names — the function resolves them against the p17 identity map in `functions/tradeIngest.js`, which must be kept in sync with `web/src/data/staticData.js`'s `espnName` fields if the league ever renames a team). Response is always 200 with `{ok:true, status: "applied"|"needs_review"|"duplicate"}` (or `ok:false` for a malformed request / bad secret) — Make can just log it.

### GroupMe trade signals (rewritten Aug 31, 2026 — the webhook is gone)
**Superseded design — read this, not the git history.** There was once an
`ingestGroupMeMessage` webhook and a `confirmPendingTrade` callable that
Make.com POSTed to. **Neither exists.** The GroupMe path is now a poller and
nothing else:

`exports.pollGroupMeTrades` (every 10 minutes) reads the league's trade
group directly, parses with `functions/groupmeParser.js`, and writes each
clean parse to `groupmeTradeSignals/{messageId}` with `status:
"unreviewed"`. No webhook, no relay, no `X-Ingest-Secret` for this path.
The commissioner reviews the queue in **Admin → Trade Signals**, which
calls `fs.setTradeSignalStatus`.

**GroupMe-sourced trades still never auto-apply**, which is the whole
point. GroupMe is free-text human chat, and real league history includes a
fake-out negotiation (numbers, a "YES," then "I BACKED OUT") that a keyword
scanner would have applied to live rosters. Because nothing auto-applies,
the net is deliberately WIDE (corrected Nov 21, 2026 — this note used to
describe an "official"-only trigger the code never had): `classifyTradeSignal`
flags a message on the 🚨 emoji, a trade keyword, a pick token, an "X gets
Y" phrase naming a real team, or "for"/"+" beside a team. A bare 🚨 also
pulls in the same sender's follow-ups within 180 seconds. Banter that trips
it costs one dismissal in the queue; a missed trade costs more.

Team names resolve through `TEAMS` and `OWNER_FIRST_NAME` in
`functions/groupmeParser.js` — extend those as nicknames appear. **An ambiguous "Zurek" is deliberately left
unresolved here**, which is the opposite of the trade-workbook converter,
where the commissioner has ruled that a bare Zurek is Matt. Different
because this scans unconfirmed live chat and that reads a finished record.

**Cadence still matters, for a narrower reason** (corrected Nov 21, 2026):
pollGroupMeTrades (10 min) should lead pollEspnGmail (15 min).
`processEspnTrade` in `functions/index.js` no longer holds an ESPN trade
for a MISSING GroupMe signal, or for picks — a clean email applies, and a
pick becomes its own review item. It holds only when the two sources
DISAGREE on teams (`teamMismatch` / `extraTeams`), and that can only be
caught if the signal landed first. `tradeReconcile.js` still computes all
four rules; the caller acts on two. Don't retune either poller in isolation.

### The league feed (config/ifflFeed) — Jason's export
`exports.pollIfflFeed` (every 5 minutes) fetches `meta.json`, and only when
`last_changed_at` has advanced does it pull `league.json`, diff it against
Firestore and record the delta. **Report-only by default.** Applying is
armed per domain via `config/ifflFeed.armed = {players, picks, trades}`,
and even armed it refuses if the report contains problems.

Manage it from **Admin → Feed**: last run, last summary, apply errors, and
the three arm toggles. The rules allow the commissioner to write ONLY the
`armed` key on that document — the poller's cursor lives there too, and
rewinding it would re-import the whole league.

`history.json` (every ownership change, price change and auction, all
timestamped) is published by Jason but **never fetched**. It is the
untapped source for pre-2022 trade history. Feed URL lives in Secret
Manager and must never reach a browser — the unguessable path is the only
lock on it.

Assessment and open decisions: the "Jason's Feed, Assessed" artifact. The
unresolved blocker is whose contract math is the league's — ours (+$5 ×
years kept, waiver $2) vs his ($0-escalation, +$2 surcharge, daily FA
auctions). Every cap figure depends on it.

## V2 Scratchpad — Features Under Design

### 🏆 Belt Winner Icons on Team Cards
**Concept:** Each team card in the Dashboard grid shows mini belt icons below the team name — one icon per league championship won. Teams with zero belts show nothing extra.

**Mockup:**
```
┌──────────┐   ┌──────────┐   ┌──────────┐
│          │   │          │   │          │
│  [logo]  │   │  [logo]  │   │  [logo]  │
│          │   │          │   │          │
│  Jared   │   │   Ryan   │   │  Dugan   │
│  🏆🏆🏆  │   │    🏆    │   │          │
└──────────┘   └──────────┘   └──────────┘
```
- Icon: `crown.fill` SF Symbol in `beltGold` (#F4A261), ~12pt
- One icon per belt won, displayed as a horizontal row
- Fixed reserved space below team name so card height stays consistent

**Open questions before building:**
1. **Data source** — where does belt history live? Not in current data model. Options: hardcode in `DataModels.swift` alongside `fantasyTeams`, or add a `beltWinners` collection to Firestore.
2. **Belt icon** — `crown.fill` SF Symbol, `trophy.fill`, or a custom belt image asset you upload?
3. **Which belt** — league championship only, or is there a specific "title belt" concept (wrestling-style)?

---

### 🔄 Trade Portal — Needs Review
Current state: trade proposal builder works (select own assets + opponent assets, send). Pending + completed list in Market > Trades tab. Fixed post-V2: tapping "Propose Trade for X" on any player detail now auto-navigates to the builder with that player pre-selected.

**Still needed:**
- Push notification to receiving team when a trade is proposed (Cloud Function + FCM)
- Accept/decline flow review on device — confirm it feels intuitive
- Trade history context (assets traded, teams, date) — confirm sufficient

---

### 💬 Messaging — Needs Review
Current state: league messages shown as a horizontal scroll carousel on the Dashboard.

**Questions to answer during review:**
- Is the carousel the right pattern or should messages get their own tab/section?
- Who can send messages — commissioner only, or all managers?
- Should messages support replies/threads, or is broadcast-only fine?
- Missing: unread badge count?

---

## User context
- User is not a developer by trade. Explain git operations and Xcode steps with full paths and exact commands.
- User's repo also contains an unrelated Auto Show Notifier project on a separate branch — keep work scoped to The Belt.
