import type { CardSide, DeckSettings, NoteFields } from '../db/types'

export interface Face {
  kind: 'german' | 'persian' | 'russian' | 'example' | 'hint'
  text: string
  lang: 'de' | 'fa' | 'ru' | 'en'
  dir: 'ltr' | 'rtl'
  speakable: boolean
}

const LETTER = /[\p{L}\p{M}]/u
const ARTICLE = /^(der|die|das|den|dem|des)\s+/i

function blankAt(example: string, needle: string): string | null {
  const i = example.toLowerCase().indexOf(needle.toLowerCase())
  if (i < 0) return null
  let start = i
  let end = i + needle.length
  while (start > 0 && LETTER.test(example[start - 1])) start--
  while (end < example.length && LETTER.test(example[end])) end++
  return example.slice(0, start) + '___' + example.slice(end)
}

/** The example with the target word blanked out, or null if that is impossible or would leave nothing. */
export function blankWord(example: string, german: string): string | null {
  const core = german.replace(ARTICLE, '').trim()
  if (!core || !example) return null
  let result = blankAt(example, core)
  if (result === null) {
    const last = core.split(/\s+/).pop() ?? ''
    if ([...last].filter((ch) => LETTER.test(ch)).length >= 3) result = blankAt(example, last)
  }
  if (result === null) return null
  const rest = result.replace('___', '')
  return [...rest].some((ch) => LETTER.test(ch)) ? result : null
}

const face = {
  german: (text: string): Face => ({ kind: 'german', text, lang: 'de', dir: 'ltr', speakable: true }),
  persian: (text: string): Face => ({ kind: 'persian', text, lang: 'fa', dir: 'rtl', speakable: false }),
  russian: (text: string): Face => ({ kind: 'russian', text, lang: 'ru', dir: 'ltr', speakable: false }),
  example: (text: string): Face => ({ kind: 'example', text, lang: 'de', dir: 'ltr', speakable: true }),
  /** The full example shown early as a hint: safe to listen to. */
  exampleHint: (text: string): Face => ({ kind: 'hint', text, lang: 'de', dir: 'ltr', speakable: true }),
  /** A hint with the answer blanked out: reading it aloud would give the answer away. */
  hint: (text: string): Face => ({ kind: 'hint', text, lang: 'de', dir: 'ltr', speakable: false }),
}

const NO_MEANING: Face = { kind: 'hint', text: '(No meaning yet — edit this entry in Browse)', lang: 'en', dir: 'ltr', speakable: false }

function meanings(note: NoteFields, s: DeckSettings): Face[] {
  const shown: Face[] = []
  if (s.showPersian && note.persian) shown.push(face.persian(note.persian))
  if (s.showRussian && note.russian) shown.push(face.russian(note.russian))
  if (shown.length) return shown
  // Never leave the meaning side blank: fall back to whichever meaning has text.
  if (note.persian) return [face.persian(note.persian)]
  if (note.russian) return [face.russian(note.russian)]
  return []
}

export function cardFaces(note: NoteFields, side: CardSide, s: DeckSettings): { front: Face[]; back: Face[] } {
  if (side === 'forward') {
    const hint = s.exampleAsHint && note.example ? [face.exampleHint(note.example)] : []
    const example = s.showExample && !s.exampleAsHint && note.example ? [face.example(note.example)] : []
    return { front: [face.german(note.german), ...hint], back: [...meanings(note, s), ...example] }
  }
  const front = meanings(note, s)
  // With no meaning at all, the blanked example is the only clue; show it even if hints are off.
  const blanked = s.exampleAsHint || !front.length ? blankWord(note.example, note.german) : null
  if (blanked) front.push(face.hint(blanked))
  if (!front.length) front.push(NO_MEANING)
  const example = s.showExample && note.example ? [face.example(note.example)] : []
  return { front, back: [face.german(note.german), ...example] }
}

/** What to read aloud automatically when these faces appear: the German word, then the example. */
export function autoPlayTexts(faces: Face[], s: DeckSettings): string[] {
  const texts: string[] = []
  if (s.autoPlayAudio) texts.push(...faces.filter((f) => f.kind === 'german').map((f) => f.text))
  if (s.autoPlayExample) texts.push(...faces.filter((f) => f.speakable && (f.kind === 'example' || f.kind === 'hint')).map((f) => f.text))
  return texts
}
