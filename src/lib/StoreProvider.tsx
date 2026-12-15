import { createContext, useContext, useEffect, useMemo, useReducer, useState, type Dispatch, type ReactNode } from 'react'
import { DAY, dayIndex } from './time.ts'
import { loadState, reducer, saveState, type Action } from './store.ts'
import type { AppState, WeekPlan } from './types.ts'

interface Ctx {
  state: AppState
  dispatch: Dispatch<Action>
  /** "Now", including prototype time travel */
  now: number
  day: number
  week: number
  dayInWeek: number
  plan: WeekPlan | undefined
}

const StoreContext = createContext<Ctx | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState)
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => saveState(state), [state])
  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const value = useMemo<Ctx>(() => {
    const now = tick + state.dayOffset * DAY
    const day = state.startedAt == null ? 0 : Math.max(0, dayIndex(now, state.startedAt))
    const week = Math.floor(day / 7)
    return { state, dispatch, now, day, week, dayInWeek: day % 7, plan: state.plans[week] }
  }, [state, tick])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useApp(): Ctx {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useApp outside StoreProvider')
  return ctx
}
