import { db, resetDb } from '../db/db'
import { addNote, createDeck, updateDeckSettings } from '../db/repo'
import type { Deck, DeckSettings } from '../db/types'
import { formatInterval, studyDayStart } from './day'
import { answerCard, buildQueue, previewIntervals, undoAnswer } from './scheduler'

const T = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m)
const MIN = 60_000

async function seed(n: number, settings?: Partial<DeckSettings>, at = T(1, 12)): Promise<Deck> {
  const deck = await createDeck('W')
  if (settings) await updateDeckSettings(deck.id, settings)
  for (let i = 0; i < n; i++) {
    await addNote(deck.id, { german: `w${i}`, persian: 'p', russian: 'r', example: 'e' }, at.getTime() + i)
  }
  return (await db.decks.get(deck.id))!
}

const noteOf = async (german: string) => (await db.notes.filter((n) => n.german === german).first())!
const forwardOf = async (german: string) =>
  (await db.cards.where('noteId').equals((await noteOf(german)).id).filter((c) => c.side === 'forward').first())!

beforeEach(resetDb)

test('studyDayStart rolls over at 04:00 local', () => {
  expect(studyDayStart(T(2, 3, 59))).toEqual(T(1, 4))
  expect(studyDayStart(T(2, 4))).toEqual(T(2, 4))
})

test('formatInterval', () => {
  expect(formatInterval(30_000)).toBe('<1m')
  expect(formatInterval(MIN)).toBe('1m')
  expect(formatInterval(3 * 3600_000)).toBe('3h')
  expect(formatInterval(4 * 86400_000)).toBe('4d')
  expect(formatInterval(45 * 86400_000)).toBe('1.5mo')
  expect(formatInterval(400 * 86400_000)).toBe('1.1y')
})

test('new cards are limited by newPerDay and forward-only by default', async () => {
  const deck = await seed(30)
  const q = await buildQueue(deck, T(2, 10))
  expect(q.counts.new).toBe(20)
  expect(q.cards.every((c) => c.side === 'forward')).toBe(true)
})

test("new limit counts today's answers", async () => {
  const deck = await seed(30)
  const now = T(2, 10)
  const q = await buildQueue(deck, now)
  for (const c of q.cards.slice(0, 5)) await answerCard(c.id, 3, now)
  const q2 = await buildQueue(deck, now)
  expect(q2.counts.new).toBe(15)
})

test('switching an studied deck to both directions does not flood new cards', async () => {
  const deck = await seed(30)
  await db.cards.filter((c) => c.side === 'forward').modify({ state: 2, due: T(3, 12).getTime(), scheduledDays: 2 })
  await updateDeckSettings(deck.id, { direction: 'both' })
  const q = await buildQueue((await db.decks.get(deck.id))!, T(2, 10))
  expect(q.counts.new).toBe(20)
  expect(q.counts.review).toBe(0)
  expect(q.cards.every((c) => c.side === 'reverse')).toBe(true)
})

test('siblings are not shown on the same day', async () => {
  const deck = await seed(3, { direction: 'both' })
  const now = T(2, 10)
  const q = await buildQueue(deck, now)
  expect(q.cards).toHaveLength(3)
  expect(new Set(q.cards.map((c) => c.noteId)).size).toBe(3)
  const first = q.cards[0]
  expect(first.side).toBe('forward')
  await answerCard(first.id, 4, now)
  const q2 = await buildQueue(deck, now)
  expect(q2.cards.some((c) => c.noteId === first.noteId)).toBe(false)
  const q3 = await buildQueue(deck, T(3, 10))
  expect(q3.cards.some((c) => c.noteId === first.noteId && c.side === 'reverse')).toBe(true)
})

test('limits reset after the 04:00 rollover', async () => {
  const deck = await seed(5, { newPerDay: 2 })
  const now = T(2, 10)
  for (const c of (await buildQueue(deck, now)).cards) await answerCard(c.id, 4, now)
  expect((await buildQueue(deck, now)).counts.new).toBe(0)
  expect((await buildQueue(deck, T(3, 4, 1))).counts.new).toBe(2)
})

test('reviews are limited by reviewsPerDay', async () => {
  const deck = await seed(5, { reviewsPerDay: 3 })
  await db.cards.filter((c) => c.side === 'forward').modify({ state: 2, due: T(2, 8).getTime(), scheduledDays: 3 })
  const q = await buildQueue(deck, T(2, 10))
  expect(q.counts.review).toBe(3)
  expect(q.counts.new).toBe(0)
})

test('queue order: learning, then reviews, then new', async () => {
  const deck = await seed(3)
  const now = T(2, 10)
  await db.cards.update((await forwardOf('w0')).id, { state: 1, due: now.getTime() - MIN })
  await db.cards.update((await forwardOf('w1')).id, { state: 2, due: T(2, 9).getTime(), scheduledDays: 3 })
  const q = await buildQueue(deck, now)
  expect(q.cards.map((c) => c.noteId)).toEqual([(await noteOf('w0')).id, (await noteOf('w1')).id, (await noteOf('w2')).id])
  expect(q.counts).toEqual({ new: 1, learning: 1, review: 1 })
})

test('learning cards are shown up to 20 minutes ahead', async () => {
  const deck = await seed(1)
  const now = T(2, 10)
  const id = (await forwardOf('w0')).id
  await db.cards.update(id, { state: 1, due: now.getTime() + 10 * MIN })
  expect((await buildQueue(deck, now)).cards).toHaveLength(1)
  await db.cards.update(id, { state: 1, due: now.getTime() + 30 * MIN })
  const q = await buildQueue(deck, now)
  expect(q.cards).toHaveLength(0)
  expect(q.nextLearningDue).toBe(now.getTime() + 30 * MIN)
})

test('empty deck and zero limits give an empty queue', async () => {
  const empty = await seed(0)
  expect(await buildQueue(empty, T(2, 10))).toEqual({ cards: [], counts: { new: 0, learning: 0, review: 0 }, nextLearningDue: null })
  const zero = await seed(3, { newPerDay: 0 })
  expect((await buildQueue(zero, T(2, 10))).cards).toHaveLength(0)
})

test('answerCard schedules and logs; undoAnswer restores', async () => {
  const deck = await seed(1)
  const now = T(2, 10)
  const card = (await buildQueue(deck, now)).cards[0]
  const token = await answerCard(card.id, 3, now)
  expect(token.before).toEqual(card)
  expect((await db.cards.get(card.id))!.state).not.toBe(0)
  const logs = await db.reviewLogs.toArray()
  expect(logs).toHaveLength(1)
  expect(logs[0]).toMatchObject({ cardId: card.id, stateBefore: 0, rating: 3, reviewedAt: now.getTime() })
  await undoAnswer(token)
  expect(await db.cards.get(card.id)).toEqual(card)
  expect(await db.reviewLogs.count()).toBe(0)
})

test('previewIntervals labels all four ratings', async () => {
  const deck = await seed(1)
  const now = T(2, 10)
  const p = previewIntervals((await buildQueue(deck, now)).cards[0], now)
  expect(p[1]).toBe('1m')
  for (const r of [1, 2, 3, 4] as const) expect(p[r]).toMatch(/\S/)
})

test('a learning card due later today waits behind new and review cards', async () => {
  const deck = await seed(3)
  const now = T(2, 10)
  const first = (await buildQueue(deck, now)).cards[0]
  await answerCard(first.id, 3, now)
  const q = await buildQueue(deck, now)
  expect(q.cards[0].noteId).not.toBe(first.noteId)
  expect(q.cards[q.cards.length - 1].id).toBe(first.id)
  expect(q.counts.learning).toBe(1)
})
