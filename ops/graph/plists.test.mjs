import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// launchd and `plutil -lint` both accept a "--" inside an XML comment. A strict
// XML parser does not — and the estate's Mac watcher reads these files with
// one. A plist it cannot parse is a job it cannot see: com.iffl.contractor-inbox
// ran unwatched and could not be registered until its comment was fixed.
const OPS = join(dirname(fileURLToPath(import.meta.url)), '..')

test('no launchd plist has a double hyphen inside an XML comment', () => {
  const plists = readdirSync(OPS).filter((f) => f.endsWith('.plist'))
  assert.ok(plists.length >= 3)
  for (const f of plists) {
    const comments = [...readFileSync(join(OPS, f), 'utf8').matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1])
    for (const c of comments) assert.doesNotMatch(c, /--/, `${f}: "--" inside a comment is invalid XML`)
  }
})
