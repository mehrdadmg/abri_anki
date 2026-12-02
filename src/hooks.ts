import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from './db/db'
import { getAppSettings } from './db/repo'
import type { Deck } from './db/types'
import { buildQueue, type StudyQueue } from './study/scheduler'

export function useDecks(): Deck[] | undefined {
  return useLiveQuery(() => db.decks.toArray().then((d) => d.sort((a, b) => a.createdAt - b.createdAt)), [])
}

/** Re-renders every minute so time-based counts (due, rollover) stay fresh. */
export function useMinuteTick(): number {
  const [tick, setTick] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 60_000)
    const onFocus = () => setTick(Date.now())
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [])
  return tick
}

export function useDeckQueues(decks: Deck[] | undefined): Map<string, StudyQueue> | undefined {
  const tick = useMinuteTick()
  return useLiveQuery(
    async () => {
      if (!decks) return undefined
      // Touch the tables so the live query re-runs when cards or logs change.
      await db.cards.count()
      await db.reviewLogs.count()
      const queues = await Promise.all(decks.map((d) => buildQueue(d, new Date())))
      return new Map(decks.map((d, i) => [d.id, queues[i]]))
    },
    [decks, tick],
  )
}

export function useApplyAppSettings(): void {
  const settings = useLiveQuery(getAppSettings, [])
  const [systemDark, setSystemDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false)
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!mq) return
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  useEffect(() => {
    if (!settings) return
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark)
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.documentElement.style.setProperty('--font-scale', String(settings.fontScale))
  }, [settings, systemDark])
}

export const BACKUP_REMINDER_DAYS = 7

/** Whether to nudge the user to export a backup: there is data, and no export in the last 7 days. */
export function useBackupReminder(): { lastExportAt: number | null; stale: boolean } | undefined {
  return useLiveQuery(async () => {
    const lastExportAt = (await db.meta.get('lastExportAt'))?.value as number | undefined
    const hasData = (await db.notes.count()) > 0
    const stale = hasData && (lastExportAt == null || Date.now() - lastExportAt > BACKUP_REMINDER_DAYS * 86_400_000)
    return { lastExportAt: lastExportAt ?? null, stale }
  }, [])
}
