import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'

// Every icon the page and the manifest point at has to be a real file.
//
// Hosting rewrites every unknown path to index.html, so a mistyped or
// renamed icon does not 404 — it returns the app's HTML with a 200. An
// iPhone asked to "Add to Home Screen" then gets HTML where it wanted a PNG
// and quietly falls back to whatever icon it cached last, which is how a
// retired design can outlive the file that replaced it.
const web = new URL('../../', import.meta.url)
const inPublic = (href) => new URL('public' + href.split('?')[0], web)

test('index.html icons exist in public/', async () => {
  const html = await readFile(new URL('index.html', web), 'utf8')
  const hrefs = [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]*href="([^"]+)"/g)].map((m) => m[1])
  assert.ok(hrefs.length >= 2, 'expected a favicon and an apple-touch-icon')
  for (const h of hrefs) await access(inPublic(h))
})

test('manifest icons exist in public/', async () => {
  const manifest = JSON.parse(await readFile(new URL('public/manifest.json', web), 'utf8'))
  assert.ok(manifest.icons.length >= 1)
  for (const i of manifest.icons) await access(inPublic(i.src))
})

test('the app is named IFFL wherever the home screen reads it', async () => {
  const manifest = JSON.parse(await readFile(new URL('public/manifest.json', web), 'utf8'))
  const html = await readFile(new URL('index.html', web), 'utf8')
  assert.equal(manifest.name, 'IFFL')
  assert.equal(manifest.short_name, 'IFFL')
  assert.match(html, /apple-mobile-web-app-title" content="IFFL"/)
})
