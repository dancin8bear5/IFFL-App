// The weekly scrape refused playoff weeks because ESPN's scoreboard includes
// the seeding bonus and the clubhouse page does not. These are the numbers
// from the log of Dec 29, 2026.
import test from 'node:test'
import assert from 'node:assert/strict'
import { seedingBonusOf, buildWeek } from '../../scripts/scrape-espn-week.mjs'

test('the real weeks 15 and 16 gaps are seeding bonuses', () => {
  assert.equal(seedingBonusOf(15, 110.42, 135.42), 25) // Bill
  assert.equal(seedingBonusOf(15, 131.02, 151.02), 20) // Cantone
  assert.equal(seedingBonusOf(15, 122.26, 127.26), 5)  // Jared
  assert.equal(seedingBonusOf(15, 106.8, 116.8), 10)   // A. Zurek
  assert.equal(seedingBonusOf(16, 124.5, 144.5), 20)
  assert.equal(seedingBonusOf(16, 96.44, 111.44), 15)
})

test('matching totals are no bonus, in any week', () => {
  assert.equal(seedingBonusOf(3, 101.5, 101.5), 0)
  assert.equal(seedingBonusOf(16, 101.5, 101.51), 0)
})

test('a gap is still an error when a bonus cannot explain it', () => {
  assert.equal(seedingBonusOf(14, 110.42, 135.42), null) // regular season: never
  assert.equal(seedingBonusOf(15, 110.42, 117.9), null)  // not a multiple of 5
  assert.equal(seedingBonusOf(15, 135.42, 110.42), null) // scoreboard LOWER
  assert.equal(seedingBonusOf(15, 100, 180), null)       // more than 14 wins' worth
  assert.equal(seedingBonusOf(15, 100, 102.5), 2.5)      // a tie is half a win
})

// A twelve-team week small enough to read: every team starts nine players
// worth 10 each (90), and team 1's scoreboard line carries +25.
const ref = { proCase: new Map(), dstId: new Map(), nameId: new Map() }
const page = (id, week) => ({
  teamId: id, team: `Team ${id}`, week, totals: [{ pts: '90' }],
  rows: Array.from({ length: 9 }, (_, i) => ({ slot: 'QB', player: `Player${id}x${i} DAL QB`, score: '10', espnId: `${id}-${i}`, status: 'Final' })),
})
const week = (w, board1) => {
  const pages = Array.from({ length: 12 }, (_, i) => page(i + 1, w))
  const games = [1, 3, 5, 7, 9, 11].map((a) => [
    { team: `Team ${a}`, score: a === 1 ? board1 : 90 }, { team: `Team ${a + 1}`, score: 90 },
  ])
  return buildWeek(w, pages, games, ref)
}

test('a playoff week with a bonus is accepted and scored officially', () => {
  const b = week(15, 115)
  assert.deepEqual(b.errors, [])
  assert.equal(b.bonuses.length, 1)
  const t1 = b.teamRows.find((t) => t.teamId === 1), t2 = b.teamRows.find((t) => t.teamId === 2)
  assert.equal(t1.score, 115); assert.equal(t1.result, 'W'); assert.equal(t1.margin, 25)
  assert.equal(t2.score, 90); assert.equal(t2.oppScore, 115); assert.equal(t2.result, 'L')
})

test('the same gap in the regular season is refused', () => {
  const b = week(14, 115)
  assert.equal(b.errors.length, 1)
  assert.match(b.errors[0], /clubhouse 90 vs scoreboard 115/)
})
