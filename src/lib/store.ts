import { uid } from './analysis.ts'
import { addDays, startOfDay } from './time.ts'
import { applyDoc, docFromState, merge3, type SyncDoc } from './sync/doc.ts'
import type { AppState, EmotionId, LogEntry, RewardClaim, WeekPlan } from './types.ts'

export const STORAGE_KEY = 'me-tracking/v1'

export const initialState = (): AppState => ({
  version: 1,
  startedAt: null,
  dayOffset: 0,
  logs: [],
  plans: {},
  rewards: [
    { id: uid(), title: '좋아하는 카페에서 디저트 하나' },
    { id: uid(), title: '아무것도 안 하는 오후 2시간' },
    { id: uid(), title: '보고 싶던 영화 한 편' },
  ],
  claims: [],
})

export type Action =
  | { type: 'start'; now: number }
  | { type: 'addLog'; log: Omit<LogEntry, 'id'> }
  | { type: 'deleteLog'; id: string }
  | { type: 'setPlan'; plan: WeekPlan }
  | { type: 'addReward'; title: string }
  | { type: 'deleteReward'; id: string }
  | { type: 'claimReward'; claim: Omit<RewardClaim, 'id'> }
  | { type: 'shiftDays'; days: number }
  | { type: 'seedSample'; now: number }
  | { type: 'reset' }
  /** Cloud sync result. Re-merged against the current state so edits made while the request was in flight survive. */
  | { type: 'hydrate'; doc: SyncDoc; basedOn: SyncDoc }

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'start':
      return { ...state, startedAt: startOfDay(action.now) }
    case 'addLog':
      return { ...state, logs: [...state.logs, { ...action.log, id: uid() }].sort((a, b) => a.ts - b.ts) }
    case 'deleteLog':
      return { ...state, logs: state.logs.filter((l) => l.id !== action.id) }
    case 'setPlan':
      return { ...state, plans: { ...state.plans, [action.plan.week]: action.plan } }
    case 'addReward':
      return { ...state, rewards: [...state.rewards, { id: uid(), title: action.title }] }
    case 'deleteReward':
      return { ...state, rewards: state.rewards.filter((r) => r.id !== action.id) }
    case 'claimReward':
      return { ...state, claims: [...state.claims, { ...action.claim, id: uid() }] }
    case 'shiftDays':
      return { ...state, dayOffset: state.dayOffset + action.days }
    case 'seedSample':
      return seedSample(state, action.now)
    case 'reset':
      return initialState()
    case 'hydrate':
      return applyDoc(state, merge3(action.basedOn, docFromState(state), action.doc))
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed.version === 1) return parsed
    }
  } catch {
    /* storage unavailable (e.g. sandboxed iframe) — fall back to memory */
  }
  return initialState()
}

export function saveState(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    /* ignore */
  }
}

// ---------- 프로토타입용 샘플 데이터 ----------

/** Deterministic PRNG so the sample week looks the same every time. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

type Sample = { text: string; hour: number; shouldDo: boolean; days: number[]; emotions: EmotionId[] }

const SAMPLE: Sample[] = [
  { text: '기상', hour: 8, shouldDo: false, days: [0, 1, 2, 3, 4, 5, 6], emotions: ['meh', 'tired', 'calm', 'meh', 'tired', 'calm', 'calm'] },
  { text: '물 한 잔 마시기', hour: 8, shouldDo: true, days: [0, 1, 2, 4, 5, 6], emotions: ['calm', 'calm', 'proud', 'calm', 'calm', 'proud'] },
  { text: '아침 거르고 출근', hour: 9, shouldDo: false, days: [1, 3], emotions: ['anxious', 'tired'] },
  { text: '점심 먹기', hour: 12, shouldDo: false, days: [0, 1, 2, 3, 4, 5, 6], emotions: ['calm', 'calm', 'excited', 'meh', 'calm', 'excited', 'calm'] },
  { text: '메일 정리', hour: 14, shouldDo: true, days: [0, 2, 4], emotions: ['meh', 'irritated', 'proud'] },
  { text: '10분 산책', hour: 19, shouldDo: true, days: [1, 3, 5, 6], emotions: ['calm', 'proud', 'calm', 'excited'] },
  { text: '설거지', hour: 20, shouldDo: true, days: [0, 2, 5], emotions: ['meh', 'meh', 'proud'] },
  { text: '침대에서 유튜브', hour: 23, shouldDo: false, days: [0, 1, 2, 3, 4, 5], emotions: ['meh', 'tired', 'down', 'meh', 'anxious', 'calm'] },
  { text: '책 5쪽 읽기', hour: 22, shouldDo: true, days: [3, 6], emotions: ['proud', 'calm'] },
  { text: '내일 걱정이 계속 떠오름', hour: 0, shouldDo: false, days: [1, 4], emotions: ['anxious', 'anxious'] },
]

/** Fills a full observation week ending yesterday, so STEP 2 (파악) opens immediately. */
function seedSample(state: AppState, now: number): AppState {
  const today = startOfDay(now)
  const startedAt = addDays(today, -7)
  const rand = rng(42)
  const logs: LogEntry[] = []
  for (const s of SAMPLE) {
    s.days.forEach((d, i) => {
      const dayStart = addDays(startedAt, d + (s.hour < 5 ? 1 : 0))
      const ts = dayStart + s.hour * 3_600_000 + Math.floor(rand() * 50) * 60_000
      logs.push({ id: uid(), ts, text: s.text, emotion: s.emotions[i], shouldDo: s.shouldDo })
    })
  }
  return {
    ...initialState(),
    rewards: state.rewards,
    dayOffset: 0,
    startedAt,
    logs: logs.filter((l) => l.ts < today).sort((a, b) => a.ts - b.ts),
  }
}

