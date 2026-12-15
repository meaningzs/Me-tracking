import type { AppState, LogEntry, Reward, RewardClaim, WeekPlan } from '../types.ts'

/**
 * The synced subset of AppState, keyed by id so it can be merged table by table.
 * dayOffset (prototype time travel) stays on the device.
 */
export interface SyncDoc {
  startedAt: number | null
  logs: Record<string, LogEntry>
  plans: Record<string, WeekPlan>
  rewards: Record<string, Reward>
  claims: Record<string, RewardClaim>
}

export type Table = 'logs' | 'plans' | 'rewards' | 'claims'
export const TABLES: Table[] = ['logs', 'plans', 'rewards', 'claims']

const byId = <T,>(list: T[], key: (t: T) => string) => Object.fromEntries(list.map((x) => [key(x), x]))

export function docFromState(s: AppState): SyncDoc {
  return {
    startedAt: s.startedAt,
    logs: byId(s.logs, (l) => l.id),
    plans: byId(Object.values(s.plans), (p) => String(p.week)),
    rewards: byId(s.rewards, (r) => r.id),
    claims: byId(s.claims, (c) => c.id),
  }
}

export function applyDoc(s: AppState, d: SyncDoc): AppState {
  return {
    ...s,
    startedAt: d.startedAt,
    logs: Object.values(d.logs).sort((a, b) => a.ts - b.ts),
    plans: Object.fromEntries(Object.values(d.plans).map((p) => [p.week, p])),
    rewards: Object.values(d.rewards),
    claims: Object.values(d.claims).sort((a, b) => a.ts - b.ts),
  }
}

/** Key-order independent, ignores undefined/null fields (absent ≡ null after a DB round trip). */
export function canon(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (typeof v === 'object') {
    const entries = Object.entries(v as Record<string, unknown>)
      .filter(([, x]) => x !== undefined && x !== null)
      .sort(([a], [b]) => (a < b ? -1 : 1))
    return `{${entries.map(([k, x]) => `${JSON.stringify(k)}:${canon(x)}`).join(',')}}`
  }
  return JSON.stringify(v)
}
const same = (a: unknown, b: unknown) => canon(a) === canon(b)

function pick<T>(base: T | undefined, local: T | undefined, remote: T | undefined, hadBase: boolean): T | undefined {
  if (!hadBase) return local ?? remote // created on one side (or both: local wins)
  if (!same(local, base)) return local // local edit/delete since last sync wins
  return remote // otherwise take whatever the other device did
}

/**
 * Three-way merge. `base` is the last doc both sides agreed on (null on a device's first sync).
 * Local changes since base win over remote ones, per row.
 */
export function merge3(base: SyncDoc | null, local: SyncDoc, remote: SyncDoc): SyncDoc {
  // A fresh device that hasn't started yet just adopts the account's data
  // (otherwise its default reward list would be duplicated into the account).
  if (!base && local.startedAt == null && remote.startedAt != null) return remote

  const out: SyncDoc = {
    startedAt: base
      ? (pick(base.startedAt ?? undefined, local.startedAt ?? undefined, remote.startedAt ?? undefined, true) ?? null)
      : (local.startedAt ?? remote.startedAt),
    logs: {}, plans: {}, rewards: {}, claims: {},
  }
  for (const t of TABLES) {
    const b = (base?.[t] ?? {}) as Record<string, unknown>
    const l = local[t] as Record<string, unknown>
    const r = remote[t] as Record<string, unknown>
    for (const k of new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)])) {
      const v = pick(b[k], l[k], r[k], k in b)
      if (v !== undefined) (out[t] as Record<string, unknown>)[k] = v
    }
  }
  return out
}

export interface DocDiff {
  startedAt?: { value: number | null }
  upserts: { [T in Table]: SyncDoc[T][string][] }
  deletes: Record<Table, string[]>
}

/** What has to be written to turn `from` into `to`. */
export function diffDocs(from: SyncDoc, to: SyncDoc): DocDiff {
  const d: DocDiff = {
    upserts: { logs: [], plans: [], rewards: [], claims: [] },
    deletes: { logs: [], plans: [], rewards: [], claims: [] },
  }
  if (from.startedAt !== to.startedAt) d.startedAt = { value: to.startedAt }
  for (const t of TABLES) {
    const f = from[t] as Record<string, unknown>
    const n = to[t] as Record<string, unknown>
    for (const [k, v] of Object.entries(n)) if (!same(f[k], v)) (d.upserts[t] as unknown[]).push(v)
    for (const k of Object.keys(f)) if (!(k in n)) d.deletes[t].push(k)
  }
  return d
}

export const isEmptyDiff = (d: DocDiff) =>
  !d.startedAt && TABLES.every((t) => d.upserts[t].length === 0 && d.deletes[t].length === 0)

export const docsEqual = (a: SyncDoc, b: SyncDoc) => isEmptyDiff(diffDocs(a, b))
