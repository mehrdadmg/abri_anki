import { DEFAULT_DECK_SETTINGS as D, type NoteFields } from '../db/types'
import { blankWord, cardFaces } from './faces'

const note: NoteFields = { german: 'die Schicht', persian: 'شیفت', russian: 'смена', example: 'Die Frühschicht fängt um sechs an.' }
const kinds = (fs: { kind: string }[]) => fs.map((f) => f.kind)

test('blankWord blanks the word or the word that contains it', () => {
  expect(blankWord('Die Frühschicht fängt um sechs an.', 'die Schicht')).toBe('Die ___ fängt um sechs an.')
  expect(blankWord('Die Muttern kommen über Kreuz fest.', 'die Mutter')).toBe('Die ___ kommen über Kreuz fest.')
  expect(blankWord('Ohne PSA kommst du nicht in die Halle.', 'die PSA')).toBe('Ohne ___ kommst du nicht in die Halle.')
})

test('blankWord returns null when the hint would be useless', () => {
  expect(blankWord('Sag Bescheid, wenn du fertig bist.', 'Sag Bescheid, wenn du fertig bist.')).toBeNull()
  expect(blankWord('Etwas ganz anderes.', 'die Zange')).toBeNull()
})

test('forward card with defaults', () => {
  const { front, back } = cardFaces(note, 'forward', D)
  expect(kinds(front)).toEqual(['german'])
  expect(kinds(back)).toEqual(['persian', 'russian', 'example'])
  expect(back[0]).toMatchObject({ dir: 'rtl', lang: 'fa', speakable: false })
  expect(front[0]).toMatchObject({ dir: 'ltr', lang: 'de', speakable: true })
  expect(back[2].speakable).toBe(true)
})

test('forward card honours show flags', () => {
  expect(kinds(cardFaces(note, 'forward', { ...D, showRussian: false }).back)).toEqual(['persian', 'example'])
  expect(kinds(cardFaces(note, 'forward', { ...D, showExample: false }).back)).toEqual(['persian', 'russian'])
})

test('forward card with example as hint', () => {
  const { front, back } = cardFaces(note, 'forward', { ...D, exampleAsHint: true })
  expect(kinds(front)).toEqual(['german', 'hint'])
  expect(front[1].text).toBe(note.example)
  expect(kinds(back)).toEqual(['persian', 'russian'])
})

test('reverse card with defaults', () => {
  const { front, back } = cardFaces(note, 'reverse', D)
  expect(kinds(front)).toEqual(['persian', 'russian'])
  expect(kinds(back)).toEqual(['german', 'example'])
})

test('reverse card hint is blanked; no hint when it cannot be blanked', () => {
  const { front, back } = cardFaces(note, 'reverse', { ...D, exampleAsHint: true })
  expect(front[front.length - 1]).toMatchObject({ kind: 'hint', text: 'Die ___ fängt um sechs an.' })
  expect(back.find((f) => f.kind === 'example')!.text).toBe(note.example)
  const phrase = { ...note, german: 'Ist das klar?', example: 'Ist das klar?' }
  expect(kinds(cardFaces(phrase, 'reverse', { ...D, exampleAsHint: true }).front)).toEqual(['persian', 'russian'])
})

test('reverse front falls back so it is never empty', () => {
  const { front } = cardFaces({ ...note, persian: '' }, 'reverse', { ...D, showRussian: false })
  expect(kinds(front)).toEqual(['russian'])
})

test('reverse front is never blank even when both meanings are empty', () => {
  for (const n of [{ ...note, persian: '', russian: '' }, { ...note, persian: '', russian: '', example: '' }]) {
    const { front } = cardFaces(n, 'reverse', D)
    expect(front.length).toBeGreaterThan(0)
    expect(front.every((f) => f.text.trim().length > 0)).toBe(true)
  }
})
