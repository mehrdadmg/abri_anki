export type Direction = 'de-to-meaning' | 'meaning-to-de' | 'both'
export type CardSide = 'forward' | 'reverse'
/** ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning */
export type CardState = 0 | 1 | 2 | 3
export type Rating = 1 | 2 | 3 | 4

export interface DeckSettings {
  direction: Direction
  showPersian: boolean
  showRussian: boolean
  showExample: boolean
  exampleAsHint: boolean
  newPerDay: number
  reviewsPerDay: number
  autoPlayAudio: boolean
  autoPlayExample: boolean
}

export const DEFAULT_DECK_SETTINGS: DeckSettings = {
  direction: 'de-to-meaning',
  showPersian: true,
  showRussian: true,
  showExample: true,
  exampleAsHint: false,
  newPerDay: 20,
  reviewsPerDay: 200,
  autoPlayAudio: false,
  autoPlayExample: false,
}

export interface Deck {
  id: string
  name: string
  createdAt: number
  settings: DeckSettings
}

export interface NoteFields {
  german: string
  persian: string
  russian: string
  example: string
}

export interface Note extends NoteFields {
  id: string
  deckId: string
  createdAt: number
  updatedAt: number
}

export interface CardRow {
  id: string
  noteId: string
  deckId: string
  side: CardSide
  due: number
  stability: number
  difficulty: number
  elapsedDays: number
  scheduledDays: number
  learningSteps: number
  reps: number
  lapses: number
  state: CardState
  lastReview: number | null
  updatedAt: number
}

export interface ReviewLogRow {
  id: string
  cardId: string
  deckId: string
  noteId: string
  rating: Rating
  stateBefore: CardState
  reviewedAt: number
  scheduledDays: number
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  /** 0.85 – 1.5 */
  fontScale: number
  /** voiceURI of the chosen German voice on this device; null = automatic */
  voiceURI: string | null
  /** 0.6 – 1.3 */
  speechRate: number
}

export const DEFAULT_APP_SETTINGS: AppSettings = { theme: 'system', fontScale: 1, voiceURI: null, speechRate: 0.95 }

export interface MetaRow {
  key: string
  value: unknown
}
