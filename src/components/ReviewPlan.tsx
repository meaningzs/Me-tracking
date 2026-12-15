import { useMemo, useState } from 'react'
import { buildBaseline, logsForWeek, planContext, planLoad } from '../lib/analysis.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { TIME_OF_DAY_LABEL } from '../lib/time.ts'
import type { Tab } from '../App.tsx'
import { PlanEditor } from './PlanEditor.tsx'
import { WeekReport } from './WeekReport.tsx'
import { Banner, Card, SectionTitle } from './ui.tsx'

export function ReviewPlan({ go, toast }: { go: (t: Tab) => void; toast: (m: string) => void }) {
  const { state, week, dayInWeek, plan } = useApp()
  const [viewWeek, setViewWeek] = useState(Math.max(0, week - 1))
  const ctx = useMemo(() => (week >= 1 && !plan ? planContext(state, week) : null), [state, week, plan])

  if (week === 0) {
    const sofar = buildBaseline(logsForWeek(state.logs, state.startedAt!, 0))
    return (
      <div className="space-y-4">
        <Header title="주간 회고 & 계획" />
        <Card className="text-center">
          <p className="text-4xl" aria-hidden>🔭</p>
          <p className="mt-3 text-[17px] font-semibold">관찰 {dayInWeek + 1}일째예요</p>
          <p className="mt-1 text-[14px] leading-relaxed text-muted">
            {7 - dayInWeek}일 뒤에 나의 현실 기준선 리포트가 열려요.
            <br />지금은 바꾸려 하지 말고 그냥 지켜봐요.
          </p>
          <div className="mx-auto mt-4 flex max-w-60 gap-1.5">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= dayInWeek ? 'bg-warm' : 'bg-line'}`} />
            ))}
          </div>
        </Card>
        {sofar.length > 0 && (
          <Card>
            <SectionTitle hint="아직 결론이 아니에요. 그냥 흘끗 보기만 해요.">지금까지의 관찰 미리보기</SectionTitle>
            <ul className="space-y-1 text-[14px]">
              {sofar.map((b) => (
                <li key={b.key} className="flex justify-between">
                  <span>{b.title}</span>
                  <span className="text-muted">{b.count}번{b.timeOfDay && ` · ${TIME_OF_DAY_LABEL[b.timeOfDay]}`}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <Header title="주간 회고 & 계획" />

      {week > 1 && (
        <div className="flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none]" role="tablist" aria-label="회고할 주">
          {Array.from({ length: week }, (_, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={viewWeek === i}
              onClick={() => setViewWeek(i)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] ring-1 ${viewWeek === i ? 'bg-warm text-ink ring-warm' : 'bg-panel text-muted ring-line'}`}
            >
              {i + 1}주차{state.plans[i] ? '' : ' · 관찰'}
            </button>
          ))}
        </div>
      )}

      <WeekReport w={viewWeek} onRewards={() => go('rewards')} />

      {ctx ? (
        <PlanEditor ctx={ctx} onSaved={() => { toast(`${week + 1}주차 계획을 시작해요`); go('home') }} />
      ) : (
        plan && (
          <Card>
            <SectionTitle hint="이번 주 계획은 실행 중이에요. 주가 끝나면 다음 계획이 열려요.">
              {week + 1}주차 계획 · 총 {planLoad(plan.items)}회
            </SectionTitle>
            {plan.capLock && (
              <div className="mb-3"><Banner tone="sage" icon="🔒">상한선 잠금이 켜져 있어요. 목표를 채우면 그 이상은 잠가둘게요.</Banner></div>
            )}
            <ul className="space-y-1.5">
              {plan.items.map((i) => (
                <li key={i.id} className="flex justify-between rounded-xl bg-panel-2 px-4 py-2.5 text-[15px]">
                  <span>{i.title}</span>
                  <span className="text-muted">주 {i.perWeek}회</span>
                </li>
              ))}
            </ul>
          </Card>
        )
      )}
    </div>
  )
}

function Header({ title }: { title: string }) {
  return <h1 className="px-1 text-[22px] font-bold">{title}</h1>
}
