import type { NoteFields } from '../db/types'

export interface ParsedRow extends NoteFields {
  line: number
  status: 'ok' | 'invalid'
  error?: string
}

const CYRILLIC = /[Ѐ-ӿ]/
const LATIN = /\p{Script=Latin}/u
// Characters that may open an example before its first Latin letter ("„Achtung“", "2 Stück").
const EXAMPLE_LEAD = /[„"«'‚“0-9 ]/

function indexFrom(text: string, re: RegExp, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (re.test(text[i])) return i
  }
  return -1
}

/** Splits "PersianRussianExample" (glued together) into its three parts by script. */
export function splitBack(back: string): Pick<NoteFields, 'persian' | 'russian' | 'example'> {
  const c = indexFrom(back, CYRILLIC, 0)
  if (c < 0) {
    const l = indexFrom(back, LATIN, 0)
    if (l < 0) return { persian: back.trim(), russian: '', example: '' }
    return { persian: back.slice(0, l).trim(), russian: '', example: back.slice(l).trim() }
  }
  const persian = back.slice(0, c).trim()
  const l = indexFrom(back, LATIN, c + 1)
  if (l < 0) return { persian, russian: back.slice(c).trim(), example: '' }
  let k = l
  while (k - 1 > c && EXAMPLE_LEAD.test(back[k - 1])) k--
  return { persian, russian: back.slice(c, k).trim(), example: back.slice(k).trim() }
}

function splitOn(line: string, sep: string): string[] {
  const fields: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        cur += ch
      }
    } else if (ch === '"' && cur.trim() === '') {
      cur = ''
      inQuotes = true
    } else if (ch === sep) {
      fields.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  fields.push(cur.trim())
  return fields
}

/** Splits one line into fields: `;`-separated with "..." quoting, or tab-separated. */
export function splitFields(line: string): string[] {
  const semi = splitOn(line, ';')
  if (semi.length === 1 && line.includes('\t')) return splitOn(line, '\t')
  return semi
}

export function parseImportText(text: string): ParsedRow[] {
  const rows: ParsedRow[] = []
  const lines = text.replace(/^﻿/, '').split(/\r?\n/)
  lines.forEach((raw, i) => {
    const trimmed = raw.trim()
    if (trimmed === '' || trimmed.startsWith('#')) return
    const line = i + 1
    const fields = splitFields(raw)
    const empty = { german: '', persian: '', russian: '', example: '' }
    if (fields.length !== 2 && fields.length !== 4) {
      rows.push({ ...empty, german: fields[0] ?? '', line, status: 'invalid', error: `Expected 2 or 4 fields, found ${fields.length}` })
      return
    }
    const parts: NoteFields =
      fields.length === 2
        ? { german: fields[0], ...splitBack(fields[1]) }
        : { german: fields[0], persian: fields[1], russian: fields[2], example: fields[3] }
    if (!parts.german) {
      rows.push({ ...parts, line, status: 'invalid', error: 'German text is empty' })
      return
    }
    rows.push({ ...parts, line, status: 'ok' })
  })
  return rows
}
