// generate-championship — the title game's projection, from the history CSV.
//
// The Dashboard's Playoffs section shows the final with a projected score for
// each side's starters. The numbers are computed HERE, by code, from the
// weekly player lines the Monday-night scrape writes — never typed in.
//
//   node scripts/generate-championship.mjs --write     (from web/)
//
// Without --write it prints what it would write. Re-run it after a new week
// is scraped; championshipProjection.test.js fails `npm test` if the bundled
// file and the CSV disagree.
//
// What it cannot know: the lineup each owner will actually set, and any
// roster move since the last scraped week. It fields the best nine by
// projection from the roster as of that week and says so on the card.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { fantasyTeams, SEEDING_BONUS_PER_WIN, REGULAR_SEASON_WEEKS } from '../src/data/staticData.js'
import { projectLineup, impliedFavorite } from '../src/services/championshipProjection.js'

export const SEASON = 2026
export const TITLE_WEEK = 17
export const FINALISTS = ['Bill', 'Cantone'] // higher seed first
// Players the commissioner has ruled OUT of the final (Dec 31, 2026). They
// are dropped from the roster before the best nine are picked, so the next
// best player takes the spot — the generator still chooses, nobody is typed
// in. The card names them in its footnote.
export const RULED_OUT = { Bill: ['CeeDee Lamb'] }

const CSV_PATH = fileURLToPath(new URL('../../data/iffl_fantasy_history_2008-2025.csv', import.meta.url))
export const OUT_PATH = fileURLToPath(new URL('../src/data/championship2026.js', import.meta.url))

/** Minimal CSV reader: quoted fields, doubled quotes, no embedded newlines needed. */
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean)
  const split = (line) => {
    const out = []; let cur = ''; let q = false
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false; else cur += c }
      else if (c === '"') q = true
      else if (c === ',') { out.push(cur); cur = '' }
      else cur += c
    }
    out.push(cur)
    return out
  }
  const head = split(lines[0])
  return lines.slice(1).map((l) => Object.fromEntries(split(l).map((v, i) => [head[i], v])))
}

export function buildChampionship(csvText = readFileSync(CSV_PATH, 'utf8')) {
  const rows = parseCsv(csvText).filter((r) => Number(r.Season) === SEASON)
  const teamWeeks = rows.filter((r) => r.RecordType === 'TeamWeek')
  const playerWeeks = rows.filter((r) => r.RecordType === 'PlayerWeek')
  const throughWeek = Math.max(...playerWeeks.map((r) => Number(r.Week)))

  // Every player's season, whoever rostered him that week.
  const season = new Map()
  for (const r of playerWeeks) {
    if (!season.has(r.PlayerId)) season.set(r.PlayerId, new Map())
    season.get(r.PlayerId).set(Number(r.Week), Number(r.WeeklyPoints) || 0)
  }
  const weeklyOf = (id) => [...season.get(id).entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)

  const sides = FINALISTS.map((teamName) => {
    const espnName = fantasyTeams.find((t) => t.name === teamName)?.espnName
    // Regular season only: a playoff TeamScore carries the seeding bonus, and
    // a playoff win is not part of the record the bonus is counted from.
    const mine = teamWeeks
      .filter((r) => r.TeamName === espnName && Number(r.Week) <= REGULAR_SEASON_WEEKS)
      .sort((a, b) => Number(a.Week) - Number(b.Week))
    if (!espnName || mine.length === 0) throw new Error(`no ${SEASON} team rows for ${teamName}`)
    const teamId = mine[0].TeamId
    const weeklyScores = mine.map((r) => Number(r.TeamScore))
    const wins = mine.filter((r) => Number(r.TeamScore) > Number(r.OpponentScore)).length
    const ties = mine.filter((r) => Number(r.TeamScore) === Number(r.OpponentScore)).length
    const roster = playerWeeks
      .filter((r) => r.TeamId === teamId && Number(r.Week) === throughWeek)
      .filter((r) => !(RULED_OUT[teamName] ?? []).includes(r.Player))
      .map((r) => ({ player: r.Player, position: r.Position, proTeam: r.ProTeam, slot: r.LineupSlot, weekly: weeklyOf(r.PlayerId) }))
    const { total, starters } = projectLineup(roster)
    // Only names that were really on the roster — a typo must not print a
    // phantom absence on the card.
    const out = (RULED_OUT[teamName] ?? []).filter((n) =>
      playerWeeks.some((r) => r.TeamId === teamId && Number(r.Week) === throughWeek && r.Player === n))
    return { teamName, wins, losses: mine.length - wins - ties, ties, total, starters, out, weeklyScores }
  })

  // The seeding bonus, same rule as services/playoffs.js: 5 a win, to the better record.
  const value = (t) => t.wins + t.ties * 0.5
  const gap = value(sides[0]) - value(sides[1])
  sides[0].bonus = gap > 0 ? gap * SEEDING_BONUS_PER_WIN : 0
  sides[1].bonus = gap < 0 ? -gap * SEEDING_BONUS_PER_WIN : 0

  const favorite = impliedFavorite(sides[0], sides[1])
  return {
    season: SEASON,
    week: TITLE_WEEK,
    throughWeek,
    teams: sides.map(({ weeklyScores, ...t }) => ({ ...t, line: Math.round((t.total + t.bonus) * 10) / 10 })),
    favorite,
  }
}

export const championshipModule = () =>
  `// GENERATED by web/scripts/generate-championship.mjs — do not edit by hand.\n`
  + `// The ${SEASON} final and its projection, computed from the history CSV.\n`
  + `export const championship2026 = ${JSON.stringify(buildChampionship(), null, 2)}\n`

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--write')) {
    writeFileSync(OUT_PATH, championshipModule())
    console.log(`wrote ${OUT_PATH}`)
  } else {
    process.stdout.write(championshipModule())
    console.error('\n(dry run — pass --write to update src/data/championship2026.js)')
  }
}
