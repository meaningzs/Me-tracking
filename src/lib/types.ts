export type EmotionId = 'calm' | 'proud' | 'excited' | 'meh' | 'anxious' | 'irritated' | 'tired' | 'down'
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night'
export type Outcome = 'done' | 'tensec' | 'pass'

export interface LogEntry {
  id: string
  ts: number
  text: string
  emotion: EmotionId
  /** "해야 한다고 생각했던 일" — feeds the baseline report */
  shouldDo: boolean
  planItemId?: string
  outcome?: Outcome
}

export interface PlanItem {
  id: string
  title: string
  perWeek: number
  timeOfDay?: TimeOfDay
}

export type PlanSource = 'clone' | 'downscale' | 'custom'

export interface WeekPlan {
  week: number
  items: PlanItem[]
  /** Cap Lock: once a target is reached, further completions are locked. Enabled for downscaled plans. */
  capLock: boolean
  /** User held the "늘리고 싶어서 죽을 것 같아요" button for this plan */
  unlocked: boolean
  source: PlanSource
  createdAt: number
}

export interface Reward {
  id: string
  title: string
}

export interface RewardClaim {
  id: string
  week: number
  rewardTitle: string
  memo: string
  ts: number
}

export interface AppState {
  version: 1
  /** Local midnight (ms) of day 0. null until onboarding completes. */
  startedAt: number | null
  /** Prototype time travel, in days */
  dayOffset: number
  logs: LogEntry[]
  plans: Record<number, WeekPlan>
  rewards: Reward[]
  claims: RewardClaim[]
}
