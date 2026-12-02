import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CardView from '../components/CardView'
import { db } from '../db/db'
import type { CardRow, Note, Rating } from '../db/types'
import { formatInterval, studyDayStart } from '../study/day'
import { cardFaces } from '../study/faces'
import { answerCard, buildQueue, previewIntervals, undoAnswer, type StudyQueue, type UndoToken } from '../study/scheduler'
import { useGermanSpeech } from '../study/speech'

const RATINGS: { r: Rating; label: string; cls: string }[] = [
  { r: 1, label: 'Again', cls: 'r-again' },
  { r: 2, label: 'Hard', cls: 'r-hard' },
  { r: 3, label: 'Good', cls: 'r-good' },
  { r: 4, label: 'Easy', cls: 'r-easy' },
]

export default function StudyScreen() {
  const { deckId = '' } = useParams()
  const deck = useLiveQuery(() => db.decks.get(deckId), [deckId])
  const speak = useGermanSpeech()
  // Read through a ref so voices finishing loading does not replay the current word.
  const speakRef = useRef(speak)
  speakRef.current = speak
  const [queue, setQueue] = useState<StudyQueue | null>(null)
  const [note, setNote] = useState<Note | undefined>()
  const [revealed, setRevealed] = useState(false)
  const [undo, setUndo] = useState<UndoToken | null>(null)
  const [busy, setBusy] = useState(false)
  const [reviewedToday, setReviewedToday] = useState(0)

  const load = useCallback(
    async (pinned?: CardRow) => {
      const d = await db.decks.get(deckId)
      if (!d) return
      const now = new Date()
      const q = await buildQueue(d, now)
      if (pinned) q.cards = [pinned, ...q.cards.filter((c) => c.id !== pinned.id)]
      setNote(q.cards[0] ? await db.notes.get(q.cards[0].noteId) : undefined)
      setReviewedToday(
        await db.reviewLogs.where('reviewedAt').aboveOrEqual(studyDayStart(now).getTime()).filter((l) => l.deckId === deckId).count(),
      )
      setQueue(q)
    },
    [deckId],
  )

  useEffect(() => {
    load()
  }, [load])

  const card = queue?.cards[0]
  const faces = useMemo(() => (card && note && deck ? cardFaces(note, card.side, deck.settings) : null), [card, note, deck])
  const intervals = useMemo(() => (card && revealed ? previewIntervals(card, new Date()) : null), [card, revealed])

  // Refresh when the app comes back to the foreground (e.g. the next morning), unless an answer is showing.
  const revealedRef = useRef(revealed)
  revealedRef.current = revealed
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && !revealedRef.current) load()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])

  // Waiting for a learning card: check again every 30 s.
  useEffect(() => {
    if (!queue || queue.cards.length || queue.nextLearningDue == null) return
    const id = setInterval(() => load(), 30_000)
    return () => clearInterval(id)
  }, [queue, load])

  // Auto-play German when it becomes visible.
  useEffect(() => {
    if (!deck?.settings.autoPlayAudio || !speakRef.current || !faces) return
    const german = (revealed ? faces.back : faces.front).find((f) => f.kind === 'german')
    if (german) speakRef.current(german.text)
  }, [deck?.settings.autoPlayAudio, faces, revealed])

  const answer = useCallback(
    async (r: Rating) => {
      if (!card || busy) return
      setBusy(true)
      try {
        setUndo(await answerCard(card.id, r, new Date()))
        setRevealed(false)
        await load()
      } finally {
        setBusy(false)
      }
    },
    [card, busy, load],
  )

  const doUndo = useCallback(async () => {
    if (!undo || busy) return
    setBusy(true)
    try {
      await undoAnswer(undo)
      const pinned = undo.before
      setUndo(null)
      setRevealed(false)
      await load(pinned)
    } finally {
      setBusy(false)
    }
  }, [undo, busy, load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        doUndo()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || !card) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (revealed) answer(3)
        else setRevealed(true)
      } else if (revealed && ['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault()
        answer(Number(e.key) as Rating)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [card, revealed, answer, doUndo])

  if (deck === undefined || !queue) return null
  if (deck === null) return <p>Deck not found.</p>

  return (
    <div className="study">
      <div className="study-head">
        <Link to="/" aria-label="Back to decks">
          ←
        </Link>
        <strong className="grow">{deck.name}</strong>
        <span className="counts" aria-label="Remaining: new, learning, review">
          <span className="count-new">{queue.counts.new}</span> + <span className="count-learn">{queue.counts.learning}</span> +{' '}
          <span className="count-review">{queue.counts.review}</span>
        </span>
        <button className="btn-small" onClick={doUndo} disabled={!undo || busy} title="Undo (Ctrl+Z)">
          ↶ Undo
        </button>
      </div>

      {card && faces ? (
        <>
          <CardView front={faces.front} back={faces.back} revealed={revealed} speak={speak} />
          <div className="answer-bar">
            {!revealed ? (
              <button className="btn-primary show-answer" onClick={() => setRevealed(true)}>
                Show answer
              </button>
            ) : (
              <div className="ratings">
                {RATINGS.map(({ r, label, cls }) => (
                  <button key={r} className={cls} onClick={() => answer(r)} disabled={busy}>
                    {label}
                    <small>{intervals?.[r]}</small>
                  </button>
                ))}
              </div>
            )}
            <p className="kbd-hint muted small">Space: show / Good · 1–4: rate · Ctrl+Z: undo</p>
          </div>
        </>
      ) : queue.nextLearningDue != null ? (
        <div className="done panel">
          <div className="big">⏳</div>
          <p>Next card in {formatInterval(queue.nextLearningDue - Date.now())}.</p>
          <p className="muted small">Reviewed today: {reviewedToday}</p>
          <Link to="/">Back to decks</Link>
        </div>
      ) : (
        <div className="done panel">
          <div className="big">🎉</div>
          <h2>Done for today</h2>
          <p className="muted">Reviewed today: {reviewedToday}</p>
          <Link to="/">Back to decks</Link>
        </div>
      )}
    </div>
  )
}
