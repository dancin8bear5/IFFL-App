// SeasonRules — "Rules & Reminders": the rules that PASSED for this season.
//
// Lived on the Dashboard's right-hand column until Dec 29, 2026, when that
// column was removed; it is a section of the Archive page now. Open
// proposals and the Propose button stayed on the Dashboard (its `ruleRow`).
// Renders nothing when the area is switched off.
import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { SectionHeader } from './shared'
import RulesOverlay, { categoryMeta } from './RulesView'

export default function SeasonRules() {
  const { rules, activeSeason, areaEnabled } = useApp()
  const [showRules, setShowRules] = useState(false)
  if (areaEnabled && !areaEnabled('rules')) return null
  const seasonRules = (rules ?? []).filter((r) => r.status === 'passed' && r.decidedSeason === activeSeason)

  return (
    <div>
      <SectionHeader title="📜 Rules & Reminders" actionLabel="All rules ›" onAction={() => setShowRules(true)} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
        {seasonRules.length === 0 && (
          <button className="iff-card" onClick={() => setShowRules(true)}
            style={{ padding: '13px 16px', textAlign: 'left', width: '100%', fontSize: 12.5, color: 'var(--iff-subtext)' }}>
            No new rules passed for {activeSeason}. Open the full rulebook ›
          </button>
        )}
        {seasonRules.map((r) => {
          const meta = categoryMeta(r.category)
          return (
            <button
              key={r.id}
              className="iff-card"
              onClick={() => setShowRules(true)}
              style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '13px 16px', textAlign: 'left', width: '100%', borderLeft: '3px solid var(--iff-green)' }}
            >
              <span style={{ fontSize: 17, lineHeight: 1.2 }}>📌</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 9, fontWeight: 700, color: meta.color, background: `${meta.color}22`, padding: '2px 6px', borderRadius: 5 }}>
                    {meta.glyph} {r.category ?? 'Misc'}
                  </span>
                  <span style={{ fontSize: 13.5, fontWeight: 700 }}>{r.title}</span>
                </span>
                <span style={{ display: 'block', fontSize: 11, color: 'var(--iff-subtext)', marginTop: 4, lineHeight: 1.45 }}>
                  {r.summary ?? r.details ?? ''}
                </span>
                {(r.changes ?? []).length > 0 && (
                  <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {r.changes.map((c, i) => (
                      <span key={i} className="tnum" style={{ fontSize: 10, background: 'var(--iff-elevated)', padding: '2px 7px', borderRadius: 5, color: 'var(--iff-subtext)' }}>
                        {c.rule}: <span style={{ textDecoration: 'line-through' }}>{c.currentValue || '—'}</span>{' → '}
                        <strong style={{ color: 'var(--iff-green)' }}>{c.newValue}</strong>
                      </span>
                    ))}
                  </span>
                )}
                <span style={{ display: 'block', fontSize: 9.5, color: 'var(--iff-subtext)', marginTop: 5 }}>
                  NEW FOR {activeSeason} · passed {activeSeason}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      {showRules && <RulesOverlay onClose={() => setShowRules(false)} />}
    </div>
  )
}
