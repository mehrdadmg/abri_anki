import { useEffect, useState } from 'react'
import { createDeck, findNotesByGerman, importRows } from '../db/repo'
import type { NoteFields } from '../db/types'
import { useDecks } from '../hooks'
import { parseImportText, type ParsedRow } from '../import/parse'
import DeckSelect, { NEW_DECK } from './DeckSelect'

type Dup = 'none' | 'deck' | 'paste'
interface PreviewRow extends ParsedRow {
  dup: Dup
  existingId?: string
  action: 'skip' | 'update'
}

const COLS: { key: keyof NoteFields; label: string; lang: string; dir: 'ltr' | 'rtl' }[] = [
  { key: 'german', label: 'German', lang: 'de', dir: 'ltr' },
  { key: 'persian', label: 'Persian', lang: 'fa', dir: 'rtl' },
  { key: 'russian', label: 'Russian', lang: 'ru', dir: 'ltr' },
  { key: 'example', label: 'Example', lang: 'de', dir: 'ltr' },
]

function revalidate(rows: PreviewRow[], existing: Map<string, string>): PreviewRow[] {
  const seen = new Set<string>()
  return rows.map((r) => {
    const german = r.german.trim()
    const base = { ...r, existingId: undefined as string | undefined }
    if (!german) return { ...base, status: 'invalid', error: r.error?.startsWith('Expected') ? r.error : 'German text is empty', dup: 'none' }
    const status = r.error?.startsWith('Expected') ? 'invalid' : 'ok'
    if (status === 'invalid') return { ...base, status, dup: 'none' }
    if (seen.has(german)) return { ...base, status, error: undefined, dup: 'paste' }
    seen.add(german)
    const existingId = existing.get(german)
    return { ...base, status, error: undefined, dup: existingId ? 'deck' : 'none', existingId }
  })
}

export default function ImportPanel() {
  const decks = useDecks()
  const [text, setText] = useState('')
  const [deckId, setDeckId] = useState('')
  const [newDeckName, setNewDeckName] = useState('')
  const [existing, setExisting] = useState<Map<string, string>>(new Map())
  const [rows, setRows] = useState<PreviewRow[] | null>(null)
  const [result, setResult] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (decks && !deckId) setDeckId(decks[0]?.id ?? NEW_DECK)
  }, [decks, deckId])

  const preview = async () => {
    setResult('')
    const parsed = parseImportText(text)
    const map = deckId && deckId !== NEW_DECK ? await findNotesByGerman(deckId, parsed.map((r) => r.german)) : new Map<string, string>()
    setExisting(map)
    setRows(revalidate(parsed.map((r) => ({ ...r, dup: 'none', action: 'skip' })), map))
  }

  const editCell = (i: number, key: keyof NoteFields, value: string) =>
    // Editing a row means the user is fixing it by hand, so a "wrong number of fields" error no longer applies.
    setRows((rs) => rs && revalidate(rs.map((r, j) => (j === i ? { ...r, [key]: value, error: undefined } : r)), existing))

  const setAction = (i: number, action: 'skip' | 'update') => setRows((rs) => rs && rs.map((r, j) => (j === i ? { ...r, action } : r)))

  const ok = rows?.filter((r) => r.status === 'ok' && r.dup === 'none').length ?? 0
  const dups = rows?.filter((r) => r.status === 'ok' && r.dup !== 'none').length ?? 0
  const invalid = rows?.filter((r) => r.status === 'invalid').length ?? 0
  const toUpdate = rows?.filter((r) => r.status === 'ok' && r.dup === 'deck' && r.action === 'update').length ?? 0
  const needsName = deckId === NEW_DECK && !newDeckName.trim()

  const doImport = async () => {
    if (!rows) return
    setBusy(true)
    try {
      const targetId = deckId === NEW_DECK ? (await createDeck(newDeckName)).id : deckId
      const items = rows
        .filter((r) => r.status === 'ok' && (r.dup === 'none' || (r.dup === 'deck' && r.action === 'update')))
        .map((r) => ({
          fields: { german: r.german, persian: r.persian, russian: r.russian, example: r.example },
          updateNoteId: r.dup === 'deck' ? r.existingId : undefined,
        }))
      const { added, updated } = await importRows(targetId, items)
      setResult(`Added ${added} · Updated ${updated} · Skipped ${dups - updated} · Invalid ${invalid}`)
      setDeckId(targetId)
      setNewDeckName('')
      setRows(null)
      setText('')
    } finally {
      setBusy(false)
    }
  }

  if (!decks) return null
  return (
    <>
      <p className="muted small">
        One entry per line: <code>"German";"back"</code>. The back is split into Persian, Russian and the example automatically. Lines with four
        fields (<code>"German";"Persian";"Russian";"Example"</code>) are taken as they are.
      </p>
      {result && <div className="banner ok">{result}</div>}
      <DeckSelect decks={decks} value={deckId} onChange={(id) => { setDeckId(id); setRows(null) }} allowNew label="Import into deck" />
      {deckId === NEW_DECK && (
        <label className="field">
          <span>New deck name</span>
          <input type="text" value={newDeckName} onChange={(e) => setNewDeckName(e.target.value)} />
        </label>
      )}
      <label className="field">
        <span>Text to import</span>
        <textarea value={text} onChange={(e) => { setText(e.target.value); setRows(null) }} spellCheck={false} />
      </label>
      <div className="row">
        <label className="btn">
          Choose file…
          <input
            type="file"
            accept=".txt,.csv,.tsv,text/plain"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (f) {
                setText(await f.text())
                setRows(null)
              }
              e.target.value = ''
            }}
          />
        </label>
        <button className="btn-primary" onClick={preview} disabled={!text.trim()}>
          Preview
        </button>
      </div>

      {rows && (
        <>
          <p style={{ marginTop: '1.25rem' }}>
            <strong>{`${ok} ok · ${dups} duplicates · ${invalid} invalid`}</strong>
          </p>
          <div className="table-wrap">
            <table className="preview">
              <thead>
                <tr>
                  <th>#</th>
                  {COLS.map((c) => (
                    <th key={c.key}>{c.label}</th>
                  ))}
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className={r.status === 'invalid' ? 'row-invalid' : r.dup !== 'none' ? 'row-duplicate' : ''}>
                    <td className="status muted">{r.line}</td>
                    {COLS.map((c) => (
                      <td key={c.key}>
                        <input
                          type="text"
                          lang={c.lang}
                          dir={c.dir}
                          aria-label={`${c.label}, line ${r.line}`}
                          value={r[c.key]}
                          onChange={(e) => editCell(i, c.key, e.target.value)}
                        />
                      </td>
                    ))}
                    <td className="status">
                      {r.status === 'invalid' ? (
                        <span className="error">{r.error}</span>
                      ) : r.dup === 'deck' ? (
                        <select value={r.action} onChange={(e) => setAction(i, e.target.value as 'skip' | 'update')} aria-label={`Duplicate action, line ${r.line}`}>
                          <option value="skip">Duplicate: skip</option>
                          <option value="update">Duplicate: update existing</option>
                        </select>
                      ) : r.dup === 'paste' ? (
                        <span className="muted">Repeated above: skip</span>
                      ) : (
                        <span>OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn-primary" onClick={doImport} disabled={busy || needsName || ok + toUpdate === 0}>
            Import {ok + toUpdate} {ok + toUpdate === 1 ? 'entry' : 'entries'}
          </button>
          {needsName && <p className="error small">Enter a name for the new deck.</p>}
        </>
      )}
    </>
  )
}
