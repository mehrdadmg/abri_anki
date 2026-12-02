import { db, resetDb } from '../db/db'
import { addNote, createDeck } from '../db/repo'
import { deckStats } from './stats'

const T = (d: number, h: number) => new Date(2026, 11, d, h)

beforeEach(resetDb)

test('deckStats counts card states, today and tomorrow', async () => {
  const deck = await createDeck('W')
  const ids: string[] = []
  for (let i = 0; i < 4; i++) {
    const n = await addNote(deck.id, { german: `w${i}`, persian: 'p', russian: 'r', example: 'e' }, T(1, 12).getTime() + i)
    ids.push((await db.cards.where('noteId').equals(n.id).filter((c) => c.side === 'forward').first())!.id)
  }
  await db.cards.update(ids[1], { state: 1, due: T(2, 10).getTime() })
  await db.cards.update(ids[2], { state: 2, scheduledDays: 5, due: T(9, 12).getTime() })
  await db.cards.update(ids[3], { state: 2, scheduledDays: 30, due: T(3, 11).getTime() })
  for (const [i, id] of ids.slice(0, 2).entries()) {
    await db.reviewLogs.add({ id: `l${i}`, cardId: id, deckId: deck.id, noteId: 'n', rating: 3, stateBefore: 0, reviewedAt: T(2, 9).getTime(), scheduledDays: 0 })
  }
  expect(await deckStats(deck, T(2, 10))).toEqual({ total: 4, new: 1, learning: 1, young: 1, mature: 1, reviewedToday: 2, dueTomorrow: 1 })
})
