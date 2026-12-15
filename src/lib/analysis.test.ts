import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildBaseline, burnoutSignal, planAllowance, planContext, planLoad, prorateItems, reviewPlan } from './analysis.ts'
import { initialState, reducer } from './store.ts'
import { addDays, startOfDay, weekOf } from './time.ts'
import type { LogEntry, WeekPlan } from './types.ts'

const now = new Date(2026, 11, 15, 10).getTime()

test('sample seed fills exactly one observation week before today', () => {
  const s = reducer(initialState(), { type: 'seedSample', now })
  assert.equal(weekOf(now, s.startedAt!), 1)
  assert.ok(s.logs.length > 30)
  assert.ok(s.logs.every((l) => weekOf(l.ts, s.startedAt!) === 0))
})

test('baseline counts only should-do items', () => {
  const s = reducer(initialState(), { type: 'seedSample', now })
  const b = buildBaseline(s.logs)
  assert.deepEqual(b.map((x) => [x.title, x.count]), [
    ['물 한 잔 마시기', 6], ['10분 산책', 4], ['메일 정리', 3], ['설거지', 3], ['책 5쪽 읽기', 2],
  ])
  const ctx = planContext(s, 1)
  assert.equal(ctx.mode, 'baseline')
  assert.equal(ctx.lastLoad, 18)
  assert.equal(ctx.canUnlock, false) // first plan = observed baseline, no growing yet
})

function withPlan(done: number, emotions: LogEntry['emotion'][] = ['calm']) {
  let s = { ...initialState(), startedAt: startOfDay(addDays(now, -14)) }
  const plan: WeekPlan = { week: 1, items: [{ id: 'a', title: '산책', perWeek: 4 }], capLock: false, unlocked: false, source: 'clone', createdAt: 0 }
  s = reducer(s, { type: 'setPlan', plan })
  for (let i = 0; i < done; i++) {
    s = reducer(s, { type: 'addLog', log: { ts: addDays(s.startedAt, 7 + i) + 3.6e7, text: '산책', emotion: emotions[i % emotions.length], shouldDo: true, planItemId: 'a', outcome: 'done' } })
  }
  return s
}

test('missed week → automatic downscale with cap lock, no unlock', () => {
  const ctx = planContext(withPlan(2), 2)
  assert.equal(ctx.mode, 'downscale-missed')
  assert.equal(ctx.baseItems[0].perWeek, 2)
  assert.equal(ctx.capLock, true)
  assert.equal(ctx.canUnlock, false)
})

test('achieved week → keep same, unlock offered', () => {
  const ctx = planContext(withPlan(4), 2)
  assert.equal(ctx.mode, 'keep')
  assert.equal(ctx.baseItems[0].perWeek, 4)
  assert.equal(ctx.canUnlock, true)
})

test('achieved but tired → burnout downscale', () => {
  const ctx = planContext(withPlan(4, ['tired', 'down']), 2)
  assert.equal(ctx.mode, 'downscale-burnout')
  assert.equal(ctx.baseItems[0].perWeek, 3)
})

test('high performance detection', () => {
  const s = withPlan(7)
  const r = reviewPlan(s.plans[1], s.logs)
  assert.equal(r.highPerformance, true)
  assert.equal(burnoutSignal([]).flagged, false)
})

test('plan allowance is anchored to the proposed load, not last week', () => {
  // Downscale proposal of 2 after a missed 4: editing back up to 4 must hit the modal.
  const ctx = planContext(withPlan(2), 2)
  assert.equal(planLoad(ctx.baseItems), 2)
  assert.equal(planAllowance(planLoad(ctx.baseItems), false), 2)
  assert.equal(planAllowance(4, false), 4)
  assert.equal(planAllowance(4, true), 5) // unlock adds a small bonus only
  assert.equal(planAllowance(0, false), 1) // empty baseline may still add one tiny item
})

test('mid-week plan targets are prorated to the remaining days', () => {
  const items = [{ perWeek: 7 }, { perWeek: 4 }, { perWeek: 1 }]
  assert.deepEqual(prorateItems(items, 7).map((i) => i.perWeek), [7, 4, 1])
  assert.deepEqual(prorateItems(items, 4).map((i) => i.perWeek), [4, 3, 1])
  assert.deepEqual(prorateItems(items, 1).map((i) => i.perWeek), [1, 1, 1])
})

test('sample seed clears prototype time travel', () => {
  const s = reducer({ ...initialState(), dayOffset: 9 }, { type: 'seedSample', now })
  assert.equal(s.dayOffset, 0)
})
