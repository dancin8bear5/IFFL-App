// championshipProjection — a projected score for a title game, from the
// season's own player lines.
//
// Built for the 2026 final (Dec 29, 2026). Deliberately simple enough to say
// in one sentence on the card: a player's projection is HALF his season
// average and HALF his last five games, counting only games he played.
//
// "Played" means a non-zero line. The weekly scrape writes 0 for a bye, an
// injury and a benched-on-IR week alike, and averaging those in would mark a
// star down for his bye. The cost: a real zero (a shut-out D/ST) is dropped
// too, which flatters defences by a fraction of a point.
//
// Pure functions only — the generator script and the tests both import this.
import { optimalLineup } from './lineupOptimizer.js'

export const RECENT_GAMES = 5
/** The modern lineup, in the order the card lists it. */
export const TITLE_SLOTS = ['QB', 'RB', 'RB', 'WR', 'WR', 'TE', 'FLEX', 'OP', 'D/ST']

const round1 = (n) => Math.round(n * 10) / 10
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length

/**
 * @param weekly - a player's points week by week, oldest first (0 = didn't play)
 * @returns null when he has not played, else { proj, games, seasonAvg, recentAvg }
 */
export function playerProjection(weekly) {
  const played = (weekly ?? []).map(Number).filter((v) => Number.isFinite(v) && v !== 0)
  if (played.length === 0) return null
  const seasonAvg = mean(played)
  const recentAvg = mean(played.slice(-RECENT_GAMES))
  return {
    proj: round1((seasonAvg + recentAvg) / 2),
    games: played.length,
    seasonAvg: round1(seasonAvg),
    recentAvg: round1(recentAvg),
  }
}

/**
 * The best nine a roster can field, by projection. IR never starts.
 *
 * @param roster - [{ player, position, proTeam, slot, weekly: number[] }]
 * @returns { total, starters: [{ slot, player, position, proTeam, proj, games }] }
 */
export function projectLineup(roster, slots = TITLE_SLOTS) {
  const pool = (roster ?? [])
    .filter((p) => p && p.slot !== 'IR')
    .map((p) => ({ ...p, projection: playerProjection(p.weekly) }))
    .filter((p) => p.projection)
    .map((p) => ({ ...p, points: p.projection.proj }))

  const { picks } = optimalLineup(slots, pool.map((p) => ({ position: p.position, points: p.points, player: p })))
  // optimalLineup fills the narrowest slot first; put the card back in lineup order.
  const left = [...picks]
  const starters = []
  for (const slot of slots) {
    const i = left.findIndex((p) => p.slot === slot)
    if (i === -1) continue
    const [pick] = left.splice(i, 1)
    const p = pick.player
    starters.push({
      slot, player: p.player, position: p.position, proTeam: p.proTeam ?? '',
      proj: p.projection.proj, games: p.projection.games,
    })
  }
  return { total: round1(starters.reduce((s, p) => s + p.proj, 0)), starters }
}

/** Standard normal CDF (Abramowitz–Stegun 7.1.26; good to ~1e-7). */
export function normalCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2)
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
    * Math.exp(-(z * z) / 2)
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2
}

/** Population standard deviation of a team's weekly scores. */
export function spread(scores) {
  const xs = (scores ?? []).map(Number).filter(Number.isFinite)
  if (xs.length < 2) return 0
  const m = mean(xs)
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)))
}

/**
 * Who is favoured, by how much, and how often that holds.
 *
 * The margin includes the seeding bonus, because the bonus is on the board
 * before kickoff. The chance treats each team's week as a bell curve as wide
 * as its own season has been.
 *
 * @param a, b - { teamName, total, bonus, weeklyScores }
 * @returns { favorite, underdog, margin, winPct, pickEm }
 */
export function impliedFavorite(a, b) {
  const aLine = a.total + (a.bonus ?? 0)
  const bLine = b.total + (b.bonus ?? 0)
  const diff = aLine - bLine
  const sd = Math.sqrt(spread(a.weeklyScores) ** 2 + spread(b.weeklyScores) ** 2)
  const pA = sd > 0 ? normalCdf(diff / sd) : diff > 0 ? 1 : diff < 0 ? 0 : 0.5
  const aFav = diff >= 0
  return {
    favorite: aFav ? a.teamName : b.teamName,
    underdog: aFav ? b.teamName : a.teamName,
    margin: round1(Math.abs(diff)),
    winPct: Math.round((aFav ? pA : 1 - pA) * 100),
    pickEm: Math.abs(diff) < 0.05,
  }
}
