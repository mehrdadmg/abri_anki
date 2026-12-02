import { db } from '../db/db'
import type { Deck } from '../db/types'
import { DAY_MS, studyDayStart } from './day'
import { activeSides } from './scheduler'

export const MATURE_DAYS = 21

export interface DeckStats {
  total: number
  new: number
  learning: number
  young: number
  mature: number
  reviewedToday: number
  dueTomorrow: number
}

export async function deckStats(deck: Deck, now: Date): Promise<DeckStats> {
  const sides = activeSides(deck.settings.direction)
  const dayStart = studyDayStart(now).getTime()
  const dayEnd = dayStart + DAY_MS
  const cards = (await db.cards.where('deckId').equals(deck.id).toArray()).filter((c) => sides.includes(c.side))
  const reviewedToday = await db.reviewLogs.where('reviewedAt').aboveOrEqual(dayStart).filter((l) => l.deckId === deck.id).count()
  const count = (pred: (c: (typeof cards)[number]) => boolean) => cards.filter(pred).length
  return {
    total: cards.length,
    new: count((c) => c.state === 0),
    learning: count((c) => c.state === 1 || c.state === 3),
    young: count((c) => c.state === 2 && c.scheduledDays < MATURE_DAYS),
    mature: count((c) => c.state === 2 && c.scheduledDays >= MATURE_DAYS),
    reviewedToday,
    dueTomorrow: count((c) => c.state !== 0 && c.due >= dayEnd && c.due < dayEnd + DAY_MS),
  }
}
