import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { TABLES, type DocDiff, type SyncDoc } from './doc.ts'
import {
  claimFromRow, claimToRow, logFromRow, logToRow, planFromRow, planToRow, rewardFromRow, rewardToRow,
  startedFromRow, startedToRow, type ClaimRow, type LogRow, type PlanRow, type ProfileRow, type RewardRow,
} from './rows.ts'
import type { LogEntry, Reward, RewardClaim, WeekPlan } from '../types.ts'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

/** null when the build has no Supabase config → the app stays local-only. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null

const TABLE_NAME = { logs: 'me_logs', plans: 'me_plans', rewards: 'me_rewards', claims: 'me_reward_claims' } as const

function check<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}

export async function pullDoc(sb: SupabaseClient, uid: string): Promise<SyncDoc> {
  const [profile, logs, plans, rewards, claims] = await Promise.all([
    sb.from('me_profiles').select('user_id, started_at').eq('user_id', uid).maybeSingle(),
    sb.from('me_logs').select('user_id, id, ts, text, emotion, should_do, plan_item_id, outcome').eq('user_id', uid),
    sb.from('me_plans').select('user_id, week, items, cap_lock, unlocked, source, created_at').eq('user_id', uid),
    sb.from('me_rewards').select('user_id, id, title').eq('user_id', uid),
    sb.from('me_reward_claims').select('user_id, id, week, reward_title, memo, ts').eq('user_id', uid),
  ])
  const index = <T, R>(rows: R[], from: (r: R) => T, k: (t: T) => string) =>
    Object.fromEntries(rows.map(from).map((t) => [k(t), t]))
  return {
    startedAt: startedFromRow(check(profile) as ProfileRow | null),
    logs: index<LogEntry, LogRow>(check(logs) as LogRow[], logFromRow, (l) => l.id),
    plans: index<WeekPlan, PlanRow>(check(plans) as PlanRow[], planFromRow, (p) => String(p.week)),
    rewards: index<Reward, RewardRow>(check(rewards) as RewardRow[], rewardFromRow, (r) => r.id),
    claims: index<RewardClaim, ClaimRow>(check(claims) as ClaimRow[], claimFromRow, (c) => c.id),
  }
}

export async function pushDiff(sb: SupabaseClient, uid: string, d: DocDiff): Promise<void> {
  if (d.startedAt) check(await sb.from('me_profiles').upsert(startedToRow(uid, d.startedAt.value)))

  const toRow = {
    logs: (x: LogEntry) => logToRow(uid, x),
    plans: (x: WeekPlan) => planToRow(uid, x),
    rewards: (x: Reward) => rewardToRow(uid, x),
    claims: (x: RewardClaim) => claimToRow(uid, x),
  }
  for (const t of TABLES) {
    const table = TABLE_NAME[t]
    const keyCol = t === 'plans' ? 'week' : 'id'
    const ups = d.upserts[t] as never[]
    if (ups.length) {
      const rows = ups.map((x) => (toRow[t] as (v: never) => object)(x))
      check(await sb.from(table).upsert(rows, { onConflict: `user_id,${keyCol}` }))
    }
    const dels = d.deletes[t]
    if (dels.length) {
      const ids = t === 'plans' ? dels.map(Number) : dels
      check(await sb.from(table).delete().eq('user_id', uid).in(keyCol, ids))
    }
  }
}

// Last doc this device and the server agreed on, per account.
const baseKey = (uid: string) => `me-tracking/v1/sync-base/${uid}`
export function loadBase(uid: string): SyncDoc | null {
  try {
    const raw = localStorage.getItem(baseKey(uid))
    return raw ? (JSON.parse(raw) as SyncDoc) : null
  } catch {
    return null
  }
}
export function saveBase(uid: string, doc: SyncDoc) {
  try {
    localStorage.setItem(baseKey(uid), JSON.stringify(doc))
  } catch {
    /* ignore */
  }
}
