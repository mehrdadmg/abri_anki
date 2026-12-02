import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useState } from 'react'
import { getAppSettings } from '../db/repo'

const synth = (): SpeechSynthesis | undefined => (typeof window !== 'undefined' ? window.speechSynthesis : undefined)
const langOf = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
const rank = (v: SpeechSynthesisVoice) => (/google/i.test(v.name) ? 0 : 2) + (langOf(v) === 'de-de' ? 0 : 1)

/** German voices on this device, best first: Google voices, then Germany German, then other German. */
export function germanVoices(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice[] {
  return voices.filter((v) => langOf(v).startsWith('de')).sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/**
 * The voice to speak with. A saved choice wins while it exists on this device; online-only voices
 * (such as Google's in Chrome) are swapped for an installed voice while offline.
 */
export function pickGermanVoice(voices: SpeechSynthesisVoice[], preferredURI: string | null, online: boolean): SpeechSynthesisVoice | null {
  const german = germanVoices(voices)
  if (!german.length) return null
  const firstLocal = german.find((v) => v.localService)
  const chosen = german.find((v) => v.voiceURI === preferredURI) ?? (online ? german[0] : (firstLocal ?? german[0]))
  if (!online && !chosen.localService && firstLocal) return firstLocal
  return chosen
}

/** All voices the browser offers; updates when they finish loading. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => synth()?.getVoices() ?? [])
  useEffect(() => {
    const s = synth()
    if (!s) return
    const update = () => setVoices(s.getVoices())
    update()
    s.addEventListener?.('voiceschanged', update)
    return () => s.removeEventListener?.('voiceschanged', update)
  }, [])
  return voices
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

/** Stops whatever is being read, then reads the text(s) one after another. */
export function speakGerman(text: string | string[], voice: SpeechSynthesisVoice, rate = 1): void {
  const s = synth()
  if (!s) return
  s.cancel()
  for (const t of Array.isArray(text) ? text : [text]) {
    if (!t.trim()) continue
    const u = new SpeechSynthesisUtterance(t)
    u.voice = voice
    u.lang = voice.lang
    u.rate = rate
    s.speak(u)
  }
}

/** A function that speaks German with the user's chosen voice and speed, or null if the device has no German voice. */
export function useGermanSpeech(): ((text: string | string[]) => void) | null {
  const voices = useVoices()
  const online = useOnline()
  const settings = useLiveQuery(getAppSettings, [])
  const voice = pickGermanVoice(voices, settings?.voiceURI ?? null, online)
  const rate = settings?.speechRate ?? 1
  const speak = useCallback((text: string | string[]) => voice && speakGerman(text, voice, rate), [voice, rate])
  return voice ? speak : null
}
