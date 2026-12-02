import { db, resetDb } from '../db/db'
import { addNote, createDeck, getMeta } from '../db/repo'
import { answerCard } from '../study/scheduler'
import { backupFileName, exportBackup, parseBackup, restoreBackup, type BackupFile } from './backup'

beforeEach(resetDb)

async function seed() {
  const deck = await createDeck('W')
  await addNote(deck.id, { german: 'die Zange', persian: 'انبردست', russian: 'клещи', example: 'Die Zange hängt.' })
  await addNote(deck.id, { german: 'der Kran', persian: 'جرثقیل', russian: 'кран', example: 'Der Kran hebt.' })
  const card = (await db.cards.toArray())[0]
  await answerCard(card.id, 3, new Date())
}

const snapshot = async () => ({
  decks: await db.decks.toArray(),
  notes: await db.notes.toArray(),
  cards: await db.cards.toArray(),
  reviewLogs: await db.reviewLogs.toArray(),
})

test('export then restore round-trips all data', async () => {
  await seed()
  const before = await snapshot()
  const b = await exportBackup(new Date(2026, 11, 2, 9))
  expect(await getMeta('lastExportAt')).toBe(new Date(2026, 11, 2, 9).getTime())
  await resetDb()
  const parsed = parseBackup(JSON.stringify(b))
  if (!parsed.ok) throw new Error(parsed.error)
  expect(parsed.summary).toMatchObject({ decks: 1, notes: 2, cards: 4 })
  await restoreBackup(parsed.backup)
  expect(await snapshot()).toEqual(before)
})

test('backupFileName uses the local date', () => {
  expect(backupFileName(new Date(2026, 11, 2, 23, 30))).toBe('my-anki-backup-2026-12-02.json')
})

test('parseBackup rejects bad files with a clear error', () => {
  const bad = (s: string) => {
    const r = parseBackup(s)
    expect(r.ok).toBe(false)
    return r.ok ? '' : r.error
  }
  expect(bad('not json')).toMatch(/not a valid/i)
  expect(bad('{"foo":1}')).toMatch(/not a My Anki backup/i)
  expect(bad(JSON.stringify({ app: 'my-anki', formatVersion: 2 }))).toMatch(/newer version/i)
  expect(bad(JSON.stringify({ app: 'my-anki', formatVersion: 1, exportedAt: 'x', decks: [], notes: [], reviewLogs: [], appSettings: {} }))).toMatch(/cards/)
})

test('a failing restore leaves existing data intact', async () => {
  await seed()
  const before = await snapshot()
  const b: BackupFile = await exportBackup()
  const bad: BackupFile = { ...b, notes: [b.notes[0], b.notes[0]] }
  await expect(restoreBackup(bad)).rejects.toThrow()
  expect(await snapshot()).toEqual(before)
})
