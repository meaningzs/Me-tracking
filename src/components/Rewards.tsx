import { useState } from 'react'
import { logsForWeek, reviewPlan } from '../lib/analysis.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { fmtDate } from '../lib/time.ts'
import { Button, Card, SectionTitle } from './ui.tsx'

export function Rewards({ toast }: { toast: (m: string) => void }) {
  const { state, dispatch, week, now } = useApp()
  const [title, setTitle] = useState('')
  const [choice, setChoice] = useState<string>()
  const [memo, setMemo] = useState('')

  const eligible = Object.values(state.plans)
    .filter((p) => p.week < week && !state.claims.some((c) => c.week === p.week))
    .filter((p) => reviewPlan(p, logsForWeek(state.logs, state.startedAt!, p.week)).achieved)
    .sort((a, b) => a.week - b.week)
  const target = eligible[0]

  const claim = () => {
    const reward = state.rewards.find((r) => r.id === choice)
    if (!target || !reward) return
    dispatch({ type: 'claimReward', claim: { week: target.week, rewardTitle: reward.title, memo: memo.trim(), ts: now } })
    setChoice(undefined); setMemo('')
    toast('정성껏 나를 대접해 주세요 🎁')
  }

  return (
    <div className="space-y-4">
      <h1 className="px-1 text-[22px] font-bold">보상 보관함</h1>

      {target ? (
        <Card className="animate-rise bg-gradient-to-br from-warm/20 via-panel to-panel ring-warm/40">
          <SectionTitle hint="계획을 지킨 주예요. 미리 정해둔 확실한 보상 하나를 골라 정성껏 스스로를 대접해요.">
            🎁 {target.week + 1}주차 보상 받기
          </SectionTitle>
          {state.rewards.length === 0 ? (
            <p className="text-[14px] text-muted">아래에 보상을 먼저 등록해 주세요.</p>
          ) : (
            <div role="radiogroup" aria-label="보상 선택" className="space-y-2">
              {state.rewards.map((r) => (
                <button key={r.id} type="button" role="radio" aria-checked={choice === r.id} onClick={() => setChoice(r.id)}
                  className={`w-full rounded-2xl px-4 py-3 text-left text-[15px] ring-1 transition-colors ${choice === r.id ? 'bg-warm/15 ring-2 ring-warm' : 'bg-panel-2 ring-line hover:bg-line'}`}>
                  {r.title}
                </button>
              ))}
            </div>
          )}
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={2}
            placeholder="의미부여 메모 — 이번 주의 나에게 한마디 (선택)"
            aria-label="의미부여 메모"
            className="mt-3 w-full resize-none rounded-2xl bg-panel-2 px-4 py-3 text-[15px] ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm"
          />
          <Button variant="primary" className="mt-3 w-full" disabled={!choice} onClick={claim}>이 보상으로 나를 대접하기</Button>
        </Card>
      ) : (
        <Card className="text-center">
          <p className="text-3xl" aria-hidden>🧺</p>
          <p className="mt-2 text-[15px] font-semibold">계획을 지킨 주가 끝나면 보상이 열려요</p>
          <p className="mt-1 text-[14px] text-muted">미리 받고 싶은 보상을 차곡차곡 담아두세요.</p>
        </Card>
      )}

      <Card>
        <SectionTitle hint="거창하지 않아도 돼요. 확실히 기분 좋아지는 것이면 충분해요.">나만의 확실한 보상 리스트</SectionTitle>
        <ul className="space-y-2">
          {state.rewards.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-panel-2 py-2 pr-2 pl-4">
              <span className="flex-1 text-[15px]">{r.title}</span>
              <button type="button" onClick={() => dispatch({ type: 'deleteReward', id: r.id })} aria-label={`${r.title} 삭제`}
                className="h-9 w-9 rounded-full text-muted hover:bg-panel">×</button>
            </li>
          ))}
        </ul>
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (title.trim()) { dispatch({ type: 'addReward', title: title.trim() }); setTitle('') } }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 꽃 한 송이 사기" aria-label="새 보상"
            className="h-11 min-w-0 flex-1 rounded-2xl bg-panel-2 px-4 text-[15px] ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm" />
          <Button type="submit" disabled={!title.trim()}>담기</Button>
        </form>
      </Card>

      {state.claims.length > 0 && (
        <Card>
          <SectionTitle>나를 대접한 기록</SectionTitle>
          <ul className="space-y-2">
            {[...state.claims].reverse().map((c) => (
              <li key={c.id} className="rounded-2xl bg-panel-2 px-4 py-3">
                <p className="text-[12px] text-muted">{c.week + 1}주차 · {fmtDate(c.ts)}</p>
                <p className="mt-0.5 text-[15px]">🎁 {c.rewardTitle}</p>
                {c.memo && <p className="mt-1 text-[14px] leading-relaxed text-cream/80">“{c.memo}”</p>}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
