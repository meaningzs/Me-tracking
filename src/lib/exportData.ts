import { EMOTION_MAP } from './emotions.ts'
import { TIME_OF_DAY_LABEL, timeOfDay, weekOf } from './time.ts'
import type { AppState } from './types.ts'

const OUTCOME_LABEL = { done: '했어요', tensec: '10초 시작', pass: '오늘은 패스' } as const

const pad = (n: number) => String(n).padStart(2, '0')
/** Local date/time, not UTC: a log at 23:30 must export as that day. */
export const localDate = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const localTime = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}` }

const cell = (v: string | number) => {
  const s = String(v)
  // Quote when needed; neutralise leading =+-@ so spreadsheets don't run it as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}
const row = (cols: (string | number)[]) => cols.map(cell).join(',')

/** All logs as CSV (UTF-8 with BOM so Excel shows Korean correctly). */
export function logsToCsv(state: AppState): string {
  const plans = state.plans
  const lines = [row(['날짜', '시각', '주차', '시간대', '기록', '감정', '해야 했던 일', '계획 항목', '결과'])]
  for (const l of state.logs) {
    const week = state.startedAt == null ? '' : weekOf(l.ts, state.startedAt) + 1
    const planItem = l.planItemId
      ? Object.values(plans).flatMap((p) => p.items).find((i) => i.id === l.planItemId)?.title ?? ''
      : ''
    lines.push(row([
      localDate(l.ts), localTime(l.ts), week, TIME_OF_DAY_LABEL[timeOfDay(l.ts)], l.text,
      EMOTION_MAP[l.emotion].label, l.shouldDo ? 'Y' : '', planItem, l.outcome ? OUTCOME_LABEL[l.outcome] : '',
    ]))
  }
  return '﻿' + lines.join('\r\n') + '\r\n'
}

/** Full backup: everything the app stores, as-is. */
export function stateToJson(state: AppState, now: number): string {
  return JSON.stringify({ app: 'me-tracking', exportedAt: new Date(now).toISOString(), data: state }, null, 2)
}

/** Readable diary-style text, grouped by day. */
export function logsToText(state: AppState): string {
  const out: string[] = []
  let day = ''
  for (const l of state.logs) {
    const d = localDate(l.ts)
    if (d !== day) { out.push('', `## ${d}`); day = d }
    const e = EMOTION_MAP[l.emotion]
    out.push(`- ${localTime(l.ts)} ${l.text} · ${e.emoji} ${e.label}${l.outcome ? ` · ${OUTCOME_LABEL[l.outcome]}` : ''}`)
  }
  for (const c of state.claims) out.push('', `🎁 ${c.week + 1}주차 보상: ${c.rewardTitle}${c.memo ? ` — “${c.memo}”` : ''}`)
  return out.join('\n').trim() + '\n'
}
