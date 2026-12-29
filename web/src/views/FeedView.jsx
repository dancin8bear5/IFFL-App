// FeedView — the League Feed as its own page (#feed).
//
// The feed led the Dashboard's right-hand column until Dec 29, 2026, when
// that column was removed and the feed moved into the navigation. Same
// listener and the same split as before (services/leagueFeed.splitFeed):
// this page shows the last two weeks, and the latest week's game write-ups;
// everything older is on the Archive page.
//
// On a phone the Archive has no tab of its own — the bar is full — so the
// button at the top of this page is the way in.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import { useIsDesktop } from '../hooks/useBreakpoint'
import * as fs from '../services/firestoreService'
import { splitFeed } from '../services/leagueFeed'
import { FeedCard } from '../components/LeagueFeed'
import { LoadingList } from '../components/shared'

export default function FeedView({ onOpenArchive }) {
  const { activeSeason, isPreview } = useApp()
  const isDesktop = useIsDesktop()
  const [posts, setPosts] = useState(null)

  useEffect(() => {
    if (isPreview) {
      let gone = false
      import('../data/previewData').then((d) => { if (!gone) setPosts(d.previewFeed ?? []) })
      return () => { gone = true }
    }
    return fs.listenToLeagueFeed(activeSeason, setPosts, () => setPosts([]))
  }, [isPreview, activeSeason])

  const { recent, past } = useMemo(() => splitFeed(posts), [posts])

  const archiveBtn = (
    <button className="btn-outline" onClick={onOpenArchive} style={{ fontSize: 12, padding: '7px 14px', whiteSpace: 'nowrap' }}>
      🗄️ Archive
    </button>
  )

  const body = posts === null ? <LoadingList count={3} /> : (
    <>
      {recent.length === 0 ? (
        <div className="iff-card" style={{ padding: 20, maxWidth: 620 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Nothing new in the last two weeks</div>
          <div style={{ fontSize: 12, color: 'var(--iff-subtext)', marginTop: 6, lineHeight: 1.6 }}>
            Recaps, trade write-ups and league notices show here as they are published.
            {past.length > 0 ? ' Older posts are in the Archive.' : ''}
          </div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', maxWidth: 1040 }}>
          {recent.map((p) => <FeedCard key={p.id} post={p} />)}
        </div>
      )}
      {past.length > 0 && (
        <button onClick={onOpenArchive}
          style={{ marginTop: 14, fontSize: 12, fontWeight: 700, color: 'var(--iff-accent)', minHeight: 36 }}>
          {past.length} older post{past.length === 1 ? '' : 's'} in the Archive ›
        </button>
      )}
    </>
  )

  if (isDesktop) {
    return (
      <div>
        <div className="dash-hero-desktop">
          <h1>League Feed</h1>
          <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="season-chip">Last two weeks · {activeSeason}</span>
            {archiveBtn}
          </span>
        </div>
        {body}
      </div>
    )
  }

  return (
    <div>
      <div className="nav-bar">
        <div className="nav-side" />
        <div className="nav-title">League Feed</div>
        <div className="nav-side right">{archiveBtn}</div>
      </div>
      <div style={{ padding: '0 14px 16px' }}>{body}</div>
    </div>
  )
}
