import Dexie, { type EntityTable } from 'dexie'
import type { CardRow, Deck, MetaRow, Note, ReviewLogRow } from './types'

export class AppDB extends Dexie {
  decks!: EntityTable<Deck, 'id'>
  notes!: EntityTable<Note, 'id'>
  cards!: EntityTable<CardRow, 'id'>
  reviewLogs!: EntityTable<ReviewLogRow, 'id'>
  meta!: EntityTable<MetaRow, 'key'>

  constructor() {
    super('my-anki')
    this.version(1).stores({
      decks: 'id',
      notes: 'id, deckId, [deckId+german]',
      cards: 'id, noteId, deckId, [deckId+due]',
      reviewLogs: 'id, cardId, deckId, reviewedAt',
      meta: 'key',
    })
  }
}

export const db = new AppDB()

export const allTables = () => [db.decks, db.notes, db.cards, db.reviewLogs, db.meta]

export async function resetDb(): Promise<void> {
  await db.transaction('rw', allTables(), async () => {
    await Promise.all(allTables().map((t) => t.clear()))
  })
}
