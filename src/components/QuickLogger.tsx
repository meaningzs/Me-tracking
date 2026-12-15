import { useMemo, useState, type FormEvent } from 'react'
import { useApp } from '../lib/StoreProvider.tsx'
import { normalizeKey } from '../lib/analysis.ts'
import { fmtTime, startOfDay } from '../lib/time.ts'
import type { EmotionId } from '../lib/types.ts'
import { Button, EmotionPicker } from './ui.tsx'

const QUICK = ['🍚 식사', '😴 잠듦', '🌅 기상', '💭 생각', '📱 휴대폰']

export function QuickLogger({ onLogged }: { onLogged?: () => void }) {
  const { state, dispatch, now } = useApp()
  const [text, setText] = useState('')
  const [time, setTime] = useState('')
  const [shouldDo, setShouldDo] = useState(false)
  const [emotion, setEmotion] = useState<EmotionId>()

  const recent = useMemo(() => {
    const seen = new Set<string>()
    const out: { text: string; shouldDo: boolean }[] = []
    for (let i = state.logs.length - 1; i >= 0 && out.length < 6; i--) {
      const l = state.logs[i]
      const k = normalizeKey(l.text)
      if (!l.planItemId && !seen.has(k)) { seen.add(k); out.push({ text: l.text, shouldDo: l.shouldDo }) }
    }
    return out
  }, [state.logs])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim() || !emotion) return
    let ts = now
    if (time) {
      const [h, m] = time.split(':').map(Number)
      ts = startOfDay(now) + h * 3_600_000 + m * 60_000
    }
    dispatch({ type: 'addLog', log: { ts, text: text.trim(), emotion, shouldDo } })
    setText(''); setTime(''); setShouldDo(false); setEmotion(undefined)
    onLogged?.()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="log-text" className="sr-only">무엇을 했나요</label>
        <input
          id="log-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="지금 무엇을 했나요? 떠오른 생각도 좋아요"
          autoComplete="off"
          className="h-13 w-full rounded-2xl bg-panel-2 px-4 text-[16px] text-cream ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm"
        />
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {[...recent.map((r) => r.text), ...QUICK.filter((q) => !recent.some((r) => r.text === q))].slice(0, 8).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => { setText(q); setShouldDo(recent.find((r) => r.text === q)?.shouldDo ?? false) }}
              className="shrink-0 rounded-full bg-panel-2 px-3 py-1.5 text-[13px] text-cream/80 ring-1 ring-line hover:bg-line"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-2.5 rounded-2xl bg-panel-2 px-3.5 text-[14px] ring-1 ring-line">
          <input type="checkbox" checked={shouldDo} onChange={(e) => setShouldDo(e.target.checked)} className="h-4.5 w-4.5 accent-[#f5c27a]" />
          해야 한다고 생각했던 일
        </label>
        <label className="flex min-h-11 items-center gap-2 rounded-2xl bg-panel-2 px-3 text-[14px] text-muted ring-1 ring-line">
          <span>시각</span>
          <input
            type="time"
            value={time || fmtTime(now)}
            onChange={(e) => setTime(e.target.value)}
            className="bg-transparent text-cream [color-scheme:dark] focus:outline-none"
            aria-label="기록 시각"
          />
        </label>
      </div>

      <div>
        <p className="mb-2 text-[13px] text-muted">그때의 감정 <span className="text-warm">*</span></p>
        <EmotionPicker value={emotion} onChange={setEmotion} compact />
      </div>

      <Button type="submit" variant="primary" className="w-full" disabled={!text.trim() || !emotion}>
        {!text.trim() ? '무엇을 했는지 적어주세요' : !emotion ? '감정을 하나 골라주세요' : '있는 그대로 기록하기'}
      </Button>
    </form>
  )
}
