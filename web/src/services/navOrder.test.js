// The nav's order and the tab INDEXES are two different things. Screens are
// looked up by index (setTab(10) is the Archive), so TABS may only grow at
// the end; NAV_ORDER is what a member sees.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('../views/TabLayout.jsx', import.meta.url), 'utf8')
const tabs = [...src.slice(src.indexOf('export const TABS'), src.indexOf('export const NAV_ORDER'))
  .matchAll(/slug: '([a-z-]+)'/g)].map((m) => m[1])
const order = [...src.slice(src.indexOf('export const NAV_ORDER'), src.indexOf('const navRank'))
  .matchAll(/'([a-z-]+)'/g)].map((m) => m[1])

test('tab indexes the screens depend on have not moved', () => {
  assert.equal(tabs[0], 'dashboard')
  assert.equal(tabs[3], 'trades')
  assert.equal(tabs[7], 'history')
  assert.equal(tabs[8], 'admin')
  assert.equal(tabs[10], 'archive')
  assert.equal(tabs[11], 'feed')
})

test('League Feed and Archive are in the nav, around League History', () => {
  assert.deepEqual(order.slice(order.indexOf('feed'), order.indexOf('archive') + 1), ['feed', 'history', 'archive'])
  assert.equal(order.at(-1), 'admin')
})

test('every slug in the nav order is a real tab', () => {
  for (const slug of order) assert.ok(tabs.includes(slug), slug)
})

test('each tab has a screen', () => {
  tabs.forEach((_, i) => assert.match(src, new RegExp(`activeTab === ${i} &&`), `tab ${i}`))
})
