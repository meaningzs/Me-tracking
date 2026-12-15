import { useState } from 'react'
import { useApp } from '../lib/StoreProvider.tsx'
import { Button, Card } from './ui.tsx'
import { CloudCard } from './CloudCard.tsx'
import { ExportCard } from './ExportCard.tsx'

export const STEPS = [
  { n: '1', icon: '🔭', title: '관찰', when: '1주차', body: '노력하지 않고, 있는 그대로의 나를 감정과 함께 기록해요.' },
  { n: '2', icon: '🧭', title: '파악', when: '1주차 끝', body: '해야 했던 일 중 실제로 해낸 일 — 나의 현실 기준선을 확인해요.' },
  { n: '3', icon: '📋', title: '계획', when: '2주차 준비', body: '새 목표 대신, 지난주 그대로를 복제해요. 늘리려 하면 거절해요.' },
  { n: '4', icon: '⏱', title: '실행', when: '7일간', body: '딱 10초만 해도 완료. 하기 싫으면 죄책감 없이 패스.' },
  { n: 'N', icon: '🔁', title: '반복·적응', when: '3주차~', body: '못 지키면 자동 하향, 지치면 쉬어가기, 지키면 확실한 보상.' },
]

const PRINCIPLES = [
  ['비판단', '성공률·스트릭·빨간 실패 표시가 없어요.'],
  ['과욕 방지', '계획을 늘리거나 고성능을 유지하려 하면 앱이 말려요.'],
  ['감정 중심', '했는지보다, 그때 어떤 기분이었는지가 똑같이 중요해요.'],
]

export function StepCards() {
  return (
    <ol className="space-y-2">
      {STEPS.map((s, i) => (
        <li key={s.n} className="animate-rise flex gap-3.5 rounded-2xl bg-panel-2 p-4 ring-1 ring-line" style={{ animationDelay: `${i * 60}ms` }}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-panel text-xl" aria-hidden>{s.icon}</span>
          <div>
            <p className="text-[15px] font-semibold">
              STEP {s.n} · {s.title} <span className="ml-1 text-[12px] font-normal text-muted">{s.when}</span>
            </p>
            <p className="mt-0.5 text-[14px] leading-relaxed text-muted">{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Onboarding() {
  const { dispatch, now } = useApp()
  return (
    <main className="mx-auto max-w-lg px-5 pt-[max(2.5rem,env(safe-area-inset-top))] pb-10">
      <p className="text-[13px] tracking-wide text-warm">Me-tracking</p>
      <h1 className="mt-2 text-[28px] leading-tight font-bold">의지력 말고,<br />나를 관찰하는 루틴</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        작심삼일은 의지 탓이 아니라 계획이 현실보다 컸기 때문이에요. 이 앱은 나를 있는 그대로 보는 것부터 시작해요.
      </p>

      <div className="mt-6 grid grid-cols-3 gap-2">
        {PRINCIPLES.map(([t, d]) => (
          <div key={t} className="rounded-2xl bg-panel p-3 ring-1 ring-line/60">
            <p className="text-[14px] font-semibold text-warm">{t}</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">{d}</p>
          </div>
        ))}
      </div>

      <div className="mt-6"><StepCards /></div>

      <div className="sticky bottom-4 mt-8 space-y-2">
        <Button variant="primary" className="w-full text-[16px] shadow-xl" onClick={() => dispatch({ type: 'start', now })}>
          오늘부터 관찰 시작하기
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => dispatch({ type: 'seedSample', now })}>
          샘플 1주 관찰 데이터로 둘러보기
        </Button>
      </div>
    </main>
  )
}

export function About({ onClose }: { onClose: () => void }) {
  const { state, dispatch, now, week } = useApp()
  const [armed, setArmed] = useState(false)
  const [seedArmed, setSeedArmed] = useState(false)
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <h1 className="text-[22px] font-bold">내 기록 · 안내</h1>
        <Button variant="ghost" onClick={onClose}>닫기</Button>
      </div>
      <CloudCard />
      <ExportCard />
      <StepCards />
      <Card>
        <p className="text-[15px] font-semibold">프로토타입 도구</p>
        <p className="mt-1 text-[13px] leading-relaxed text-muted">
          주 단위 흐름을 바로 체험할 수 있도록 시간을 앞으로 보낼 수 있어요. 데이터는 이 기기에만 저장돼요.
          {state.dayOffset !== 0 && <> (현재 +{state.dayOffset}일 이동 중)</>}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button onClick={() => dispatch({ type: 'shiftDays', days: 1 })}>하루 뒤로 ⏩</Button>
          <Button onClick={() => dispatch({ type: 'shiftDays', days: 7 - ((now - state.startedAt!) / 86_400_000 % 7 | 0) })}>
            {week + 2}주차 시작으로 ⏭
          </Button>
          <Button
            onClick={() => {
              if (!seedArmed) return setSeedArmed(true)
              setSeedArmed(false)
              // Seed against the real today, not the time-travelled one.
              dispatch({ type: 'seedSample', now: now - state.dayOffset * 86_400_000 })
            }}
            onBlur={() => setSeedArmed(false)}
          >
            {seedArmed ? '한 번 더 누르면 기록을 지우고 샘플로 바꿔요' : '샘플 관찰 주 채우기'}
          </Button>
          <Button onClick={() => (armed ? dispatch({ type: 'reset' }) : setArmed(true))} onBlur={() => setArmed(false)}>
            {armed ? '한 번 더 누르면 모두 지워요' : '처음부터 다시'}
          </Button>
          {state.dayOffset !== 0 && (
            <Button className="col-span-2" onClick={() => dispatch({ type: 'shiftDays', days: -state.dayOffset })}>
              실제 오늘로 돌아오기
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
