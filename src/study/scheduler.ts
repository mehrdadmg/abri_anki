import { fsrs, generatorParameters, type Grade } from 'ts-fsrs'
import { db } from '../db/db'
import type { CardRow, CardSide, Deck, Direction, Rating, ReviewLogRow } from '../db/types'
import { DAY_MS, formatInterval, studyDayStart } from './day'
import { fromFsrsCard, toFsrsCard } from './fsrsMap'

export const LEARN_AHEAD_MS = 20 * 60_000

const scheduler = fsrs(generatorParameters({ request_retention: 0.9 }))

export interface StudyQueue {
  cards: CardRow[]
  counts: { new: number; learning: number; review: number }
  nextLearningDue: number | null
}

export function activeSides(direction: Direction): CardSide[] {
  if (direction === 'de-to-meaning') return ['forward']
  if (direction === 'meaning-to-de') return ['reverse']
  return ['forward', 'reverse']
}

const isLearning = (c: CardRow) => c.state === 1 || c.state === 3

export async function buildQueue(deck: Deck, now: Date): Promise<StudyQueue> {
  const nowMs = now.getTime()
  const dayStart = studyDayStart(now).getTime()
  const dayEnd = dayStart + DAY_MS
  const sides = activeSides(deck.settings.direction)

  const [allCards, notes, todayLogs] = await Promise.all([
    db.cards.where('deckId').equals(deck.id).toArray(),
    db.notes.where('deckId').equals(deck.id).toArray(),
    db.reviewLogs.where('reviewedAt').aboveOrEqual(dayStart).filter((l) => l.deckId === deck.id).toArray(),
  ])
  const cards = allCards.filter((c) => sides.includes(c.side))
  const noteCreated = new Map(notes.map((n) => [n.id, n.createdAt]))

  const newDone = new Set(todayLogs.filter((l) => l.stateBefore === 0).map((l) => l.cardId)).size
  const reviewDone = todayLogs.filter((l) => l.stateBefore === 2).length
  const touchedNotes = new Set(todayLogs.filter((l) => l.stateBefore === 0 || l.stateBefore === 2).map((l) => l.noteId))

  const learning = cards.filter((c) => isLearning(c) && c.due <= nowMs + LEARN_AHEAD_MS).sort((a, b) => a.due - b.due)
  const reviewCandidates = cards
    .filter((c) => c.state === 2 && c.due < dayEnd && !touchedNotes.has(c.noteId))
    .sort((a, b) => a.due - b.due)
  const newCandidates = cards
    .filter((c) => c.state === 0 && !touchedNotes.has(c.noteId))
    .sort(
      (a, b) =>
        (noteCreated.get(a.noteId) ?? 0) - (noteCreated.get(b.noteId) ?? 0) ||
        (a.side === b.side ? 0 : a.side === 'forward' ? -1 : 1),
    )

  // Bury siblings: at most one card per note in today's queue.
  const usedNotes = new Set(learning.map((c) => c.noteId))
  const takeUnique = (list: CardRow[], limit: number) => {
    const out: CardRow[] = []
    for (const c of list) {
      if (out.length >= limit) break
      if (usedNotes.has(c.noteId)) continue
      usedNotes.add(c.noteId)
      out.push(c)
    }
    return out
  }
  const reviews = takeUnique(reviewCandidates, Math.max(0, deck.settings.reviewsPerDay - reviewDone))
  const newCards = takeUnique(newCandidates, Math.max(0, deck.settings.newPerDay - newDone))

  const later = cards.filter((c) => isLearning(c) && c.due > nowMs + LEARN_AHEAD_MS && c.due < dayEnd).map((c) => c.due)

  // Learning cards already due come first; those due within the learn-ahead window only after everything else.
  const learningNow = learning.filter((c) => c.due <= nowMs)
  const learningAhead = learning.filter((c) => c.due > nowMs)

  return {
    cards: [...learningNow, ...reviews, ...newCards, ...learningAhead],
    counts: { new: newCards.length, learning: learning.length, review: reviews.length },
    nextLearningDue: later.length ? Math.min(...later) : null,
  }
}

export function previewIntervals(card: CardRow, now: Date): Record<Rating, string> {
  const preview = scheduler.repeat(toFsrsCard(card), now)
  const label = (r: Rating) => formatInterval(preview[r as Grade].card.due.getTime() - now.getTime())
  return { 1: label(1), 2: label(2), 3: label(3), 4: label(4) }
}

export interface UndoToken {
  before: CardRow
  logId: string
}

export async function answerCard(cardId: string, rating: Rating, now: Date): Promise<UndoToken> {
  return db.transaction('rw', db.cards, db.reviewLogs, async () => {
    const before = await db.cards.get(cardId)
    if (!before) throw new Error('Card not found')
    const { card } = scheduler.next(toFsrsCard(before), now, rating as Grade)
    const after = fromFsrsCard(card, before, now.getTime())
    const log: ReviewLogRow = {
      id: crypto.randomUUID(),
      cardId,
      deckId: before.deckId,
      noteId: before.noteId,
      rating,
      stateBefore: before.state,
      reviewedAt: now.getTime(),
      scheduledDays: after.scheduledDays,
    }
    await db.cards.put(after)
    await db.reviewLogs.add(log)
    return { before, logId: log.id }
  })
}

export async function undoAnswer(token: UndoToken): Promise<void> {
  await db.transaction('rw', db.cards, db.reviewLogs, async () => {
    await db.cards.put(token.before)
    await db.reviewLogs.delete(token.logId)
  })
}
