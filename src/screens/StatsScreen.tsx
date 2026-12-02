import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { useDecks, useMinuteTick } from '../hooks'
import { deckStats } from '../study/stats'

export default function StatsScreen() {
  const decks = useDecks()
  const tick = useMinuteTick()
  const stats = useLiveQuery(
    async () => {
      if (!decks) return undefined
      await db.cards.count()
      await db.reviewLogs.count()
      return Promise.all(decks.map((d) => deckStats(d, new Date())))
    },
    [decks, tick],
  )
  if (!decks || !stats) return null
  return (
    <>
      <h1>Stats</h1>
      {decks.length === 0 && <p className="muted">No decks yet.</p>}
      {decks.map((d, i) => {
        const s = stats[i]
        const items: [string, number][] = [
          ['Cards', s.total],
          ['New', s.new],
          ['Learning', s.learning],
          ['Young', s.young],
          ['Mature', s.mature],
          ['Reviewed today', s.reviewedToday],
          ['Due tomorrow', s.dueTomorrow],
        ]
        return (
          <section key={d.id} className="panel">
            <h2 style={{ marginTop: 0 }}>{d.name}</h2>
            <div className="stats-grid">
              {items.map(([label, value]) => (
                <div key={label} className="stat">
                  <b>{value}</b>
                  <span className="muted small">{label}</span>
                </div>
              ))}
            </div>
            <p className="muted small" style={{ marginBottom: 0 }}>
              Counts include only the card directions this deck currently studies. Mature = interval of 21 days or more.
            </p>
          </section>
        )
      })}
    </>
  )
}
