import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyDoc, diffDocs, docFromState, isEmptyDiff, merge3, type SyncDoc } from './doc.ts'
import { logFromRow, logToRow, planFromRow, planToRow } from './rows.ts'
import { initialState, reducer } from '../store.ts'
import type { LogEntry } from '../types.ts'

const now = new Date(2026, 11, 15, 10).getTime()
const log = (id: string, text = id): LogEntry => ({ id, ts: now, text, emotion: 'calm', shouldDo: false })
const doc = (logs: LogEntry[], startedAt: number | null = 1): SyncDoc => ({
  startedAt, logs: Object.fromEntries(logs.map((l) => [l.id, l])), plans: {}, rewards: {}, claims: {},
})

test('rows round-trip without spurious diffs', () => {
  const s = reducer(initialState(), { type: 'seedSample', now })
  const l = s.logs[0]
  assert.deepEqual(logFromRow(logToRow('u', l)), l)
  const plan = { week: 1, items: [{ id: 'a', title: 'x', perWeek: 2 }], capLock: true, unlocked: false, source: 'downscale' as const, createdAt: now }
  assert.deepEqual(planFromRow(planToRow('u', plan)), plan)
  // undefined vs absent optional fields must not count as a change
  assert.ok(isEmptyDiff(diffDocs(doc([{ ...log('a'), outcome: undefined }]), doc([log('a')]))))
})

test('both devices add rows offline → union', () => {
  const base = doc([log('a')])
  const m = merge3(base, doc([log('a'), log('b')]), doc([log('a'), log('c')]))
  assert.deepEqual(Object.keys(m.logs).sort(), ['a', 'b', 'c'])
})

test('delete on one side propagates, edit on the other side wins over stale copy', () => {
  const base = doc([log('a'), log('b')])
  const m = merge3(base, doc([log('b', 'edited')]), doc([log('a'), log('b')]))
  assert.deepEqual(Object.keys(m.logs), ['b'])
  assert.equal(m.logs.b.text, 'edited')
  const m2 = merge3(base, doc([log('a'), log('b')]), doc([log('a')]))
  assert.deepEqual(Object.keys(m2.logs), ['a'])
})

test('fresh device adopts the account instead of duplicating default rewards', () => {
  const fresh = docFromState(initialState())
  const remote = doc([log('a')], 123)
  assert.deepEqual(merge3(null, fresh, remote), remote)
})

test('first sync of a used device pushes its data', () => {
  const local = doc([log('a')], 5)
  const m = merge3(null, local, doc([], null))
  const d = diffDocs(doc([], null), m)
  assert.equal(d.upserts.logs.length, 1)
  assert.deepEqual(d.startedAt, { value: 5 })
})

test('doc ⇄ state keeps dayOffset and sorting', () => {
  const s = { ...reducer(initialState(), { type: 'seedSample', now }), dayOffset: 3 }
  const back = applyDoc(s, docFromState(s))
  assert.equal(back.dayOffset, 3)
  assert.deepEqual(back.logs.map((l) => l.id), s.logs.map((l) => l.id))
})
