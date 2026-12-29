import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { isChunkLoadError, shouldReload, recoverFromStaleChunk, RELOAD_KEY } from './chunkReload.js'

const fakeWin = (stored = {}, { blockWrites = false } = {}) => {
  const w = {
    reloads: 0,
    sessionStorage: {
      getItem: (k) => stored[k] ?? null,
      setItem: (k, v) => { if (blockWrites) throw new Error('blocked'); stored[k] = v },
    },
    location: { reload: () => { w.reloads += 1 } },
  }
  return w
}

test('recognises each browser\'s missing-file error', () => {
  assert.ok(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/AdminView-abc.js')))
  assert.ok(isChunkLoadError(new TypeError('Importing a module script failed.')))
  assert.ok(isChunkLoadError(new TypeError('error loading dynamically imported module')))
  assert.ok(isChunkLoadError(new Error("Expected a JavaScript module script but the server responded with a MIME type of \"text/html\"")))
})

test('an ordinary crash is not a missing file', () => {
  assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')")), false)
  assert.equal(isChunkLoadError(null), false)
})

test('reloads once, then not again inside the gap', () => {
  assert.equal(shouldReload(null, 1_000_000), true)
  assert.equal(shouldReload('garbage', 1_000_000), true)
  assert.equal(shouldReload(String(1_000_000 - 5_000), 1_000_000), false)
  assert.equal(shouldReload(String(1_000_000 - 120_000), 1_000_000), true)
})

test('a stale file reloads the page and stamps the time', () => {
  const store = {}
  const w = fakeWin(store)
  assert.equal(recoverFromStaleChunk(new TypeError('Failed to fetch dynamically imported module'), w), true)
  assert.equal(w.reloads, 1)
  assert.ok(Number(store[RELOAD_KEY]) > 0)
  // Straight after the reload the file is STILL missing: show the error, don't loop.
  assert.equal(recoverFromStaleChunk(new TypeError('Failed to fetch dynamically imported module'), w), false)
  assert.equal(w.reloads, 1)
})

test('no reload for a real crash, or when the stamp cannot be saved', () => {
  const w = fakeWin()
  assert.equal(recoverFromStaleChunk(new Error('boom'), w), false)
  const blocked = fakeWin({}, { blockWrites: true })
  assert.equal(recoverFromStaleChunk(new TypeError('Importing a module script failed.'), blocked), false)
  assert.equal(w.reloads + blocked.reloads, 0)
})

test('every lazily loaded screen goes through lazyRetry', () => {
  const dir = new URL('../views/', import.meta.url)
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.jsx'))) {
    const src = readFileSync(new URL(f, dir), 'utf8')
    assert.equal(/[^A-Za-z]lazy\(\s*\(\)\s*=>\s*import\(/.test(src), false, `${f} uses bare lazy()`)
  }
})
