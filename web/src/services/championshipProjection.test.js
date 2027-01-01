import test from 'node:test'
import assert from 'node:assert/strict'
import {
  playerProjection, projectLineup, normalCdf, spread, impliedFavorite, TITLE_SLOTS,
} from './championshipProjection.js'
import { championship2026 } from '../data/championship2026.js'
import { buildChampionship } from '../../scripts/generate-championship.mjs'
import { fantasyTeams } from '../data/staticData.js'

test('half season average, half last five — zeros are games not played', () => {
  // played: 10,20,10,20,10,20,30  season 17.14…, last five (10,20,10,20,30) 18
  const p = playerProjection([10, 0, 20, 10, 20, 0, 10, 20, 30])
  assert.equal(p.games, 7)
  assert.equal(p.seasonAvg, 17.1)
  assert.equal(p.recentAvg, 18)
  assert.equal(p.proj, 17.6)
})

test('a player who has not played has no projection', () => {
  assert.equal(playerProjection([0, 0, 0]), null)
  assert.equal(playerProjection([]), null)
  assert.equal(playerProjection(null), null)
})

const P = (player, position, pts, slot = 'BE') => ({ player, position, proTeam: 'X', slot, weekly: [pts] })

test('fields the best nine, in lineup order, and never starts IR', () => {
  const roster = [
    P('QB1', 'QB', 25), P('QB2', 'QB', 15), P('QB3', 'QB', 30, 'IR'),
    P('RB1', 'RB', 18), P('RB2', 'RB', 14), P('RB3', 'RB', 12),
    P('WR1', 'WR', 20), P('WR2', 'WR', 16), P('WR3', 'WR', 13),
    P('TE1', 'TE', 9), P('DEF', 'D/ST', 7), P('NOPE', 'WR', 0),
  ]
  const { total, starters } = projectLineup(roster)
  assert.deepEqual(starters.map((s) => s.slot), TITLE_SLOTS)
  assert.deepEqual(starters.map((s) => s.player),
    ['QB1', 'RB1', 'RB2', 'WR1', 'WR2', 'TE1', 'WR3', 'QB2', 'DEF'])
  assert.equal(total, 25 + 18 + 14 + 20 + 16 + 9 + 13 + 15 + 7)
  assert.ok(!starters.some((s) => s.player === 'QB3' || s.player === 'NOPE'))
})

test('normal curve and spread behave', () => {
  assert.ok(Math.abs(normalCdf(0) - 0.5) < 1e-6)
  assert.ok(Math.abs(normalCdf(1) - 0.841345) < 1e-4)
  assert.ok(Math.abs(normalCdf(-1) - 0.158655) < 1e-4)
  assert.equal(spread([10, 10, 10]), 0)
  assert.equal(spread([8, 12]), 2)
})

test('the favourite is the higher line once the seeding bonus is on the board', () => {
  const a = { teamName: 'A', total: 100, bonus: 0, weeklyScores: [90, 110] }
  const b = { teamName: 'B', total: 98, bonus: 5, weeklyScores: [90, 110] }
  const f = impliedFavorite(a, b)
  assert.equal(f.favorite, 'B')
  assert.equal(f.margin, 3)
  assert.ok(f.winPct > 50 && f.winPct < 100)
  assert.equal(impliedFavorite(a, { ...b, total: 100, bonus: 0 }).winPct, 50)
})

test('the bundled 2026 final is what the generator makes from the CSV today', () => {
  assert.deepEqual(championship2026, JSON.parse(JSON.stringify(buildChampionship())))
})

test('the 2026 final is Bill v Cantone, nine starters a side, totals add up', () => {
  const { teams, favorite } = championship2026
  assert.deepEqual(teams.map((t) => t.teamName), ['Bill', 'Cantone'])
  const names = new Set(fantasyTeams.map((t) => t.name))
  for (const t of teams) {
    assert.ok(names.has(t.teamName))
    assert.equal(t.starters.length, 9)
    assert.deepEqual(t.starters.map((s) => s.slot), TITLE_SLOTS)
    const sum = Math.round(t.starters.reduce((s, p) => s + p.proj, 0) * 10) / 10
    assert.equal(t.total, sum)
  }
  assert.ok(teams.some((t) => t.teamName === favorite.favorite))
})

test('a player ruled out is not in the lineup, and the card is told who', () => {
  const bill = championship2026.teams.find((t) => t.teamName === 'Bill')
  assert.deepEqual(bill.out, ['CeeDee Lamb'])
  assert.ok(!bill.starters.some((p) => p.player === 'CeeDee Lamb'))
  assert.equal(bill.starters.length, 9)
  assert.deepEqual(championship2026.teams.find((t) => t.teamName === 'Cantone').out, [])
})
