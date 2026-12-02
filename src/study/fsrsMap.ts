import { createEmptyCard, type Card } from 'ts-fsrs'
import type { CardRow, CardState } from '../db/types'

export type CardIdentity = Pick<CardRow, 'id' | 'noteId' | 'deckId' | 'side'>

export function toFsrsCard(row: CardRow): Card {
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsedDays,
    scheduled_days: row.scheduledDays,
    learning_steps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    last_review: row.lastReview == null ? undefined : new Date(row.lastReview),
  }
}

export function fromFsrsCard(card: Card, base: CardIdentity, now: number): CardRow {
  return {
    ...base,
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state as CardState,
    lastReview: card.last_review ? card.last_review.getTime() : null,
    updatedAt: now,
  }
}

export function newCardRow(base: CardIdentity, now: number): CardRow {
  return fromFsrsCard(createEmptyCard(new Date(now)), base, now)
}
