import { db } from '../db/db'
import { getAppSettings, getMeta, setMeta } from '../db/repo'
import type { AppSettings, CardRow, Deck, Note, ReviewLogRow } from '../db/types'

export const BACKUP_FORMAT_VERSION = 1

export interface BackupFile {
  app: 'my-anki'
  formatVersion: 1
  exportedAt: string
  decks: Deck[]
  notes: Note[]
  cards: CardRow[]
  reviewLogs: ReviewLogRow[]
  appSettings: AppSettings
}

export type ParsedBackup =
  | { ok: true; backup: BackupFile; summary: { decks: number; notes: number; cards: number; exportedAt: string } }
  | { ok: false; error: string }

export async function exportBackup(now = new Date()): Promise<BackupFile> {
  const [decks, notes, cards, reviewLogs, appSettings] = await Promise.all([
    db.decks.toArray(),
    db.notes.toArray(),
    db.cards.toArray(),
    db.reviewLogs.toArray(),
    getAppSettings(),
  ])
  await setMeta('lastExportAt', now.getTime())
  return { app: 'my-anki', formatVersion: 1, exportedAt: now.toISOString(), decks, notes, cards, reviewLogs, appSettings }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function backupFileName(d: Date): string {
  return `my-anki-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const strs = (o: Obj, keys: string[]) => keys.every((k) => typeof o[k] === 'string')
const nums = (o: Obj, keys: string[]) => keys.every((k) => typeof o[k] === 'number' && Number.isFinite(o[k]))
const oneOf = (v: unknown, values: unknown[]) => values.includes(v)

const isDeckSettings = (v: unknown) =>
  isObj(v) &&
  oneOf(v.direction, ['de-to-meaning', 'meaning-to-de', 'both']) &&
  ['showPersian', 'showRussian', 'showExample', 'exampleAsHint', 'autoPlayAudio'].every((k) => typeof v[k] === 'boolean') &&
  nums(v, ['newPerDay', 'reviewsPerDay'])

const ROW_CHECKS: Record<'decks' | 'notes' | 'cards' | 'reviewLogs', (row: unknown) => boolean> = {
  decks: (r) => isObj(r) && strs(r, ['id', 'name']) && nums(r, ['createdAt']) && isDeckSettings(r.settings),
  notes: (r) =>
    isObj(r) && strs(r, ['id', 'deckId', 'german', 'persian', 'russian', 'example']) && nums(r, ['createdAt', 'updatedAt']),
  cards: (r) =>
    isObj(r) &&
    strs(r, ['id', 'noteId', 'deckId']) &&
    oneOf(r.side, ['forward', 'reverse']) &&
    oneOf(r.state, [0, 1, 2, 3]) &&
    nums(r, ['due', 'stability', 'difficulty', 'elapsedDays', 'scheduledDays', 'learningSteps', 'reps', 'lapses', 'updatedAt']) &&
    (r.lastReview === null || nums(r, ['lastReview'])),
  reviewLogs: (r) =>
    isObj(r) &&
    strs(r, ['id', 'cardId', 'deckId', 'noteId']) &&
    oneOf(r.rating, [1, 2, 3, 4]) &&
    oneOf(r.stateBefore, [0, 1, 2, 3]) &&
    nums(r, ['reviewedAt', 'scheduledDays']),
}

export function parseBackup(json: string): ParsedBackup {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, error: 'This file is not a valid backup (it is not JSON).' }
  }
  if (typeof data !== 'object' || data === null || (data as { app?: unknown }).app !== 'my-anki') {
    return { ok: false, error: 'This file is not a My Anki backup.' }
  }
  const d = data as Record<string, unknown>
  if (!Number.isInteger(d.formatVersion) || (d.formatVersion as number) < 1) {
    return { ok: false, error: 'The backup is damaged: its format version is missing or invalid.' }
  }
  if ((d.formatVersion as number) > BACKUP_FORMAT_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of My Anki. Update the app first.' }
  }
  for (const key of ['decks', 'notes', 'cards', 'reviewLogs'] as const) {
    if (!Array.isArray(d[key])) return { ok: false, error: `The backup is damaged: "${key}" is missing.` }
    const bad = (d[key] as unknown[]).findIndex((row) => !ROW_CHECKS[key](row))
    if (bad >= 0) return { ok: false, error: `The backup is damaged: ${key} item ${bad + 1} is malformed.` }
  }
  if (typeof d.appSettings !== 'object' || d.appSettings === null) {
    return { ok: false, error: 'The backup is damaged: "appSettings" is missing.' }
  }
  const backup = data as BackupFile
  return {
    ok: true,
    backup,
    summary: { decks: backup.decks.length, notes: backup.notes.length, cards: backup.cards.length, exportedAt: String(backup.exportedAt) },
  }
}

/** Replaces all data on this device with the backup. All-or-nothing. */
export async function restoreBackup(b: BackupFile): Promise<void> {
  await db.transaction('rw', [db.decks, db.notes, db.cards, db.reviewLogs, db.meta], async () => {
    const lastExportAt = await getMeta<number>('lastExportAt')
    await Promise.all([db.decks.clear(), db.notes.clear(), db.cards.clear(), db.reviewLogs.clear(), db.meta.clear()])
    await db.decks.bulkAdd(b.decks)
    await db.notes.bulkAdd(b.notes)
    await db.cards.bulkAdd(b.cards)
    await db.reviewLogs.bulkAdd(b.reviewLogs)
    await db.meta.put({ key: 'appSettings', value: b.appSettings })
    if (lastExportAt !== undefined) await db.meta.put({ key: 'lastExportAt', value: lastExportAt })
  })
}

export function downloadJson(name: string, data: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
