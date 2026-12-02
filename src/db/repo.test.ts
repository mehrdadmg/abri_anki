import { db, resetDb } from './db'
import {
  addNote,
  createDeck,
  deleteDeck,
  findNotesByGerman,
  getAppSettings,
  importRows,
  updateDeckSettings,
} from './repo'
import { DEFAULT_APP_SETTINGS } from './types'

const zange = { german: ' die Zange ', persian: 'انبردست', russian: 'клещи', example: 'Die Zange hängt.' }
const kran = { german: 'der Kran', persian: 'جرثقیل', russian: 'кран', example: 'Der Kran hebt.' }

beforeEach(resetDb)

test('addNote trims fields and creates two new cards', async () => {
  const deck = await createDeck('W')
  const now = 1_700_000_000_000
  const note = await addNote(deck.id, zange, now)
  expect(note.german).toBe('die Zange')
  const cards = await db.cards.where('noteId').equals(note.id).toArray()
  expect(cards.map((c) => c.side).sort()).toEqual(['forward', 'reverse'])
  for (const c of cards) {
    expect(c.state).toBe(0)
    expect(c.due).toBe(now)
    expect(c.deckId).toBe(deck.id)
  }
})

test('importRows adds and updates, keeping card ids of updated notes', async () => {
  const deck = await createDeck('W')
  const existing = await addNote(deck.id, zange, 1000)
  const cardIdsBefore = (await db.cards.where('noteId').equals(existing.id).primaryKeys()).sort()
  const result = await importRows(
    deck.id,
    [{ fields: { ...zange, persian: 'گاز انبر' }, updateNoteId: existing.id }, { fields: kran }],
    2000,
  )
  expect(result).toEqual({ added: 1, updated: 1 })
  expect((await db.notes.get(existing.id))!.persian).toBe('گاز انبر')
  expect((await db.cards.where('noteId').equals(existing.id).primaryKeys()).sort()).toEqual(cardIdsBefore)
  const kranNote = (await db.notes.where('deckId').equals(deck.id).toArray()).find((n) => n.german === 'der Kran')!
  expect(kranNote.createdAt).toBeGreaterThan(existing.createdAt)
  expect(await db.cards.count()).toBe(4)
})

test('findNotesByGerman matches trimmed german within the deck only', async () => {
  const a = await createDeck('A')
  const b = await createDeck('B')
  const n = await addNote(a.id, zange)
  await addNote(b.id, kran)
  const map = await findNotesByGerman(a.id, ['die Zange ', 'der Kran', 'nope'])
  expect([...map.entries()]).toEqual([['die Zange', n.id]])
})

test('deleteDeck cascades to notes, cards and logs', async () => {
  const deck = await createDeck('W')
  const note = await addNote(deck.id, zange)
  const card = (await db.cards.toArray())[0]
  await db.reviewLogs.add({
    id: 'l1', cardId: card.id, deckId: deck.id, noteId: note.id, rating: 3, stateBefore: 0, reviewedAt: 1, scheduledDays: 0,
  })
  await deleteDeck(deck.id)
  expect(await db.decks.count()).toBe(0)
  expect(await db.notes.count()).toBe(0)
  expect(await db.cards.count()).toBe(0)
  expect(await db.reviewLogs.count()).toBe(0)
})

test('updateDeckSettings rejects turning both meanings off', async () => {
  const deck = await createDeck('W')
  await expect(updateDeckSettings(deck.id, { showPersian: false, showRussian: false })).rejects.toThrow()
  await updateDeckSettings(deck.id, { showRussian: false, newPerDay: 5 })
  const saved = await db.decks.get(deck.id)
  expect(saved!.settings).toMatchObject({ showPersian: true, showRussian: false, newPerDay: 5 })
})

test('getAppSettings returns defaults when empty', async () => {
  expect(await getAppSettings()).toEqual(DEFAULT_APP_SETTINGS)
})
