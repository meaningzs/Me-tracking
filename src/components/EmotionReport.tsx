import { useState } from 'react'
import { burnoutSignal, emotionCounts, logsForWeek, reviewPlan } from '../lib/analysis.ts'
import { EMOTIONS } from '../lib/emotions.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { addDays, dayIndex, fmtShortDate, weekdayLabel } from '../lib/time.ts'
import { Banner, Card, SectionTitle } from './ui.tsx'

export function EmotionReport() {
  const { state, week } = useApp()
  const [w, setW] = useState(week)
  const startedAt = state.startedAt!
  const logs = logsForWeek(state.logs, startedAt, w)
  const counts = emotionCounts(logs)
  const burnout = burnoutSignal(logs)
  const plan = state.plans[w]
  const highPerf = plan ? reviewPlan(plan, logs).highPerformance : false
  const prevPlan = state.plans[w - 1]
  const prevHighPerf = prevPlan ? reviewPlan(prevPlan, logsForWeek(state.logs, startedAt, w - 1)).highPerformance : false

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = w * 7 + i
    const dayLogs = logs.filter((l) => dayIndex(l.ts, startedAt) === d)
    return { ts: addDays(startedAt, d), logs: dayLogs }
  })
  const maxDay = Math.max(4, ...days.map((d) => d.logs.length))
  const total = logs.length

  return (
    <div className="space-y-4">
      <h1 className="px-1 text-[22px] font-bold">감정·컨디션 리포트</h1>

      <div className="flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]" role="tablist" aria-label="주 선택">
        {Array.from({ length: week + 1 }, (_, i) => (
          <button key={i} role="tab" aria-selected={w === i} onClick={() => setW(i)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] ring-1 ${w === i ? 'bg-warm text-ink ring-warm' : 'bg-panel text-muted ring-line'}`}>
            {i + 1}주차{i === week ? ' (이번 주)' : ''}
          </button>
        ))}
      </div>

      {(burnout.flagged || highPerf || prevHighPerf) && (
        <div className="space-y-2">
          {burnout.flagged && (
            <Banner tone="dusk" icon="🫶">
              <strong>지침·우울 신호가 감지됐어요</strong> ({burnout.signals}/{burnout.total}개 기록).
              <br />다음 주 목표를 낮춰서 쉬어가는 걸 권해요. 회고 화면에서 낮춘 계획이 자동으로 제안돼요.
            </Banner>
          )}
          {(highPerf || prevHighPerf) && (
            <Banner tone="warm" icon="⚡️">
              <span className="mr-1.5 inline-block rounded-full bg-warm/20 px-2 py-0.5 text-[12px] font-semibold">고성능 1주 제한</span>
              {highPerf ? '이 주는 고성능 구간이에요. 딱 일주일만 유지하고 원래 양으로 돌아가요.' : '지난주가 고성능 구간이었어요. 이번 주는 원래 양으로 숨 고르기.'}
            </Banner>
          )}
        </div>
      )}

      <Card>
        <SectionTitle hint="하루하루 어떤 감정들이 지나갔는지">주간 감정 흐름</SectionTitle>
        {total === 0 ? (
          <p className="py-8 text-center text-[14px] text-muted">이 주의 감정 기록이 아직 없어요.</p>
        ) : (
          <div className="flex h-44 items-end gap-2" role="img" aria-label="요일별 감정 기록 막대 차트">
            {days.map((d) => (
              <div key={d.ts} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div className="flex w-full max-w-9 flex-col-reverse gap-[2px]" style={{ height: `${(d.logs.length / maxDay) * 100}%` }}>
                  {d.logs.map((l) => (
                    <span key={l.id} className="block w-full flex-1 rounded-[4px]" style={{ background: EMOTIONS.find((e) => e.id === l.emotion)!.color }} title={l.text} />
                  ))}
                </div>
                <span className="text-[11px] leading-tight text-muted">{weekdayLabel(d.ts)}<br />{fmtShortDate(d.ts)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 grid grid-cols-4 gap-x-2 gap-y-1.5">
          {EMOTIONS.map((e) => (
            <div key={e.id} className="flex items-center gap-1.5 text-[12px] text-muted">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: e.color }} />{e.label}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>이 주의 감정 분포</SectionTitle>
        <ul className="space-y-2">
          {EMOTIONS.filter((e) => counts[e.id] > 0).sort((a, b) => counts[b.id] - counts[a.id]).map((e) => (
            <li key={e.id} className="flex items-center gap-3">
              <span className="w-16 shrink-0 text-[14px]">{e.emoji} {e.label}</span>
              <div className="h-2 flex-1 rounded-full bg-line">
                <div className="h-full rounded-full" style={{ width: `${(counts[e.id] / total) * 100}%`, background: e.color }} />
              </div>
              <span className="w-8 text-right text-[13px] tabular-nums text-muted">{counts[e.id]}</span>
            </li>
          ))}
          {total === 0 && <li className="text-[14px] text-muted">—</li>}
        </ul>
      </Card>
    </div>
  )
}
