import { BURNOUT_EMOTIONS, EMOTION_MAP } from './emotions.ts'
import { DAY, timeOfDay, weekOf } from './time.ts'
import type { AppState, EmotionId, LogEntry, PlanItem, PlanSource, TimeOfDay, WeekPlan } from './types.ts'

export const normalizeKey = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

export function logsForWeek(logs: LogEntry[], startedAt: number, week: number): LogEntry[] {
  return logs.filter((l) => weekOf(l.ts, startedAt) === week)
}

export function weekRange(startedAt: number, week: number): [number, number] {
  return [startedAt + week * 7 * DAY, startedAt + (week + 1) * 7 * DAY]
}

function mode<T extends string>(values: T[]): T | undefined {
  const counts = new Map<T, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  let best: T | undefined
  let bestN = 0
  for (const [v, n] of counts) if (n > bestN) [best, bestN] = [v, n]
  return best
}

export const planLoad = (items: Pick<PlanItem, 'perWeek'>[]) => items.reduce((s, i) => s + i.perWeek, 0)

/** How much the "늘리고 싶어서 죽을 것 같아요" unlock adds on top of the proposed load. */
export const unlockBonus = (baseLoad: number) => Math.max(1, Math.ceil(baseLoad * 0.15))

/**
 * Hard cap for editing a proposed plan. Anchored to the *proposed* load, not
 * last week's: after a downscale proposal the user must not be able to quietly
 * raise the plan back to last week's load without the overload modal.
 */
export const planAllowance = (baseLoad: number, unlocked: boolean) =>
  Math.max(baseLoad, 1) + (unlocked ? unlockBonus(baseLoad) : 0)

/**
 * A plan saved mid-week only has the remaining days to run, so scale each
 * weekly target down to what fits. Without this a 주 7회 item created on
 * day 4 is impossible from the start.
 */
export function prorateItems<T extends Pick<PlanItem, 'perWeek'>>(items: T[], remainingDays: number): T[] {
  const days = Math.min(7, Math.max(1, remainingDays))
  if (days >= 7) return items
  return items.map((i) => ({ ...i, perWeek: Math.max(1, Math.ceil((i.perWeek * days) / 7)) }))
}

// ---------- STEP 2: 현실 기준선 ----------

export interface BaselineItem {
  key: string
  title: string
  count: number
  timeOfDay?: TimeOfDay
  emotion?: EmotionId
}

/** Things the user thought they "should do" and actually did, grouped by text. */
export function buildBaseline(logs: LogEntry[]): BaselineItem[] {
  const groups = new Map<string, LogEntry[]>()
  for (const l of logs) {
    if (!l.shouldDo || l.outcome === 'pass') continue
    const key = normalizeKey(l.text)
    if (!key) continue
    groups.set(key, [...(groups.get(key) ?? []), l])
  }
  return [...groups.entries()]
    .map(([key, ls]) => ({
      key,
      title: ls[ls.length - 1].text.trim(),
      count: ls.length,
      timeOfDay: mode(ls.map((l) => timeOfDay(l.ts))),
      emotion: mode(ls.map((l) => l.emotion)),
    }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
}

// ---------- 감정-행동 매핑 ----------

export interface EmotionActionRow {
  title: string
  count: number
  dominant: EmotionId
  valence: number
}

export function emotionActionMap(logs: LogEntry[]): { positive: EmotionActionRow[]; negative: EmotionActionRow[] } {
  const groups = new Map<string, LogEntry[]>()
  for (const l of logs) {
    const key = normalizeKey(l.text)
    if (key) groups.set(key, [...(groups.get(key) ?? []), l])
  }
  const rows: EmotionActionRow[] = [...groups.values()].map((ls) => ({
    title: ls[ls.length - 1].text.trim(),
    count: ls.length,
    dominant: mode(ls.map((l) => l.emotion))!,
    valence: ls.reduce((s, l) => s + EMOTION_MAP[l.emotion].valence, 0) / ls.length,
  }))
  const byWeight = (a: EmotionActionRow, b: EmotionActionRow) => Math.abs(b.valence) * b.count - Math.abs(a.valence) * a.count
  return {
    positive: rows.filter((r) => r.valence >= 0.3).sort(byWeight).slice(0, 5),
    negative: rows.filter((r) => r.valence <= -0.3).sort(byWeight).slice(0, 5),
  }
}

export function emotionCounts(logs: LogEntry[]): Record<EmotionId, number> {
  const out = { calm: 0, proud: 0, excited: 0, meh: 0, anxious: 0, irritated: 0, tired: 0, down: 0 }
  for (const l of logs) out[l.emotion]++
  return out
}

// ---------- STEP 4 / N: 실행 리뷰 ----------

export interface ItemReview {
  item: PlanItem
  done: number
  passes: number
}

export interface PlanReview {
  items: ItemReview[]
  totalTarget: number
  totalDone: number
  achieved: boolean
  highPerformance: boolean
}

export const isCompletion = (l: LogEntry) => l.outcome === 'done' || l.outcome === 'tensec'

export function reviewPlan(plan: WeekPlan, weekLogs: LogEntry[]): PlanReview {
  const items = plan.items.map((item) => {
    const mine = weekLogs.filter((l) => l.planItemId === item.id)
    return { item, done: mine.filter(isCompletion).length, passes: mine.filter((l) => l.outcome === 'pass').length }
  })
  const totalTarget = planLoad(plan.items)
  const totalDone = items.reduce((s, r) => s + Math.min(r.done, r.item.perWeek), 0)
  const rawDone = items.reduce((s, r) => s + r.done, 0)
  return {
    items,
    totalTarget,
    totalDone,
    achieved: totalTarget > 0 && items.every((r) => r.done >= r.item.perWeek),
    highPerformance: totalTarget > 0 && rawDone >= Math.max(totalTarget + 2, Math.ceil(totalTarget * 1.3)),
  }
}

// ---------- 번아웃 감지 ----------

export interface BurnoutSignal {
  signals: number
  total: number
  flagged: boolean
}

export function burnoutSignal(logs: LogEntry[]): BurnoutSignal {
  const signals = logs.filter((l) => BURNOUT_EMOTIONS.includes(l.emotion)).length
  const total = logs.length
  return { signals, total, flagged: total >= 3 && (signals / total >= 0.35 || signals >= 6) }
}

// ---------- STEP 3 / N: 다음 계획 제안 ----------

export type PlanMode = 'baseline' | 'keep' | 'downscale-missed' | 'downscale-burnout'

export interface PlanContext {
  week: number
  mode: PlanMode
  baseItems: PlanItem[]
  source: PlanSource
  capLock: boolean
  /** Reference load for "더 많은 할 일" detection */
  lastLoad: number
  /** Whether the "늘리고 싶어서 죽을 것 같아요" unlock is offered */
  canUnlock: boolean
  baseline?: BaselineItem[]
  review?: PlanReview
  burnout: BurnoutSignal
}

let idSeq = 0
export const uid = () => `${Date.now().toString(36)}${(idSeq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export function planContext(state: AppState, week: number): PlanContext {
  const startedAt = state.startedAt!
  const prevLogs = logsForWeek(state.logs, startedAt, week - 1)
  const burnout = burnoutSignal(prevLogs)
  const prevPlan = state.plans[week - 1]

  if (!prevPlan) {
    const baseline = buildBaseline(prevLogs)
    const baseItems = baseline.map((b) => ({ id: uid(), title: b.title, perWeek: Math.min(7, b.count), timeOfDay: b.timeOfDay }))
    return {
      week, mode: 'baseline', baseItems, source: 'clone', capLock: false,
      // No unlock yet: the first plan is the observed baseline, exactly.
      // Growing is only offered after a week of actually keeping a plan.
      lastLoad: planLoad(baseItems), canUnlock: false, baseline, burnout,
    }
  }

  const review = reviewPlan(prevPlan, prevLogs)
  const lastLoad = planLoad(prevPlan.items)
  const copy = (perWeek: (r: ItemReview) => number) =>
    review.items.map((r) => ({ ...r.item, id: uid(), perWeek: perWeek(r) }))

  if (!review.achieved) {
    return {
      week, mode: 'downscale-missed', source: 'downscale', capLock: true, lastLoad, canUnlock: false, review, burnout,
      baseItems: copy((r) => Math.max(1, Math.min(r.item.perWeek, r.done))),
    }
  }
  if (burnout.flagged) {
    return {
      week, mode: 'downscale-burnout', source: 'downscale', capLock: true, lastLoad, canUnlock: false, review, burnout,
      baseItems: copy((r) => Math.max(1, r.item.perWeek - 1)),
    }
  }
  return {
    week, mode: 'keep', source: 'clone', capLock: false, lastLoad, canUnlock: true, review, burnout,
    baseItems: copy((r) => r.item.perWeek),
  }
}

// ---------- 의미부여 회고 카드 ----------

export function meaningCard(review: PlanReview, weekLogs: LogEntry[]): string[] {
  const lines: string[] = []
  const top = [...review.items].sort((a, b) => b.done - a.done)[0]
  if (top && top.done > 0) {
    lines.push(`이번 주 '${top.item.title}'을(를) ${top.done}번 해냈어요. 몸이 이 행동을 기억하기 시작했다는 뜻이에요.`)
  }
  const tensec = weekLogs.filter((l) => l.outcome === 'tensec').length
  if (tensec > 0) lines.push(`하기 싫은 순간에도 ${tensec}번이나 '딱 10초'로 문을 열었어요. 시작하는 힘이 자라고 있어요.`)
  const passes = weekLogs.filter((l) => l.outcome === 'pass').length
  if (passes > 0) lines.push(`${passes}번은 스스로에게 쉬어갈 틈을 줬어요. 패스도 나를 돌보는 선택이에요.`)
  const proud = weekLogs.filter((l) => l.emotion === 'proud' || l.emotion === 'calm').length
  if (proud > 0) lines.push(`평온하거나 뿌듯했던 순간이 ${proud}번 있었어요. 그 순간들이 이번 주의 진짜 보상이에요.`)
  const small = weekLogs.filter((l) => !l.planItemId).length
  if (small > 0) lines.push(`계획 밖의 사소한 기록도 ${small}개. 나를 들여다본 시간 자체가 의미 있어요.`)
  if (lines.length === 0) lines.push('기록을 이어간 것만으로도 충분해요. 다음 주도 지금처럼만.')
  return lines
}
