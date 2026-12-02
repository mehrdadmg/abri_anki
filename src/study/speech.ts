import { useEffect, useState } from 'react'

const synth = (): SpeechSynthesis | undefined => (typeof window !== 'undefined' ? window.speechSynthesis : undefined)

/** The best German voice on this device, or null if there is none (then 🔊 buttons are hidden). */
export function useGermanVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  useEffect(() => {
    const s = synth()
    if (!s) return
    const pick = () => {
      const voices = s.getVoices()
      const lang = (v: SpeechSynthesisVoice) => v.lang.toLowerCase().replace('_', '-')
      setVoice(voices.find((v) => lang(v) === 'de-de') ?? voices.find((v) => lang(v).startsWith('de')) ?? null)
    }
    pick()
    s.addEventListener?.('voiceschanged', pick)
    return () => s.removeEventListener?.('voiceschanged', pick)
  }, [])
  return voice
}

export function speakGerman(text: string, voice: SpeechSynthesisVoice): void {
  const s = synth()
  if (!s) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.voice = voice
  u.lang = voice.lang
  u.rate = 0.95
  s.speak(u)
}
