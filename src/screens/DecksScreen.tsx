import { useState } from 'react'
import { Link } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog'
import { createDeck, deleteDeck, renameDeck } from '../db/repo'
import type { Deck } from '../db/types'
import { useBackupReminder, useDeckQueues, useDecks } from '../hooks'
import type { StudyQueue } from '../study/scheduler'

export default function DecksScreen() {
  const decks = useDecks()
  const queues = useDeckQueues(decks)
  const reminder = useBackupReminder()
  const [name, setName] = useState('')
  const [toDelete, setToDelete] = useState<Deck | null>(null)

  const create = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await createDeck(name)
    setName('')
  }

  if (!decks) return null
  return (
    <>
      <h1>Decks</h1>
      {reminder?.stale && (
        <div className="banner warn">
          No backup in the last 7 days. <Link to="/settings">Export a backup</Link>
        </div>
      )}
      {decks.length === 0 && <p className="muted">No decks yet. Create one below, then add cards.</p>}
      <div className="deck-list">
        {decks.map((d) => (
          <DeckRow key={d.id} deck={d} queue={queues?.get(d.id)} onDelete={() => setToDelete(d)} />
        ))}
      </div>
      <form className="row" onSubmit={create}>
        <input
          className="grow"
          type="text"
          aria-label="New deck"
          placeholder="New deck name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary" type="submit" disabled={!name.trim()}>
          Create
        </button>
      </form>
      <ConfirmDialog
        open={!!toDelete}
        title="Delete deck?"
        message={`"${toDelete?.name}" and all its cards and review history will be deleted. This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete) await deleteDeck(toDelete.id)
          setToDelete(null)
        }}
      />
    </>
  )
}

function DeckRow({ deck, queue, onDelete }: { deck: Deck; queue?: StudyQueue; onDelete(): void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(deck.name)
  const due = queue ? queue.counts.learning + queue.counts.review : 0
  const total = queue ? queue.cards.length : 0

  if (editing) {
    return (
      <form
        className="panel row"
        onSubmit={async (e) => {
          e.preventDefault()
          if (name.trim()) await renameDeck(deck.id, name)
          setEditing(false)
        }}
      >
        <input className="grow" type="text" aria-label="Deck name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <button className="btn-primary" type="submit">
          Save
        </button>
        <button type="button" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </form>
    )
  }

  return (
    <div className="panel deck">
      <div className="grow">
        <div className="deck-name">{deck.name}</div>
        <div className="counts">
          <span className={queue?.counts.new ? 'count-new' : ''}>{queue?.counts.new ?? 0} new</span> ·{' '}
          <span className={due ? 'count-review' : ''}>{due} due</span>
        </div>
      </div>
      <Link className={`btn ${total ? 'btn-primary' : ''}`} to={`/study/${deck.id}`}>
        Study
      </Link>
      <Link className="btn btn-icon" to={`/deck/${deck.id}/settings`} aria-label={`Settings for ${deck.name}`} title="Deck settings">
        ⚙
      </Link>
      <button className="btn-icon" onClick={() => setEditing(true)} aria-label={`Rename ${deck.name}`} title="Rename">
        ✎
      </button>
      <button className="btn-icon btn-danger" onClick={onDelete} aria-label={`Delete ${deck.name}`} title="Delete">
        🗑
      </button>
    </div>
  )
}
