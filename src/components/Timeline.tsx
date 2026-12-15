import { EMOTION_MAP } from '../lib/emotions.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { fmtTime } from '../lib/time.ts'
import type { LogEntry } from '../lib/types.ts'

const OUTCOME: Record<string, string> = { done: '했어요', tensec: '10초 시작', pass: '오늘은 패스' }

export function Timeline({ logs, empty }: { logs: LogEntry[]; empty: string }) {
  const { dispatch } = useApp()
  if (logs.length === 0) return <p className="py-6 text-center text-[14px] text-muted">{empty}</p>
  return (
    <ol className="relative space-y-1 before:absolute before:top-2 before:bottom-2 before:left-[52px] before:w-px before:bg-line">
      {[...logs].reverse().map((l) => {
        const e = EMOTION_MAP[l.emotion]
        return (
          <li key={l.id} className="group animate-rise relative flex items-center gap-3 rounded-2xl py-2 pr-1">
            <time className="w-10 shrink-0 text-right text-[12px] tabular-nums text-muted">{fmtTime(l.ts)}</time>
            <span className="relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-panel-2 text-[15px] ring-2 ring-panel" title={e.label}>
              {e.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px]">{l.text}</p>
              <p className="text-[12px] text-muted">
                {e.label}
                {l.outcome && <> · {OUTCOME[l.outcome]}</>}
                {l.shouldDo && !l.planItemId && <> · 해야 했던 일</>}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dispatch({ type: 'deleteLog', id: l.id })}
              className="h-9 w-9 shrink-0 rounded-full text-muted opacity-60 hover:bg-panel-2 hover:opacity-100"
              aria-label={`'${l.text}' 기록 지우기`}
            >
              ×
            </button>
          </li>
        )
      })}
    </ol>
  )
}
