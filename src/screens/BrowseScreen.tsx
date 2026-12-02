import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { db } from '../db/db'
import { deleteNote, findNotesByGerman, resetCard, updateNote } from '../db/repo'
import type { CardRow, Note, NoteFields } from '../db/types'
import { useDecks } from '../hooks'
import NoteEditor from './NoteEditor'

const LIMIT = 200
const STATE_LABEL = ['New', 'Learning', 'Review', 'Relearning']

export default function BrowseScreen() {
  const decks = useDecks()
  const notes = useLiveQuery(() => db.notes.toArray(), [])
  const [query, setQuery] = useState('')
  const [deckId, setDeckId] = useState('')
  const [selected, setSelected] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!notes) return []
    const q = query.trim().toLowerCase()
    return notes
      .filter((n) => !deckId || n.deckId === deckId)
      .filter((n) => !q || [n.german, n.persian, n.russian, n.example].some((f) => f.toLowerCase().includes(q)))
      .sort((a, b) => a.createdAt - b.createdAt)
  }, [notes, query, deckId])

  if (!decks || !notes) return null
  const selectedNote = selected ? notes.find((n) => n.id === selected) : undefined
  if (selectedNote) return <NoteDetail key={selectedNote.id} note={selectedNote} onClose={() => setSelected(null)} />

  const deckName = new Map(decks.map((d) => [d.id, d.name]))
  return (
    <>
      <h1>Browse</h1>
      <div className="row" style={{ marginBottom: '1rem' }}>
        <input
          className="grow"
          type="search"
          aria-label="Search"
          placeholder="Search German, Persian, Russian or example"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select aria-label="Deck filter" value={deckId} onChange={(e) => setDeckId(e.target.value)} style={{ width: 'auto' }}>
          <option value="">All decks</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>
      <p className="muted small">
        {filtered.length > LIMIT ? `Showing the first ${LIMIT} of ${filtered.length}` : `${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'}`}
      </p>
      <div className="note-list">
        {filtered.slice(0, LIMIT).map((n) => (
          <button key={n.id} className="note-item" onClick={() => setSelected(n.id)}>
            <span lang="de">{n.german}</span>
            <span className="muted small" lang="fa" dir="rtl">
              {n.persian}
            </span>
            {!deckId && decks.length > 1 && <span className="muted small">{deckName.get(n.deckId)}</span>}
          </button>
        ))}
      </div>
    </>
  )
}

function NoteDetail({ note, onClose }: { note: Note; onClose(): void }) {
  const [fields, setFields] = useState<NoteFields>({ german: note.german, persian: note.persian, russian: note.russian, example: note.example })
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const cards = useLiveQuery(() => db.cards.where('noteId').equals(note.id).toArray(), [note.id])

  const save = async () => {
    if (!fields.german.trim()) return setMessage({ kind: 'error', text: 'German text is required.' })
    const existing = (await findNotesByGerman(note.deckId, [fields.german])).get(fields.german.trim())
    if (existing && existing !== note.id) return setMessage({ kind: 'error', text: 'Another entry in this deck already has this German text.' })
    await updateNote(note.id, fields)
    setMessage({ kind: 'ok', text: 'Saved.' })
  }

  const describe = (c: CardRow) =>
    c.state === 0 ? 'New' : `${STATE_LABEL[c.state]} · due ${new Date(c.due).toLocaleDateString(undefined, { dateStyle: 'medium' })}`

  return (
    <>
      <p>
        <button className="btn-small" onClick={onClose}>
          ← Back to list
        </button>
      </p>
      <h1 lang="de">{note.german}</h1>
      <div className="panel">
        <NoteEditor value={fields} onChange={(v) => { setFields(v); setMessage(null) }} />
        {message && <p className={message.kind === 'error' ? 'error' : 'muted'}>{message.text}</p>}
        <div className="row">
          <button className="btn-primary" onClick={save}>
            Save
          </button>
          <button className="btn-danger" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        </div>
      </div>
      <div className="panel">
        <h2 style={{ marginTop: 0 }}>Cards</h2>
        <div className="card-states">
          {[...(cards ?? [])]
            .sort((a, b) => (a.side === b.side ? 0 : a.side === 'forward' ? -1 : 1))
            .map((c) => (
              <div key={c.id} className="row">
                <span className="grow">
                  <strong>{c.side === 'forward' ? 'German → meaning' : 'Meaning → German'}:</strong> {describe(c)}
                </span>
                <button className="btn-small" onClick={() => resetCard(c.id)} disabled={c.state === 0}>
                  Reset
                </button>
              </div>
            ))}
        </div>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Delete entry?"
        message={`"${note.german}" and its review history will be deleted.`}
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await deleteNote(note.id)
          onClose()
        }}
      />
    </>
  )
}
