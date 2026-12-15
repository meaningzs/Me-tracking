import { useCallback, useMemo, useState } from 'react'
import { isCompletion, logsForWeek, reviewPlan } from '../lib/analysis.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { TIME_OF_DAY_LABEL, dayIndex, fmtDate, timeOfDay } from '../lib/time.ts'
import type { EmotionId, Outcome, PlanItem } from '../lib/types.ts'
import { QuickLogger } from './QuickLogger.tsx'
import { TenSecondTimer } from './TenSecondTimer.tsx'
import { Timeline } from './Timeline.tsx'
import { Banner, Button, Card, Dots, EmotionPicker, Modal, SectionTitle } from './ui.tsx'
import type { Tab } from '../App.tsx'

const PRAISE_TENSEC = ['10초 버텼어요! 이미 시작한 거예요 👏', '문을 열었어요. 오늘은 이걸로 충분해요 🌱', '시작이 제일 어려운데, 해냈어요 ✨']
const PRAISE_DONE = ['해냈어요. 스스로에게 고마워해도 돼요 🙌', '좋아요, 몸이 기억할 거예요 🌿', '오늘의 나, 꽤 괜찮은데요? ☕️']
const PASS_MSG = ['괜찮아요. 하기 싫으면 안 해도 돼요 🌙', '패스도 선택이에요. 내일의 나에게 맡겨요 🍃']
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)]

export function Home({ go, toast }: { go: (t: Tab) => void; toast: (m: string) => void }) {
  const { state, now, week, plan } = useApp()
  const todayLogs = useMemo(
    () => state.logs.filter((l) => dayIndex(l.ts, state.startedAt!) === dayIndex(now, state.startedAt!)),
    [state.logs, state.startedAt, now],
  )

  return (
    <div className="space-y-4">
      <div className="px-1">
        <p className="text-[13px] text-muted">{fmtDate(now)}</p>
        <h1 className="mt-0.5 text-[22px] font-bold">{plan ? '오늘의 보드' : '오늘의 관찰'}</h1>
      </div>

      {plan ? (
        <ExecutionBoard toast={toast} />
      ) : (
        <>
          {week > 0 && (
            <Card className="animate-rise bg-gradient-to-br from-warm/15 to-panel">
              <p className="text-[15px] font-semibold">지난주 관찰이 끝났어요 🌤</p>
              <p className="mt-1 text-[14px] leading-relaxed text-muted">
                나의 현실 기준선을 확인하고, 그대로 이번 주 계획으로 옮겨볼까요?
              </p>
              <Button variant="primary" className="mt-4 w-full" onClick={() => go('review')}>기준선 리포트 보기</Button>
            </Card>
          )}
          <Banner icon="🫧">
            <strong className="font-semibold">노력하지 말고 있는 그대로 적으세요.</strong>
            <br />행동에 대해 판단하지 마세요. 잘한 일도, 못한 일도 없어요.
          </Banner>
          <Card>
            <QuickLogger onLogged={() => toast('기록했어요. 그대로 충분해요')} />
          </Card>
        </>
      )}

      <Card>
        <SectionTitle hint={plan ? '계획 밖의 행동과 생각도 편하게 남겨요' : undefined}>오늘의 타임라인</SectionTitle>
        <Timeline logs={todayLogs} empty="아직 기록이 없어요. 떠오르는 것 하나만 적어볼까요?" />
      </Card>

      {plan && (
        <details className="group rounded-3xl bg-panel p-5 ring-1 ring-line/60">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-semibold">
            그 외 행동·생각 기록하기
            <span className="text-muted transition-transform group-open:rotate-180" aria-hidden>⌄</span>
          </summary>
          <div className="mt-4"><QuickLogger onLogged={() => toast('기록했어요')} /></div>
        </details>
      )}
    </div>
  )
}

type Flow = { item: PlanItem; stage: 'timer' | 'emotion'; outcome: Outcome; message: string }

function ExecutionBoard({ toast }: { toast: (m: string) => void }) {
  const { state, dispatch, now, week, plan } = useApp()
  const [flow, setFlow] = useState<Flow | null>(null)
  const [emotion, setEmotion] = useState<EmotionId>()
  const [capNotice, setCapNotice] = useState<string | null>(null)

  const weekLogs = useMemo(() => logsForWeek(state.logs, state.startedAt!, week), [state.logs, state.startedAt, week])
  const today = dayIndex(now, state.startedAt!)
  const review = reviewPlan(plan!, weekLogs)
  const tod = timeOfDay(now)

  const rows = plan!.items.map((item) => {
    const mine = weekLogs.filter((l) => l.planItemId === item.id)
    const todays = mine.filter((l) => dayIndex(l.ts, state.startedAt!) === today)
    const done = mine.filter(isCompletion).length
    return {
      item,
      done,
      doneToday: todays.some(isCompletion),
      passedToday: todays.some((l) => l.outcome === 'pass'),
      weekFull: done >= item.perWeek,
    }
  })
  const focus = rows
    .filter((r) => !r.doneToday && !r.passedToday && !r.weekFull)
    .sort((a, b) => Number(b.item.timeOfDay === tod) - Number(a.item.timeOfDay === tod) || (b.item.perWeek - b.done) - (a.item.perWeek - a.done))
  const top = focus.slice(0, 3)
  const later = focus.slice(3)
  const finishedToday = rows.filter((r) => r.doneToday || r.passedToday)
  const weekFull = rows.filter((r) => r.weekFull && !r.doneToday)

  const begin = (item: PlanItem, outcome: Outcome) => {
    setEmotion(undefined)
    if (outcome === 'tensec') setFlow({ item, outcome, stage: 'timer', message: '' })
    else setFlow({ item, outcome, stage: 'emotion', message: pick(outcome === 'pass' ? PASS_MSG : PRAISE_DONE) })
  }
  const onTimerDone = useCallback(() => {
    setFlow((f) => f && { ...f, stage: 'emotion', message: pick(PRAISE_TENSEC) })
  }, [])

  const save = () => {
    if (!flow || !emotion) return
    dispatch({
      type: 'addLog',
      log: { ts: now, text: flow.item.title, emotion, shouldDo: true, planItemId: flow.item.id, outcome: flow.outcome },
    })
    const row = rows.find((r) => r.item.id === flow.item.id)!
    if (flow.outcome !== 'pass' && plan!.capLock && row.done + 1 >= flow.item.perWeek) {
      setCapNotice(flow.item.title)
    } else {
      toast(flow.outcome === 'pass' ? '패스했어요. 잘 쉬어요' : '기록했어요')
    }
    setFlow(null)
  }

  return (
    <>
      {review.highPerformance && (
        <Banner tone="dusk" icon="⚡️">
          이번 주는 계획보다 훨씬 많이 하고 있어요. <strong>고성능 구간은 딱 일주일만 유지하세요.</strong> 다음 주엔 원래 양으로 돌아가요.
        </Banner>
      )}

      <section aria-label="최우선 할 일" className="space-y-3">
        {top.length === 0 && (
          <Card className="animate-pop text-center">
            <p className="text-3xl" aria-hidden>🌙</p>
            <p className="mt-2 text-[16px] font-semibold">오늘 할 일은 여기까지예요</p>
            <p className="mt-1 text-[14px] text-muted">남은 시간은 그냥 편하게 보내요.</p>
          </Card>
        )}
        {top.map((r, i) => (
          <Card key={r.item.id} className={`animate-rise ${i === 0 ? 'ring-warm/40' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                {r.item.timeOfDay && <p className="text-[12px] text-muted">주로 {TIME_OF_DAY_LABEL[r.item.timeOfDay]}에 했던 일</p>}
                <h3 className={`mt-0.5 font-semibold ${i === 0 ? 'text-[21px]' : 'text-[17px]'}`}>{r.item.title}</h3>
              </div>
              <div className="pt-1.5"><Dots done={r.done} total={r.item.perWeek} locked={plan!.capLock} /></div>
            </div>
            <div className="mt-4 grid grid-cols-[1.3fr_1fr_1.1fr] gap-2 [&>button]:px-2 [&>button]:whitespace-nowrap">
              <Button variant="primary" onClick={() => begin(r.item, 'tensec')}>⏱ 딱 10초만</Button>
              <Button onClick={() => begin(r.item, 'done')}>했어요</Button>
              <Button variant="ghost" className="text-[14px]" onClick={() => begin(r.item, 'pass')}>오늘은 패스</Button>
            </div>
          </Card>
        ))}
        {later.length > 0 && (
          <p className="px-2 text-[13px] text-muted">
            그 밖에 {later.map((r) => r.item.title).join(', ')}은(는) 오늘 안 해도 괜찮아요.
          </p>
        )}
      </section>

      {(finishedToday.length > 0 || weekFull.length > 0) && (
        <Card>
          <SectionTitle>오늘 정리된 것</SectionTitle>
          <ul className="space-y-2">
            {finishedToday.map((r) => (
              <li key={r.item.id} className="rounded-2xl bg-panel-2 px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[15px]">{r.doneToday ? '🌿' : '🍃'} {r.item.title}</span>
                  <span className="text-[13px] text-muted">{r.doneToday ? '했어요' : '오늘은 패스'}</span>
                </div>
                {r.doneToday && !r.weekFull && (
                  <button type="button" onClick={() => begin(r.item, 'done')} className="mt-1 text-[13px] text-muted underline underline-offset-2">
                    한 번 더 했다면 기록하기
                  </button>
                )}
              </li>
            ))}
            {weekFull.map((r) => (
              <li key={r.item.id} className="rounded-2xl bg-panel-2 px-4 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[15px]">{plan!.capLock ? '🔒' : '✓'} {r.item.title}</span>
                  <span className="text-[13px] text-muted">이번 주 {r.item.perWeek}번 채움</span>
                </div>
                {plan!.capLock ? (
                  <p className="mt-1 text-[13px] text-sage">막상 더 하고 싶더라도 오늘은 여기까지만!</p>
                ) : (
                  !r.passedToday && (
                    <button type="button" onClick={() => begin(r.item, 'done')} className="mt-1 text-[13px] text-muted underline underline-offset-2">
                      목표는 채웠지만, 그래도 했다면 기록하기
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal open={!!flow} onClose={() => setFlow(null)} label="실행 기록">
        {flow?.stage === 'timer' && (
          <TenSecondTimer title={flow.item.title} onComplete={onTimerDone} onCancel={() => setFlow(null)} />
        )}
        {flow?.stage === 'emotion' && (
          <div className="animate-pop">
            <p className="text-center text-[18px] font-semibold leading-snug">{flow.message}</p>
            <p className="mt-5 mb-2 text-[13px] text-muted">지금 기분은 어때요?</p>
            <EmotionPicker value={emotion} onChange={setEmotion} />
            <Button variant="primary" className="mt-5 w-full" disabled={!emotion} onClick={save}>
              {emotion ? '감정과 함께 기록하기' : '감정을 하나 골라주세요'}
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={!!capNotice} onClose={() => setCapNotice(null)} label="상한선 잠금">
        <div className="animate-pop text-center">
          <p className="text-4xl" aria-hidden>🔒</p>
          <h3 className="mt-3 text-[19px] font-semibold">막상 더 하고 싶더라도<br />오늘은 여기까지만!</h3>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">
            '{capNotice}' 이번 주 목표를 채웠어요. 남은 힘은 다음 주를 위해 아껴둬요. 추가 입력은 잠가둘게요.
          </p>
          <Button variant="primary" className="mt-5 w-full" onClick={() => setCapNotice(null)}>알겠어요</Button>
        </div>
      </Modal>
    </>
  )
}
