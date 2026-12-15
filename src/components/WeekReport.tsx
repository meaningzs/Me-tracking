import { buildBaseline, emotionActionMap, logsForWeek, meaningCard, reviewPlan, burnoutSignal, type EmotionActionRow } from '../lib/analysis.ts'
import { EMOTION_MAP } from '../lib/emotions.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { TIME_OF_DAY_LABEL } from '../lib/time.ts'
import { Banner, Button, Card, Dots, SectionTitle } from './ui.tsx'

export function WeekReport({ w, onRewards }: { w: number; onRewards: () => void }) {
  const { state } = useApp()
  const logs = logsForWeek(state.logs, state.startedAt!, w)
  const plan = state.plans[w]
  const burnout = burnoutSignal(logs)
  const mapping = emotionActionMap(logs)

  return (
    <div className="space-y-4">
      {plan ? <ExecutionSummary w={w} onRewards={onRewards} /> : <BaselineSummary w={w} />}

      {burnout.flagged && (
        <Banner tone="dusk" icon="🫶">
          이 주에는 '지침·우울' 감정이 {burnout.signals}번 기록됐어요. 다음 주 목표를 낮추는 걸 적극 권해요.
        </Banner>
      )}

      <Card>
        <SectionTitle hint="어떤 행동을 할 때 어떤 감정이 들었는지">감정-행동 매핑</SectionTitle>
        {logs.length === 0 ? (
          <p className="text-[14px] text-muted">이 주의 기록이 없어요.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <MapList title="기분이 좋아지는 행동" rows={mapping.positive} empty="아직 뚜렷하지 않아요" />
            <MapList title="마음이 무거워지는 행동" rows={mapping.negative} empty="뚜렷한 패턴이 없어요" />
          </div>
        )}
      </Card>
    </div>
  )
}

function MapList({ title, rows, empty }: { title: string; rows: EmotionActionRow[]; empty: string }) {
  return (
    <div>
      <p className="mb-2 text-[13px] text-muted">{title}</p>
      {rows.length === 0 ? (
        <p className="text-[14px] text-muted/70">{empty}</p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((r) => (
            <li key={r.title} className="flex items-center gap-2.5 rounded-xl bg-panel-2 px-3 py-2">
              <span aria-hidden>{EMOTION_MAP[r.dominant].emoji}</span>
              <span className="flex-1 truncate text-[14px]">{r.title}</span>
              <span className="text-[12px] text-muted">{EMOTION_MAP[r.dominant].label} · {r.count}회</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function BaselineSummary({ w }: { w: number }) {
  const { state } = useApp()
  const logs = logsForWeek(state.logs, state.startedAt!, w)
  const baseline = buildBaseline(logs)
  const max = Math.max(1, ...baseline.map((b) => b.count))
  return (
    <Card>
      <SectionTitle hint="‘해야 한다고 생각했던 일’ 중 실제로 해낸 일의 빈도와 시간대예요. 이게 나의 진짜 출발선이에요.">
        현실 기준선 리포트
      </SectionTitle>
      <p className="mb-3 text-[13px] text-muted">총 {logs.length}개의 기록 · 해야 했던 일 {baseline.reduce((s, b) => s + b.count, 0)}번</p>
      {baseline.length === 0 ? (
        <p className="text-[14px] leading-relaxed text-muted">
          ‘해야 한다고 생각했던 일’로 표시된 기록이 없어요. 괜찮아요, 그것도 하나의 기준선이에요.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {baseline.map((b) => (
            <li key={b.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[15px]">
                  {b.emotion && <span aria-hidden className="mr-1.5">{EMOTION_MAP[b.emotion].emoji}</span>}
                  {b.title}
                </span>
                <span className="shrink-0 text-[13px] text-muted">
                  {b.timeOfDay && `${TIME_OF_DAY_LABEL[b.timeOfDay]} · `}주 {b.count}회
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-line">
                <div className="h-full rounded-full bg-warm/80" style={{ width: `${(b.count / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ExecutionSummary({ w, onRewards }: { w: number; onRewards: () => void }) {
  const { state } = useApp()
  const logs = logsForWeek(state.logs, state.startedAt!, w)
  const review = reviewPlan(state.plans[w], logs)
  const claimed = state.claims.some((c) => c.week === w)
  return (
    <>
      <Card>
        <SectionTitle>{w + 1}주차 실행 돌아보기</SectionTitle>
        <p className="mb-4 text-[15px] leading-relaxed">
          {review.achieved
            ? '계획을 지켰어요. 정말 잘했어요 🎉'
            : '계획보다 조금 덜 했어요. 계획이 많았던 거예요 — 다음 주는 해낸 만큼으로 맞춰요 🌱'}
        </p>
        <ul className="space-y-2">
          {review.items.map((r) => (
            <li key={r.item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-panel-2 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-[15px]">{r.item.title}</p>
                <p className="text-[12px] text-muted">
                  {r.done > 0 ? `${r.done}번 했어요` : '이번 주는 쉬어갔어요'}{r.passes > 0 && ` · 패스 ${r.passes}번`}
                </p>
              </div>
              <Dots done={r.done} total={r.item.perWeek} />
            </li>
          ))}
        </ul>
        {review.highPerformance && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-dusk/15 px-3 py-1 text-[13px] text-dusk ring-1 ring-dusk/30">
            ⚡️ 고성능 구간 · 1주 제한
          </div>
        )}
      </Card>

      {review.achieved && (
        <Card className="bg-gradient-to-br from-warm/20 via-panel to-panel">
          <SectionTitle>의미부여 회고 카드</SectionTitle>
          <ul className="space-y-2 text-[15px] leading-relaxed">
            {meaningCard(review, logs).map((line) => <li key={line}>· {line}</li>)}
          </ul>
          <Button variant="primary" className="mt-4 w-full" onClick={onRewards}>
            {claimed ? '보상 기록 보기' : '🎁 나만의 확실한 보상 고르기'}
          </Button>
        </Card>
      )}
    </>
  )
}
