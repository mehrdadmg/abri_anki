import { newCardRow } from '../study/fsrsMap'
import { db } from './db'
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_DECK_SETTINGS,
  type AppSettings,
  type CardRow,
  type Deck,
  type DeckSettings,
  type Note,
  type NoteFields,
} from './types'

const uuid = () => crypto.randomUUID()

function cleanFields(f: NoteFields): NoteFields {
  return { german: f.german.trim(), persian: f.persian.trim(), russian: f.russian.trim(), example: f.example.trim() }
}

function cardsFor(note: Note, now: number): CardRow[] {
  return (['forward', 'reverse'] as const).map((side) =>
    newCardRow({ id: uuid(), noteId: note.id, deckId: note.deckId, side }, now),
  )
}

export async function createDeck(name: string): Promise<Deck> {
  const deck: Deck = { id: uuid(), name: name.trim(), createdAt: Date.now(), settings: { ...DEFAULT_DECK_SETTINGS } }
  await db.decks.add(deck)
  return deck
}

export async function renameDeck(id: string, name: string): Promise<void> {
  await db.decks.update(id, { name: name.trim() })
}

export async function updateDeckSettings(id: string, patch: Partial<DeckSettings>): Promise<void> {
  await db.transaction('rw', db.decks, async () => {
    const deck = await db.decks.get(id)
    if (!deck) throw new Error('Deck not found')
    const settings = { ...deck.settings, ...patch }
    if (!settings.showPersian && !settings.showRussian) {
      throw new Error('At least one meaning (Persian or Russian) must stay visible')
    }
    await db.decks.update(id, { settings })
  })
}

export async function deleteDeck(id: string): Promise<void> {
  await db.transaction('rw', [db.decks, db.notes, db.cards, db.reviewLogs], async () => {
    await db.reviewLogs.where('deckId').equals(id).delete()
    await db.cards.where('deckId').equals(id).delete()
    await db.notes.where('deckId').equals(id).delete()
    await db.decks.delete(id)
  })
}

export async function addNote(deckId: string, fields: NoteFields, now = Date.now()): Promise<Note> {
  const note: Note = { id: uuid(), deckId, ...cleanFields(fields), createdAt: now, updatedAt: now }
  await db.transaction('rw', db.notes, db.cards, async () => {
    await db.notes.add(note)
    await db.cards.bulkAdd(cardsFor(note, now))
  })
  return note
}

export async function importRows(
  deckId: string,
  rows: { fields: NoteFields; updateNoteId?: string }[],
  now = Date.now(),
): Promise<{ added: number; updated: number }> {
  let added = 0
  let updated = 0
  await db.transaction('rw', db.notes, db.cards, async () => {
    const newNotes: Note[] = []
    for (const [i, row] of rows.entries()) {
      const fields = cleanFields(row.fields)
      if (row.updateNoteId) {
        await db.notes.update(row.updateNoteId, { ...fields, updatedAt: now })
        updated++
      } else {
        newNotes.push({ id: uuid(), deckId, ...fields, createdAt: now + i, updatedAt: now })
      }
    }
    await db.notes.bulkAdd(newNotes)
    await db.cards.bulkAdd(newNotes.flatMap((n) => cardsFor(n, now)))
    added = newNotes.length
  })
  return { added, updated }
}

export async function updateNote(id: string, fields: NoteFields): Promise<void> {
  await db.notes.update(id, { ...cleanFields(fields), updatedAt: Date.now() })
}

export async function deleteNote(id: string): Promise<void> {
  await db.transaction('rw', [db.notes, db.cards, db.reviewLogs], async () => {
    const cardIds = await db.cards.where('noteId').equals(id).primaryKeys()
    await db.reviewLogs.where('cardId').anyOf(cardIds).delete()
    await db.cards.bulkDelete(cardIds)
    await db.notes.delete(id)
  })
}

export async function resetCard(cardId: string, now = Date.now()): Promise<void> {
  await db.transaction('rw', db.cards, async () => {
    const card = await db.cards.get(cardId)
    if (!card) return
    await db.cards.put(newCardRow({ id: card.id, noteId: card.noteId, deckId: card.deckId, side: card.side }, now))
  })
}

export async function findNotesByGerman(deckId: string, germans: string[]): Promise<Map<string, string>> {
  const wanted = [...new Set(germans.map((g) => g.trim()).filter(Boolean))]
  const keys = wanted.map((g) => [deckId, g] as [string, string])
  const notes = keys.length ? await db.notes.where('[deckId+german]').anyOf(keys).toArray() : []
  return new Map(notes.map((n) => [n.german, n.id]))
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

export async function getAppSettings(): Promise<AppSettings> {
  return { ...DEFAULT_APP_SETTINGS, ...((await getMeta<Partial<AppSettings>>('appSettings')) ?? {}) }
}

export async function saveAppSettings(patch: Partial<AppSettings>): Promise<void> {
  await setMeta('appSettings', { ...(await getAppSettings()), ...patch })
}

