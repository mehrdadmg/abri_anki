import { DEFAULT_DECK_SETTINGS as D, type NoteFields } from '../db/types'
import { autoPlayTexts, blankWord, cardFaces } from './faces'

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

test('forward hint can be listened to; blanked reverse hint cannot', () => {
  expect(cardFaces(note, 'forward', { ...D, exampleAsHint: true }).front[1].speakable).toBe(true)
  const rev = cardFaces(note, 'reverse', { ...D, exampleAsHint: true }).front
  expect(rev[rev.length - 1]).toMatchObject({ kind: 'hint', speakable: false })
})

describe('autoPlayTexts', () => {
  const both = { ...D, autoPlayAudio: true, autoPlayExample: true }
  const play = (side: 'forward' | 'reverse', s: typeof D, revealed: boolean) => {
    const f = cardFaces(note, side, s)
    return autoPlayTexts(revealed ? f.back : f.front, s)
  }

  test('example as hint: word and example on the front, nothing more on reveal', () => {
    const s = { ...both, exampleAsHint: true }
    expect(play('forward', s, false)).toEqual([note.german, note.example])
    expect(play('forward', s, true)).toEqual([])
  })

  test('no hint: word on the front, example when the answer is shown', () => {
    expect(play('forward', both, false)).toEqual([note.german])
    expect(play('forward', both, true)).toEqual([note.example])
  })

  test('only the example setting on', () => {
    const s = { ...D, autoPlayExample: true }
    expect(play('forward', s, false)).toEqual([])
    expect(play('forward', s, true)).toEqual([note.example])
  })

  test('reverse card never reads the blanked hint; reads word and example on reveal', () => {
    const s = { ...both, exampleAsHint: true }
    expect(play('reverse', s, false)).toEqual([])
    expect(play('reverse', s, true)).toEqual([note.german, note.example])
  })

  test('nothing when both settings are off', () => {
    expect(play('forward', D, false)).toEqual([])
    expect(play('forward', D, true)).toEqual([])
  })
})
