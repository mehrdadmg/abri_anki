import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { updateDeckSettings } from '../db/repo'
import type { DeckSettings, Direction } from '../db/types'

const DIRECTIONS: { value: Direction; label: string; help: string }[] = [
  { value: 'de-to-meaning', label: 'German → meaning', help: 'See the German word, recall the meaning.' },
  { value: 'meaning-to-de', label: 'Meaning → German', help: 'See the meaning, recall the German word.' },
  { value: 'both', label: 'Both', help: 'Both cards; the two sides of one word never come on the same day.' },
]

export default function DeckSettingsScreen() {
  const { deckId = '' } = useParams()
  const deck = useLiveQuery(() => db.decks.get(deckId), [deckId])
  const [error, setError] = useState('')

  if (deck === undefined) return null
  const s = deck.settings

  const save = async (patch: Partial<DeckSettings>) => {
    try {
      setError('')
      await updateDeckSettings(deck.id, patch)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const check = (key: keyof DeckSettings, label: string, disabled = false) => (
    <label className="check">
      <input type="checkbox" checked={s[key] as boolean} disabled={disabled} onChange={(e) => save({ [key]: e.target.checked })} />
      {label}
    </label>
  )

  const number = (key: 'newPerDay' | 'reviewsPerDay', label: string) => (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={9999}
        value={s[key]}
        onChange={(e) => {
          const n = Math.max(0, Math.min(9999, Math.floor(Number(e.target.value) || 0)))
          save({ [key]: n })
        }}
      />
    </label>
  )

  return (
    <>
      <p>
        <Link to="/">← Decks</Link>
      </p>
      <h1>{deck.name} — settings</h1>
      <p className="muted small">Changes are saved automatically.</p>
      {error && <p className="error">{error}</p>}

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Card direction</h2>
        {DIRECTIONS.map((d) => (
          <label key={d.value} className="check">
            <input type="radio" name="direction" checked={s.direction === d.value} onChange={() => save({ direction: d.value })} />
            <span>
              {d.label} <span className="muted small">— {d.help}</span>
            </span>
          </label>
        ))}
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>What to show</h2>
        {check('showPersian', 'Persian meaning', s.showPersian && !s.showRussian)}
        {check('showRussian', 'Russian meaning', s.showRussian && !s.showPersian)}
        {check('showExample', 'Example sentence')}
        {check('exampleAsHint', 'Show the example on the front as a hint')}
        {check('autoPlayAudio', 'Read German aloud automatically')}
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Daily limits</h2>
        {number('newPerDay', 'New cards per day')}
        {number('reviewsPerDay', 'Maximum reviews per day')}
      </section>
    </>
  )
}
