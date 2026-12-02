import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { db } from '../db/db'
import { updateDeckSettings } from '../db/repo'
import { DEFAULT_DECK_SETTINGS, type DeckSettings, type Direction } from '../db/types'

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
  // Decks created before a setting existed get its default.
  const s = { ...DEFAULT_DECK_SETTINGS, ...deck.settings }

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
    <NumberField label={label} value={s[key]} onCommit={(n) => save({ [key]: n })} />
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
        {check('autoPlayAudio', 'Read the German word aloud automatically')}
        {check('autoPlayExample', 'Read the example aloud automatically')}
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Daily limits</h2>
        {number('newPerDay', 'New cards per day')}
        {number('reviewsPerDay', 'Maximum reviews per day')}
      </section>
    </>
  )
}

/** Keeps what the user types locally and saves on blur/Enter, so slow IndexedDB writes never fight the keystrokes. */
function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit(n: number): void }) {
  const [draft, setDraft] = useState(String(value))
  const focused = useRef(false)
  // Follow the stored value only when it changes and the user is not typing.
  useEffect(() => {
    if (!focused.current) setDraft(String(value))
  }, [value])

  const commit = () => {
    focused.current = false
    const n = Math.max(0, Math.min(9999, Math.floor(Number(draft) || 0)))
    setDraft(String(n))
    if (n !== value) onCommit(n)
  }

  return (
    <label className="field">
      <span>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={9999}
        value={draft}
        onFocus={() => (focused.current = true)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}
