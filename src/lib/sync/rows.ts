import type { EmotionId, LogEntry, Outcome, PlanItem, PlanSource, Reward, RewardClaim, WeekPlan } from '../types.ts'

// DB row shapes (snake_case, timestamptz as ISO strings) ⇄ app objects (ms timestamps).

const iso = (ms: number) => new Date(ms).toISOString()
const ms = (s: string) => Date.parse(s)

export interface LogRow { user_id: string; id: string; ts: string; text: string; emotion: EmotionId; should_do: boolean; plan_item_id: string | null; outcome: Outcome | null }
export interface PlanRow { user_id: string; week: number; items: PlanItem[]; cap_lock: boolean; unlocked: boolean; source: PlanSource; created_at: string }
export interface RewardRow { user_id: string; id: string; title: string }
export interface ClaimRow { user_id: string; id: string; week: number; reward_title: string; memo: string; ts: string }
export interface ProfileRow { user_id: string; started_at: string | null }

export const logToRow = (uid: string, l: LogEntry): LogRow => ({
  user_id: uid, id: l.id, ts: iso(l.ts), text: l.text, emotion: l.emotion, should_do: l.shouldDo,
  plan_item_id: l.planItemId ?? null, outcome: l.outcome ?? null,
})
export const logFromRow = (r: LogRow): LogEntry => ({
  id: r.id, ts: ms(r.ts), text: r.text, emotion: r.emotion, shouldDo: r.should_do,
  ...(r.plan_item_id ? { planItemId: r.plan_item_id } : {}),
  ...(r.outcome ? { outcome: r.outcome } : {}),
})

export const planToRow = (uid: string, p: WeekPlan): PlanRow => ({
  user_id: uid, week: p.week, items: p.items, cap_lock: p.capLock, unlocked: p.unlocked, source: p.source, created_at: iso(p.createdAt),
})
export const planFromRow = (r: PlanRow): WeekPlan => ({
  week: r.week, items: r.items, capLock: r.cap_lock, unlocked: r.unlocked, source: r.source, createdAt: ms(r.created_at),
})

export const rewardToRow = (uid: string, r: Reward): RewardRow => ({ user_id: uid, id: r.id, title: r.title })
export const rewardFromRow = (r: RewardRow): Reward => ({ id: r.id, title: r.title })

export const claimToRow = (uid: string, c: RewardClaim): ClaimRow => ({
  user_id: uid, id: c.id, week: c.week, reward_title: c.rewardTitle, memo: c.memo, ts: iso(c.ts),
})
export const claimFromRow = (r: ClaimRow): RewardClaim => ({ id: r.id, week: r.week, rewardTitle: r.reward_title, memo: r.memo, ts: ms(r.ts) })

export const startedFromRow = (r: ProfileRow | null) => (r?.started_at ? ms(r.started_at) : null)
export const startedToRow = (uid: string, startedAt: number | null): ProfileRow => ({
  user_id: uid, started_at: startedAt == null ? null : iso(startedAt),
})
