// dashboardSections — WHAT the Dashboard is made of, and where each part
// sits by default.
//
// This list used to live inside DashboardView, next to the JSX, because
// every entry carried its own rendered node. The static half is here now so
// that Admin → Layout can list the sections — with real names — without
// importing the Dashboard, and so the order the league sees has one written
// source rather than being an artifact of where a block happened to be
// declared.
//
// DashboardView supplies the nodes by key; everything else about a section
// is declared here.
//
// ── The fields ───────────────────────────────────────────────
// `key`      matches the node key in DashboardView. Several keys are ALSO
//            Admin → Areas kill-switch keys (rules, parlay, ledger, history,
//            messages, odds, scoring, playoffs, feed) — same namespace on purpose.
// `label`    what the commissioner sees in Admin → Layout.
// `rail`     the DEFAULT column: true = the desktop right-hand rail.
// `railSafe` whether the section CAN live in the rail at all. The rail is a
//            fixed 270px column (300px past 1250px), so it holds tiles and
//            short cards and nothing else. A section without this flag can't
//            be moved there — otherwise the first thing the layout editor
//            offers you is a way to break the page. New sections are not
//            rail-safe unless they say so, so the failure direction is
//            "stays in the main column", never "silently squashed".
// `phases`   the season phases this section belongs to; absent = all of
//            them. This is a SCHEDULE, not a layout choice, which is why it
//            lives here and not in the stored layout.
// `lead`     phases in which this section floats to the top regardless of
//            order — during the playoffs the bracket is the reason people
//            opened the app.
//
// Order here is the default order. `config/league.dashboardLayout` can
// reorder and re-column it; see services/dashboardLayout.js.

export const DASHBOARD_SECTIONS = [
  // The calendar leads (Sep 29, 2026): it is the one block that is useful
  // in every phase and to every member, and it is three short tiles.
  // It LEADS in every phase (Dec 17, 2026), so it sits right under the page
  // title whatever Admin → Layout stored and ahead of the playoff bracket —
  // listed before `playoffs`, and the lead sort is stable.
  { key: 'calendar',  label: 'League calendar',        glyph: '🗓️', lead: ['preseason', 'regular', 'playoffs', 'dead', 'offseason'] },
  // Rule proposals + the Propose button, one row, right under the calendar
  // and above the playoff card (Dec 29, 2026). It LEADS in every phase for
  // the same reason the calendar does, and it is listed before `playoffs`.
  { key: 'ruleRow',   label: 'Rule proposals + Propose', glyph: '📜', lead: ['preseason', 'regular', 'playoffs', 'dead', 'offseason'] },
  { key: 'closed',    label: 'Rosters-frozen notice',  glyph: '🔒', phases: ['dead'] },
  // REMOVED (Dec 17, 2026) at the commissioner's request — the season
  // standings card is off the Dashboard. `StandingsReel` and its node in
  // DashboardView are still there; restoring it is re-adding this line and
  // flipping STANDINGS_ON_DASHBOARD in DashboardView:
  //   { key: 'standings', label: 'Standings',            glyph: '📋', phases: ['regular', 'playoffs'], lead: ['regular'] },
  // HIDDEN, NOT REMOVED (Sep 10, 2026). The Power Rankings chart and the
  // In-Season Scoring block are off the Dashboard while the Taylor Made
  // rankings take that slot. `powerChart`, `scoringSection` and the
  // components behind them are all still there and still wired to their
  // Admin → Areas kill switches — putting either back is re-adding its one
  // line to this list:
  //   { key: 'power',   label: 'Power rankings chart', glyph: '📉' },
  //   { key: 'scoring', label: 'In-season scoring',    glyph: '📈', phases: ['regular', 'playoffs'] },
  // REMOVED (Sep 29, 2026) — the live scoreboard is off the Dashboard.
  // `LiveScoreboard`, the `pollEspnScores` function and the `liveScores`
  // visibility mode are all still wired; restoring it is re-adding this
  // line and its node in DashboardView:
  //   { key: 'live',    label: 'Live scoreboard',      glyph: '📡', phases: ['regular', 'playoffs'] },
  // Gated on weeks PLAYED as well as phase — nothing playoff-shaped shows
  // until every regular-season week is in. See services/playoffs.js.
  { key: 'playoffs',  label: 'Playoff bracket',        glyph: '🏆', phases: ['regular', 'playoffs'], lead: ['playoffs'] },
  { key: 'tda',       label: 'Team TDA',               glyph: '💰' },
  { key: 'messages',  label: 'League messages',        glyph: '💬' },
  // Recaps, trade write-ups, record alerts and calendar notices, written
  // and published by Cloud Functions the moment their data lands
  // (functions/leagueFeed.js). Every phase: trades happen all year. Leads
  // the RAIL since Nov 25, 2026 — it is the one thing on the page that is
  // new every week, and the rail is where the league's reading lives. Shows
  // the last two weeks; older posts are on the archive page.
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. League Feed is its own page in the nav (#feed).
  //   { key: 'feed',      label: 'League Feed',            glyph: '📰', rail: true, railSafe: true },
  // The two long reads of the preseason. Each shows here for its first two
  // weeks only, then moves to the archive (services/archive.js) — so in
  // season these two entries usually render nothing.
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. Power Rankings is read from the Archive.
  //   { key: 'rankings',  label: 'Power Rankings',         glyph: '📊', rail: true, railSafe: true },
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. Championship Odds is read from the Archive.
  //   { key: 'odds',      label: 'Championship odds',      glyph: '🎰', rail: true, railSafe: true, phases: ['preseason', 'regular'] },
  // Appears once anything has been replaced or is more than two weeks old —
  // see services/archive.js. Until then the tile would lead to an empty page.
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. Archive is in the left nav.
  //   { key: 'archive',   label: 'Article archive',        glyph: '🗄️', rail: true, railSafe: true },
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. Passed rules live on the Archive page; proposals are `ruleRow`.
  //   { key: 'rules',     label: 'Rules & reminders',      glyph: '📜', rail: true, railSafe: true },
  { key: 'offers',    label: 'Incoming trade offers',  glyph: '✉️' },
  // HIDDEN, NOT REMOVED (Sep 26, 2026) — off the Dashboard pending a rework.
  // The card, the overlay, Admin → Parlay and its Areas kill switch are all
  // still wired; restoring it is re-adding this line and its node in
  // DashboardView:
  //   { key: 'parlay',  label: 'Low Points Parlay',    glyph: '🎯', phases: ['regular'] },
  { key: 'team',      label: 'My Team card',           glyph: '🏈' },
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. League History is in the nav; Trophy Room is a button on it.
  //   { key: 'history',   label: 'History & Trophy tiles', glyph: '📚', rail: true, railSafe: true },
  // REMOVED (Dec 29, 2026) — the Dashboard's right-hand column is gone. Dropped at the commissioner's request; matches are on the Trades tab.
  //   { key: 'match',     label: 'Trade match banner',     glyph: '⇄',  rail: true, railSafe: true },
  // REMOVED (Sep 28, 2026) — duplicated the Team TDA strip, which shows the
  // same twelve teams and links to the same rosters. Its belts moved onto
  // the TDA tiles. Restoring it is re-adding this line and its node:
  //   { key: 'teams',   label: 'All teams grid',       glyph: '👥' },
  { key: 'trades',    label: 'Recent trades',          glyph: '🤝' },
  { key: 'ledger',    label: 'Transaction log',        glyph: '🧾' },
]

export const SECTION_KEYS = DASHBOARD_SECTIONS.map((s) => s.key)

export const sectionByKey = Object.fromEntries(
  DASHBOARD_SECTIONS.map((s) => [s.key, s]),
)
