import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from './lib/StoreProvider.tsx'
import { EmotionReport } from './components/EmotionReport.tsx'
import { About, Onboarding } from './components/Guide.tsx'
import { Home } from './components/Home.tsx'
import { ReviewPlan } from './components/ReviewPlan.tsx'
import { Rewards } from './components/Rewards.tsx'

export type Tab = 'home' | 'review' | 'emotion' | 'rewards' | 'about'

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '오늘', icon: '☀️' },
  { id: 'review', label: '회고·계획', icon: '🧭' },
  { id: 'emotion', label: '감정', icon: '🌊' },
  { id: 'rewards', label: '보상', icon: '🎁' },
]

function modeLabel(week: number, hasPlan: boolean) {
  if (week === 0) return 'STEP 1 · 관찰 모드'
  if (!hasPlan) return 'STEP 2·3 · 파악 & 계획'
  return week === 1 ? 'STEP 4 · 실행 모드' : 'STEP N · 반복·적응'
}

export default function App() {
  const { state, week, dayInWeek, plan } = useApp()
  const [tab, setTab] = useState<Tab>('home')
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const toast = useCallback((m: string) => {
    setToastMsg(m)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToastMsg(null), 2400)
  }, [])
  const go = useCallback((t: Tab) => { setTab(t); window.scrollTo({ top: 0 }) }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  if (state.startedAt == null) return <Onboarding />

  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <header className="sticky top-0 z-30 bg-ink/85 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] text-muted">
              {week + 1}주차 · <span className="text-warm">{modeLabel(week, !!plan)}</span>
            </p>
            <div className="mt-1.5 flex gap-1" aria-label={`이번 주 ${dayInWeek + 1}일째`}>
              {Array.from({ length: 7 }, (_, i) => (
                <span key={i} className={`h-1 flex-1 rounded-full ${i < dayInWeek ? 'bg-warm/50' : i === dayInWeek ? 'bg-warm' : 'bg-line'}`} />
              ))}
            </div>
          </div>
          <button type="button" onClick={() => go(tab === 'about' ? 'home' : 'about')} aria-label="내 기록·안내"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-panel text-muted ring-1 ring-line hover:text-cream">
            ?
          </button>
        </div>
      </header>

      <main className="px-4 pt-2 pb-28">
        {tab === 'home' && <Home go={go} toast={toast} />}
        {tab === 'review' && <ReviewPlan key={week} go={go} toast={toast} />}
        {tab === 'emotion' && <EmotionReport key={week} />}
        {tab === 'rewards' && <Rewards toast={toast} />}
        {tab === 'about' && <About onClose={() => go('home')} />}
      </main>

      {toastMsg && (
        <div role="status" className="animate-rise fixed inset-x-0 bottom-24 z-40 mx-auto w-fit max-w-[90vw] rounded-full bg-cream px-5 py-2.5 text-[14px] font-medium text-ink shadow-xl">
          {toastMsg}
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-ink/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map((t) => {
            const active = tab === t.id
            const dot = t.id === 'review' && week >= 1 && !plan
            return (
              <li key={t.id}>
                <button type="button" onClick={() => go(t.id)} aria-current={active ? 'page' : undefined}
                  className={`relative flex h-16 w-full flex-col items-center justify-center gap-0.5 text-[12px] transition-colors ${active ? 'text-warm' : 'text-muted hover:text-cream'}`}>
                  <span className={`text-lg transition-transform ${active ? 'scale-110' : 'opacity-70'}`} aria-hidden>{t.icon}</span>
                  {t.label}
                  {dot && <span className="absolute top-3 right-[calc(50%-18px)] h-2 w-2 rounded-full bg-warm" aria-label="새 회고" />}
                </button>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
