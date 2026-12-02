import type { NoteFields } from '../db/types'

const FIELDS: { key: keyof NoteFields; label: string; lang: string; dir: 'ltr' | 'rtl' }[] = [
  { key: 'german', label: 'German', lang: 'de', dir: 'ltr' },
  { key: 'persian', label: 'Persian', lang: 'fa', dir: 'rtl' },
  { key: 'russian', label: 'Russian', lang: 'ru', dir: 'ltr' },
  { key: 'example', label: 'Example sentence (German)', lang: 'de', dir: 'ltr' },
]

export default function NoteEditor({ value, onChange }: { value: NoteFields; onChange(v: NoteFields): void }) {
  return (
    <>
      {FIELDS.map((f) => (
        <label key={f.key} className="field">
          <span>{f.label}</span>
          <input
            type="text"
            lang={f.lang}
            dir={f.dir}
            value={value[f.key]}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        </label>
      ))}
    </>
  )
}
