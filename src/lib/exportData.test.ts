import { test } from 'node:test'
import assert from 'node:assert/strict'
import { logsToCsv, logsToText, stateToJson } from './exportData.ts'
import { initialState, reducer } from './store.ts'

const now = new Date(2026, 11, 15, 10).getTime()

test('csv has a header, one row per log, escapes and defuses formulas', () => {
  let s = reducer(initialState(), { type: 'seedSample', now })
  s = reducer(s, { type: 'addLog', log: { ts: now, text: '=SUM(1,2) "quote"', emotion: 'calm', shouldDo: false } })
  const csv = logsToCsv(s)
  assert.ok(csv.startsWith('﻿날짜,시각,주차'))
  assert.equal(csv.trim().split('\r\n').length, s.logs.length + 1)
  assert.ok(csv.includes(`"'=SUM(1,2) ""quote"""`))
})

test('json backup round-trips the state', () => {
  const s = reducer(initialState(), { type: 'seedSample', now })
  assert.deepEqual(JSON.parse(stateToJson(s, now)).data, s)
})

test('text export groups by day', () => {
  const s = reducer(initialState(), { type: 'seedSample', now })
  const txt = logsToText(s)
  assert.ok(txt.startsWith('## '))
  assert.ok(txt.includes('물 한 잔 마시기'))
})
