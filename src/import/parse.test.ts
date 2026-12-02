import sample from './__fixtures__/sample.txt?raw'
import { parseImportText, splitBack, splitFields } from './parse'

test('splitBack separates persian, russian, example', () => {
  expect(splitBack('شیفتсменаDie Frühschicht fängt um sechs an.')).toEqual({
    persian: 'شیفت',
    russian: 'смена',
    example: 'Die Frühschicht fängt um sechs an.',
  })
})

test('splitBack keeps punctuation and parentheses with their part', () => {
  expect(splitBack('مواظب! / خطر!Внимание! / Осторожно!Achtung, Kran! Alle zur Seite!')).toEqual({
    persian: 'مواظب! / خطر!',
    russian: 'Внимание! / Осторожно!',
    example: 'Achtung, Kran! Alle zur Seite!',
  })
  expect(
    splitBack('نوش جان (سلام ظهر کارگاه)приятного аппетита (как приветствие в обед)Mahlzeit, Jungs! Wie läuft’s an der Anlage?').russian,
  ).toBe('приятного аппетита (как приветствие в обед)')
})

test('splitBack moves an opening quote or digits into the example', () => {
  expect(splitBack('معنیсмысл„Achtung“ steht da.').example).toBe('„Achtung“ steht da.')
  expect(splitBack('عددчисло2 Stück fehlen.').example).toBe('2 Stück fehlen.')
  expect(splitBack('عددчисло2 Stück fehlen.').russian).toBe('число')
})

test('splitBack fallbacks', () => {
  expect(splitBack('شیفتDie Schicht.')).toEqual({ persian: 'شیفت', russian: '', example: 'Die Schicht.' })
  expect(splitBack('شیفتсмена')).toEqual({ persian: 'شیفت', russian: 'смена', example: '' })
})

test('splitFields handles quotes, escaped quotes, tabs', () => {
  expect(splitFields('"a ""b""";"c"')).toEqual(['a "b"', 'c'])
  expect(splitFields('a\tb')).toEqual(['a', 'b'])
  expect(splitFields('"x;y";"z"')).toEqual(['x;y', 'z'])
})

test('parseImportText: BOM, CRLF, blank and # lines, field counts', () => {
  const rows = parseImportText(
    '\uFEFF#separator:Semicolon\r\n"die Zange";"انبردستклещиDie Zange hängt."\r\n\r\n"a";"b";"c"\r\n"";"x"\r\n"de";"fa";"ru";"ex"\r\n',
  )
  expect(rows).toHaveLength(4)
  expect(rows[0]).toMatchObject({
    line: 2,
    status: 'ok',
    german: 'die Zange',
    persian: 'انبردست',
    russian: 'клещи',
    example: 'Die Zange hängt.',
  })
  expect(rows[1]).toMatchObject({ line: 4, status: 'invalid' })
  expect(rows[2]).toMatchObject({ line: 5, status: 'invalid' })
  expect(rows[3]).toMatchObject({ status: 'ok', german: 'de', persian: 'fa', russian: 'ru', example: 'ex' })
})

test('all 90 sample lines parse into four non-empty parts', () => {
  const rows = parseImportText(sample)
  expect(rows).toHaveLength(90)
  for (const r of rows) {
    expect(r.status, r.german).toBe('ok')
    expect(Boolean(r.persian && r.russian && r.example && r.german), r.german).toBe(true)
    expect(r.persian, r.german).not.toMatch(/[\u0400-\u04FF]/)
    expect(r.russian, r.german).not.toMatch(/[A-Za-zÄÖÜäöüß]/)
  }
  expect(rows.find((r) => r.german === 'die PSA')!.russian).toBe('СИЗ (средства индивидуальной защиты)')
  expect(rows.find((r) => r.german === 'Kannst du mir kurz helfen?')!.persian).toBe('یک لحظه کمکم می‌کنی؟')
})
