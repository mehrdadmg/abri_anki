export const ROLLOVER_HOUR = 4
export const DAY_MS = 86_400_000

/** Start of the study day containing `now`: the latest local 04:00 that is <= now. */
export function studyDayStart(now: Date): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), ROLLOVER_HOUR)
  if (start.getTime() > now.getTime()) start.setDate(start.getDate() - 1)
  return start
}

const oneDecimal = (n: number) => String(Math.round(n * 10) / 10)

export function formatInterval(ms: number): string {
  const min = ms / 60_000
  if (min < 1) return '<1m'
  if (min < 60) return `${Math.round(min)}m`
  const hours = min / 60
  if (hours < 24) return `${Math.round(hours)}h`
  const days = hours / 24
  if (days < 30) return `${Math.round(days)}d`
  if (days < 365) return `${oneDecimal(days / 30)}mo`
  return `${oneDecimal(days / 365)}y`
}
