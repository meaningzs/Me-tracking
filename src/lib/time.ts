import type { TimeOfDay } from './types.ts'

export const DAY = 86_400_000

export function startOfDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Calendar-day difference (DST-safe via rounding). */
export function dayIndex(ts: number, startedAt: number): number {
  return Math.round((startOfDay(ts) - startedAt) / DAY)
}

export function weekOf(ts: number, startedAt: number): number {
  return Math.floor(dayIndex(ts, startedAt) / 7)
}

export function addDays(ts: number, days: number): number {
  const d = new Date(ts)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

export function timeOfDay(ts: number): TimeOfDay {
  const h = new Date(ts).getHours()
  if (h >= 5 && h < 11) return 'morning'
  if (h >= 11 && h < 17) return 'afternoon'
  if (h >= 17 && h < 22) return 'evening'
  return 'night'
}

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  morning: '아침',
  afternoon: '낮',
  evening: '저녁',
  night: '밤',
}

export function fmtTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
export function fmtDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`
}
export function fmtShortDate(ts: number): string {
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
export function weekdayLabel(ts: number): string {
  return WEEKDAYS[new Date(ts).getDay()]
}
