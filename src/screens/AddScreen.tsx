import { useEffect, useState } from 'react'
import { addNote, createDeck, findNotesByGerman } from '../db/repo'
import type { NoteFields } from '../db/types'
import { useDecks } from '../hooks'
import DeckSelect from './DeckSelect'
import ImportPanel from './ImportPanel'
import NoteEditor from './NoteEditor'

const EMPTY: NoteFields = { german: '', persian: '', russian: '', example: '' }

export default function AddScreen() {
  const [tab, setTab] = useState<'single' | 'import'>('single')
  return (
    <>
      <h1>Add</h1>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'single'} onClick={() => setTab('single')}>
          Single entry
        </button>
        <button role="tab" aria-selected={tab === 'import'} onClick={() => setTab('import')}>
          Bulk import
        </button>
      </div>
      {tab === 'single' ? <SingleNoteForm /> : <ImportPanel />}
    </>
  )
}

function SingleNoteForm() {
  const decks = useDecks()
  const [deckId, setDeckId] = useState('')
  const [fields, setFields] = useState<NoteFields>(EMPTY)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (decks?.length && !decks.some((d) => d.id === deckId)) setDeckId(decks[0].id)
  }, [decks, deckId])

  if (!decks) return null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fields.german.trim()) return
    let target = deckId
    if (!decks.length) target = (await createDeck('Default')).id
    if ((await findNotesByGerman(target, [fields.german])).size) {
      setMessage({ kind: 'error', text: `"${fields.german.trim()}" is already in this deck.` })
      return
    }
    await addNote(target, fields)
    setMessage({ kind: 'ok', text: `Added "${fields.german.trim()}".` })
    setFields(EMPTY)
  }

  return (
    <form onSubmit={submit}>
      {decks.length ? (
        <DeckSelect decks={decks} value={deckId} onChange={setDeckId} />
      ) : (
        <p className="muted small">No decks yet — a deck called "Default" will be created.</p>
      )}
      <NoteEditor value={fields} onChange={(v) => { setFields(v); setMessage(null) }} />
      {message && <p className={message.kind === 'error' ? 'error' : 'muted'}>{message.text}</p>}
      <button className="btn-primary" type="submit" disabled={!fields.german.trim()}>
        Add entry
      </button>
    </form>
  )
}
