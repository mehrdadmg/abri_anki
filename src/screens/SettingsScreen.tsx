import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import { backupFileName, downloadJson, exportBackup, parseBackup, restoreBackup, type BackupFile } from '../backup/backup'
import { getAppSettings, saveAppSettings } from '../db/repo'
import type { AppSettings } from '../db/types'
import { useBackupReminder } from '../hooks'
import { germanVoices, speakGerman, useVoices } from '../study/speech'

const THEMES: { value: AppSettings['theme']; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

export default function SettingsScreen() {
  const settings = useLiveQuery(getAppSettings, [])
  const reminder = useBackupReminder()
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [pending, setPending] = useState<{ backup: BackupFile; text: string } | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted, () => setPersisted(null))
  }, [])

  if (!settings) return null

  const doExport = async () => {
    const backup = await exportBackup()
    downloadJson(backupFileName(new Date()), backup)
    setMessage({ kind: 'ok', text: 'Backup downloaded. Keep it somewhere safe, or send it to your other device.' })
  }

  const chooseRestore = async (file: File) => {
    const parsed = parseBackup(await file.text())
    if (!parsed.ok) return setMessage({ kind: 'error', text: parsed.error })
    const { decks, notes, exportedAt } = parsed.summary
    const when = new Date(exportedAt)
    setPending({
      backup: parsed.backup,
      text: `Replace all data on this device with this backup? It contains ${decks} ${decks === 1 ? 'deck' : 'decks'} and ${notes} entries, exported ${
        isNaN(when.getTime()) ? 'at an unknown time' : when.toLocaleString()
      }. Anything on this device that is not in the file will be lost.`,
    })
  }

  return (
    <>
      <h1>Settings</h1>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Appearance</h2>
        <div className="row" role="radiogroup" aria-label="Theme" style={{ marginBottom: '1rem' }}>
          {THEMES.map((t) => (
            <label key={t.value} className="check" style={{ marginRight: '1rem' }}>
              <input type="radio" name="theme" checked={settings.theme === t.value} onChange={() => saveAppSettings({ theme: t.value })} />
              {t.label}
            </label>
          ))}
        </div>
        <label className="field">
          <span>Text size: {Math.round(settings.fontScale * 100)}%</span>
          <input
            type="range"
            min={0.85}
            max={1.5}
            step={0.05}
            value={settings.fontScale}
            onChange={(e) => saveAppSettings({ fontScale: Number(e.target.value) })}
            style={{ width: '100%' }}
          />
        </label>
        <p style={{ marginBottom: 0 }}>
          <span lang="de">die Schweißnaht</span> · <span lang="fa" dir="rtl">درز جوش</span> · <span lang="ru">сварной шов</span>
        </p>
      </section>

      <PronunciationPanel settings={settings} />

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Backup</h2>
        <p className="muted small">
          Your cards live only in this browser. To move them to another device, export a backup here and restore it there.
        </p>
        <p>
          Last export: {reminder?.lastExportAt ? new Date(reminder.lastExportAt).toLocaleString() : 'never'}
        </p>
        {reminder?.stale && <div className="banner warn">It has been more than a week since your last backup.</div>}
        {message && <div className={`banner ${message.kind === 'error' ? 'warn' : 'ok'}`}>{message.text}</div>}
        <div className="row">
          <button className="btn-primary" onClick={doExport}>
            Export backup
          </button>
          <label className="btn">
            Restore from file…
            <input
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) chooseRestore(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <h2 style={{ marginTop: 0 }}>Storage</h2>
        <p>
          {persisted === true
            ? 'Storage: persistent ✓ — the browser will not clear your data on its own.'
            : 'Storage: the browser may clear this data if the device runs low on space.'}
        </p>
        <p className="muted small" style={{ marginBottom: 0 }}>
          On iPhone/iPad, add this app to the Home Screen (Share → Add to Home Screen) and export backups regularly; Safari can delete data of
          websites you have not opened for a while.
        </p>
      </section>

      <ConfirmDialog
        open={!!pending}
        title="Restore backup?"
        message={pending?.text ?? ''}
        confirmLabel="Replace my data"
        danger
        onCancel={() => setPending(null)}
        onConfirm={async () => {
          if (!pending) return
          try {
            await restoreBackup(pending.backup)
            setMessage({ kind: 'ok', text: 'Backup restored.' })
          } catch (e) {
            setMessage({ kind: 'error', text: `Restore failed, nothing was changed. (${(e as Error).message})` })
          }
          setPending(null)
        }}
      />
    </>
  )
}

const SAMPLE = 'Die Schweißnaht am Boden muss geprüft werden.'

function PronunciationPanel({ settings }: { settings: AppSettings }) {
  const voices = germanVoices(useVoices())
  const saved = voices.find((v) => v.voiceURI === settings.voiceURI)
  const test = () => {
    const voice = saved ?? voices[0]
    if (voice) speakGerman(SAMPLE, voice, settings.speechRate)
  }

  return (
    <section className="panel">
      <h2 style={{ marginTop: 0 }}>Pronunciation</h2>
      {voices.length === 0 ? (
        <p className="muted small" style={{ marginBottom: 0 }}>
          This device has no German voice. On Windows: Settings → Time &amp; language → Speech → Add voices → German. On Android: install
          Google's “Speech Services” and download German.
        </p>
      ) : (
        <>
          <label className="field">
            <span>German voice (on this device)</span>
            <select value={saved ? saved.voiceURI : ''} onChange={(e) => saveAppSettings({ voiceURI: e.target.value || null })}>
              <option value="">Automatic — {voices[0].name}</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang}){v.localService ? '' : ' · needs internet'}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Speed: {Math.round(settings.speechRate * 100)}%</span>
            <input
              type="range"
              min={0.6}
              max={1.3}
              step={0.05}
              value={settings.speechRate}
              onChange={(e) => saveAppSettings({ speechRate: Number(e.target.value) })}
              style={{ width: '100%' }}
            />
          </label>
          <div className="row">
            <button onClick={test}>🔊 Test voice</button>
          </div>
          <p className="muted small" style={{ marginBottom: 0 }}>
            Voices marked “needs internet” (like Google's in Chrome) sound best; when you are offline the app uses a voice installed on the
            device instead. Each device has its own list of voices.
          </p>
        </>
      )}
    </section>
  )
}
