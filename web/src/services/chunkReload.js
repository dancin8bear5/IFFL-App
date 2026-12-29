// A screen that fails to DOWNLOAD is not a screen that crashed.
//
// Every tab but the Dashboard is its own file, fetched the first time it is
// opened, and each deploy renames those files. A copy of the app that was
// opened before a deploy — the home-screen icon keeps one alive for days —
// still asks for the OLD names. Hosting answers any unknown path with
// index.html, so the browser is handed a web page where it expected code and
// the screen never arrives: Admin sat on "Loading admin…" forever from
// Settings and showed "hit a snag" from the sidebar, and "Try again" asked
// for the same missing file.
//
// The only cure is the new index.html, so reload — ONCE. The time guard is
// what stops a file that is really missing (or a phone that is offline) from
// reloading in a loop; after it, the error is shown as before.
import { lazy } from 'react'

export const RELOAD_KEY = 'iffl.chunkReloadAt'
export const RELOAD_GAP_MS = 60_000

/** True for the errors browsers raise when a code file can't be fetched or parsed. */
export function isChunkLoadError(err) {
  const msg = String(err?.message ?? err ?? '')
  return /dynamically imported module|importing a module script failed|module script|Failed to load module|Unable to preload|error loading dynamically/i.test(msg)
}

/** Pure: may we reload now, given when we last did? Unreadable → yes, once. */
export function shouldReload(lastAt, now, gap = RELOAD_GAP_MS) {
  const last = Number(lastAt)
  if (!Number.isFinite(last) || last <= 0) return true
  return now - last > gap
}

/** Reloads the page for a stale-file error. Returns true if it did. */
export function recoverFromStaleChunk(err, win = typeof window === 'undefined' ? null : window) {
  if (!win || !isChunkLoadError(err)) return false
  let last = null
  try { last = win.sessionStorage.getItem(RELOAD_KEY) } catch { /* private mode */ }
  const now = Date.now()
  if (!shouldReload(last, now)) return false
  // If the stamp can't be written there is nothing to stop a loop — don't start one.
  try { win.sessionStorage.setItem(RELOAD_KEY, String(now)) } catch { return false }
  win.location.reload()
  return true
}

/** React.lazy that reloads once when the file belongs to an older deploy. */
export function lazyRetry(factory) {
  return lazy(() =>
    factory().catch((err) => {
      // Never settle while the reload is under way, so nothing flashes an error.
      if (recoverFromStaleChunk(err)) return new Promise(() => {})
      throw err
    }),
  )
}
