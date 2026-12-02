import type { Deck } from '../db/types'

export const NEW_DECK = '__new__'

export default function DeckSelect({
  decks,
  value,
  onChange,
  allowNew,
  label = 'Deck',
}: {
  decks: Deck[]
  value: string
  onChange(id: string): void
  allowNew?: boolean
  label?: string
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {decks.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
        {allowNew && <option value={NEW_DECK}>New deck…</option>}
      </select>
    </label>
  )
}
