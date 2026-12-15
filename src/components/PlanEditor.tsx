import { useState } from 'react'
import { planAllowance, planLoad, prorateItems, uid, unlockBonus, type PlanContext } from '../lib/analysis.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { TIME_OF_DAY_LABEL } from '../lib/time.ts'
import type { PlanItem } from '../lib/types.ts'
import { Banner, Button, Card, HoldButton, Modal, SectionTitle } from './ui.tsx'

const sameAsBase = (a: PlanItem[], b: PlanItem[]) =>
  a.length === b.length && a.every((x, i) => x.title === b[i].title && x.perWeek === b[i].perWeek)

export function PlanEditor({ ctx, onSaved }: { ctx: PlanContext; onSaved: () => void }) {
  const { dispatch, now, dayInWeek } = useApp()
  const [items, setItems] = useState<PlanItem[]>(ctx.baseItems)
  const [unlocked, setUnlocked] = useState(false)
  const [pending, setPending] = useState<PlanItem[] | null>(null)
  const [newTitle, setNewTitle] = useState('')

  const baseLoad = planLoad(ctx.baseItems)
  const bonus = unlockBonus(baseLoad)
  // Cap edits at the proposed load — after a downscale, last week's load is
  // exactly what must not come back without the overload modal.
  const allowed = planAllowance(baseLoad, unlocked)
  const load = planLoad(items)
  const pendingFits = pending != null && planLoad(pending) <= planAllowance(baseLoad, true)
  const remainingDays = 7 - dayInWeek

  const tryChange = (next: PlanItem[]) => {
    const nextLoad = planLoad(next)
    if (nextLoad > load && nextLoad > allowed) setPending(next)
    else setItems(next)
  }
  const update = (id: string, patch: Partial<PlanItem>) => tryChange(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  const add = () => {
    if (!newTitle.trim()) return
    tryChange([...items, { id: uid(), title: newTitle.trim(), perWeek: 1 }])
    setNewTitle('')
  }

  const save = (list: PlanItem[]) => {
    const clean = prorateItems(list.filter((i) => i.title.trim()), remainingDays)
    dispatch({
      type: 'setPlan',
      plan: {
        week: ctx.week,
        items: clean,
        capLock: ctx.capLock,
        unlocked,
        source: sameAsBase(list.filter((i) => i.title.trim()), ctx.baseItems) ? ctx.source : 'custom',
        createdAt: now,
      },
    })
    onSaved()
  }

  const isDownscale = ctx.mode.startsWith('downscale')

  return (
    <Card>
      <SectionTitle hint="새 목표를 세우지 않아요. 검증된 나의 기준선을 그대로 옮겨요.">
        {ctx.week + 1}주차 계획
      </SectionTitle>

      <div className="space-y-3">
        {ctx.mode === 'downscale-missed' && (
          <Banner tone="sage" icon="🌱">
            지난주 계획이 조금 많았나 봐요. 그건 계획 탓이지 당신 탓이 아니에요.
            <br />실제로 해낸 만큼으로 목표를 낮췄어요. 낮춘 목표를 채우면 <strong>상한선 잠금</strong>이 켜져요.
          </Banner>
        )}
        {ctx.mode === 'downscale-burnout' && (
          <Banner tone="dusk" icon="🫶">
            지난주 감정 기록에서 '지침·우울' 신호가 {ctx.burnout.signals}번 보였어요.
            <br />이번 주는 목표를 한 칸씩 낮춰서 쉬어가는 걸 권해요.
          </Banner>
        )}
        {ctx.review?.highPerformance && (
          <Banner tone="dusk" icon="⚡️">
            지난주는 고성능 구간이었어요. <strong>고성능은 딱 일주일만</strong> — 이번 주는 원래 계획량 그대로예요.
          </Banner>
        )}

        {remainingDays < 7 && (
          <Banner tone="sage" icon="🗓">
            이번 주는 {remainingDays}일 남았어요. 남은 날에 맞춰 목표 횟수를 줄여서 시작해요.
          </Banner>
        )}

        <Button variant="primary" className="w-full text-[16px]" disabled={ctx.baseItems.length === 0} onClick={() => save(ctx.baseItems)}>
          {isDownscale ? '🌱 낮춘 목표 그대로 시작하기' : '📋 원클릭 ‘지난주 그대로’ 복제'}
        </Button>
        {ctx.baseItems.length === 0 && (
          <p className="text-[13px] leading-relaxed text-muted">
            지난주에 ‘해야 한다고 생각했던 일’로 표시된 기록이 없어요. 아주 작은 것 하나만 아래에 직접 적어도 좋아요.
          </p>
        )}
      </div>

      <div className="my-5 flex items-center gap-3 text-[12px] text-muted">
        <span className="h-px flex-1 bg-line" />또는 조금만 다듬기<span className="h-px flex-1 bg-line" />
      </div>

      <ul className="space-y-2">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-2 rounded-2xl bg-panel-2 py-2 pr-2 pl-4 ring-1 ring-line">
            <div className="min-w-0 flex-1">
              <input
                value={it.title}
                onChange={(e) => update(it.id, { title: e.target.value })}
                aria-label="할 일 이름"
                className="w-full bg-transparent text-[15px] focus:outline-none"
              />
              {it.timeOfDay && <p className="text-[12px] text-muted">주로 {TIME_OF_DAY_LABEL[it.timeOfDay]}</p>}
            </div>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="횟수 줄이기" disabled={it.perWeek <= 1}
                onClick={() => update(it.id, { perWeek: it.perWeek - 1 })}
                className="h-9 w-9 rounded-full bg-panel text-lg disabled:opacity-30">−</button>
              <span className="w-12 text-center text-[14px] tabular-nums">주 {it.perWeek}회</span>
              <button type="button" aria-label="횟수 늘리기" disabled={it.perWeek >= 7}
                onClick={() => update(it.id, { perWeek: it.perWeek + 1 })}
                className="h-9 w-9 rounded-full bg-panel text-lg disabled:opacity-30">＋</button>
            </div>
            <button type="button" aria-label={`${it.title} 빼기`} onClick={() => setItems(items.filter((i) => i.id !== it.id))}
              className="h-9 w-9 rounded-full text-muted hover:bg-panel">×</button>
          </li>
        ))}
      </ul>

      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); add() }}>
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="할 일 추가"
          aria-label="새 할 일"
          className="h-11 min-w-0 flex-1 rounded-2xl bg-panel-2 px-4 text-[15px] ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm"
        />
        <Button type="submit" disabled={!newTitle.trim()}>추가</Button>
      </form>

      <p className="mt-4 text-center text-[13px] text-muted">
        이번 주 총 <span className="text-cream tabular-nums">{load}</span>회 · 제안 기준 <span className="tabular-nums">{baseLoad}</span>회
        {unlocked && <span className="text-warm"> · 증량 해금 (+{bonus})</span>}
      </p>

      {ctx.canUnlock && !unlocked && (
        <div className="mt-4 rounded-2xl bg-panel-2/60 p-4">
          <p className="mb-2 text-[13px] leading-relaxed text-muted">
            계획을 지켰다고 바로 늘리지 않아요. 정말로 더 하고 싶다면, 버튼을 꾹 눌러 의사를 밝혀주세요.
          </p>
          <HoldButton onConfirm={() => setUnlocked(true)}>늘리고 싶어서 죽을 것 같아요 (꾹 누르기)</HoldButton>
        </div>
      )}

      <Button variant="primary" className="mt-4 w-full" disabled={items.filter((i) => i.title.trim()).length === 0} onClick={() => save(items)}>
        이 계획으로 이번 주 시작하기
      </Button>

      <Modal open={!!pending} onClose={() => setPending(null)} label="과부하 거절 알림">
        <div className="text-center">
          <p className="text-4xl" aria-hidden>🙅</p>
          <h3 className="mt-3 text-[19px] font-semibold leading-snug">할 일이 늘어나면 거절하세요.</h3>
          <p className="mt-2 text-[15px] text-muted">
            {isDownscale ? '제안된 계획과 똑같이만 해볼까요?' : '지난주와 똑같이만 계획해 볼까요?'}
          </p>
        </div>
        <div className="mt-5 space-y-2">
          <Button variant="primary" className="w-full" onClick={() => { setItems(ctx.baseItems); setPending(null) }}>
            네, {isDownscale ? '제안대로' : '지난주와 똑같이'} 할게요
          </Button>
          <Button variant="ghost" className="w-full" onClick={() => setPending(null)}>방금 변경만 취소</Button>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          {!ctx.canUnlock ? (
            <p className="text-center text-[13px] leading-relaxed text-muted">
              {ctx.mode === 'baseline'
                ? '첫 계획은 관찰한 기준선 그대로예요. 한 주 지켜본 뒤에 늘릴 수 있어요.'
                : `${ctx.mode === 'downscale-burnout' ? '지친 신호가 보여서' : '지난주 계획이 버거웠던 만큼'} 이번 주는 늘릴 수 없어요. 지금은 회복이 먼저예요.`}
            </p>
          ) : unlocked ? (
            <p className="text-center text-[13px] leading-relaxed text-muted">증량은 기준보다 +{bonus}회까지만 열려 있어요. 소폭만 늘려요.</p>
          ) : (
            <>
              <p className="mb-2 text-center text-[13px] text-muted">그래도 정말 늘리고 싶다면</p>
              <HoldButton
                onConfirm={() => {
                  setUnlocked(true)
                  if (pendingFits) { setItems(pending!); setPending(null) }
                }}
              >
                늘리고 싶어서 죽을 것 같아요 (꾹 누르기)
              </HoldButton>
              {!pendingFits && <p className="mt-2 text-center text-[12px] text-muted">해금해도 +{bonus}회까지만 늘릴 수 있어요.</p>}
            </>
          )}
        </div>
      </Modal>
    </Card>
  )
}
