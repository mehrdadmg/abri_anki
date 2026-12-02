import { germanVoices, pickGermanVoice } from './speech'

const v = (name: string, lang: string, localService: boolean) =>
  ({ name, lang, voiceURI: name, localService, default: false }) as SpeechSynthesisVoice

const hedda = v('Microsoft Hedda - German (Germany)', 'de-DE', true)
const google = v('Google Deutsch', 'de-DE', false)
const swiss = v('Microsoft Karsten - German (Switzerland)', 'de-CH', true)
const english = v('Google US English', 'en-US', false)
const all = [english, swiss, hedda, google]

test('germanVoices keeps only German voices, Google and de-DE first', () => {
  expect(germanVoices(all).map((x) => x.name)).toEqual([google.name, hedda.name, swiss.name])
})

test('automatic choice prefers Google when online, a local voice when offline', () => {
  expect(pickGermanVoice(all, null, true)).toBe(google)
  expect(pickGermanVoice(all, null, false)).toBe(hedda)
})

test('a saved voice is used when present, otherwise the automatic choice', () => {
  expect(pickGermanVoice(all, hedda.voiceURI, true)).toBe(hedda)
  expect(pickGermanVoice(all, 'gone-voice', true)).toBe(google)
})

test('a saved online-only voice falls back to a local voice when offline', () => {
  expect(pickGermanVoice(all, google.voiceURI, false)).toBe(hedda)
  expect(pickGermanVoice([google], google.voiceURI, false)).toBe(google)
})

test('no German voice gives null', () => {
  expect(pickGermanVoice([english], null, true)).toBeNull()
})
