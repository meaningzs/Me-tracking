import { useEffect, useRef, useState } from 'react'
import { Button } from './ui.tsx'

const SECONDS = 10
const R = 88
const C = 2 * Math.PI * R

/** "딱 10초만 하기": surviving 10 seconds counts as done. */
export function TenSecondTimer({ title, onComplete, onCancel }: { title: string; onComplete: () => void; onCancel: () => void }) {
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const fired = useRef(false)

  useEffect(() => {
    if (startedAt == null) return
    let raf = 0
    const step = () => {
      const e = Math.min(SECONDS, (performance.now() - startedAt) / 1000)
      setElapsed(e)
      if (e >= SECONDS) {
        if (!fired.current) { fired.current = true; navigator.vibrate?.(120); onComplete() }
        return
      }
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [startedAt, onComplete])

  const left = Math.ceil(SECONDS - elapsed)
  return (
    <div className="text-center">
      <p className="text-[13px] text-muted">딱 10초만</p>
      <h3 className="mt-1 text-xl font-semibold">{title}</h3>
      <div className="relative mx-auto my-6 h-52 w-52">
        <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
          <circle cx="100" cy="100" r={R} fill="none" stroke="var(--color-line)" strokeWidth="10" />
          <circle
            cx="100" cy="100" r={R} fill="none" stroke="var(--color-warm)" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - elapsed / SECONDS)}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-6xl font-bold tabular-nums" aria-live="polite">{startedAt == null ? SECONDS : left}</span>
          <span className="mt-1 text-[13px] text-muted">초</span>
        </div>
      </div>
      <p className="mb-5 text-[14px] leading-relaxed text-muted">
        {startedAt == null
          ? '끝까지 할 필요 없어요. 10초만 손을 대면 오늘은 완료예요.'
          : '그냥 시작만 하는 거예요. 잘할 필요 없어요.'}
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={onCancel}>다음에</Button>
        {startedAt == null && (
          <Button variant="primary" className="flex-[2]" onClick={() => setStartedAt(performance.now())}>10초 시작</Button>
        )}
      </div>
    </div>
  )
}
