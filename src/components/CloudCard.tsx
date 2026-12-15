import { useState, type FormEvent } from 'react'
import { useApp } from '../lib/StoreProvider.tsx'
import { fmtTime } from '../lib/time.ts'
import { Button, Card, SectionTitle } from './ui.tsx'

const PHASE: Record<string, string> = {
  connecting: '연결 중…', syncing: '동기화 중…', synced: '동기화됨', offline: '오프라인 · 다시 연결되면 올라가요', error: '동기화 오류',
}

export function CloudCard() {
  const { sync } = useApp()
  const [mode, setMode] = useState<'link' | 'signin' | null>(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string>()
  const [armed, setArmed] = useState(false)

  if (!sync.enabled) {
    return (
      <Card>
        <SectionTitle>클라우드 동기화</SectionTitle>
        <p className="text-[13px] leading-relaxed text-muted">이 버전은 이 기기에만 저장해요. 기록을 지키려면 아래 ‘기록 내보내기’로 백업해 두세요.</p>
      </Card>
    )
  }

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true); setMsg(undefined)
    try { await fn(); setMsg(ok) } catch (e) { setMsg(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) }
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (!mode || !email.trim()) return
    run(async () => { await sync.requestEmail(email.trim(), mode); setSent(true) }, '메일을 보냈어요. 메일의 링크를 누르거나, 받은 코드를 입력하세요.')
  }
  const verify = (e: FormEvent) => {
    e.preventDefault()
    if (!mode || !code.trim()) return
    run(async () => { await sync.verifyCode(email.trim(), code, mode); setMode(null); setSent(false); setCode('') }, '연결됐어요.')
  }

  return (
    <Card>
      <SectionTitle hint="로그인 없이 바로 쓰고, 원하면 이메일로 다른 기기와 이어요.">클라우드 동기화</SectionTitle>
      <div className="flex items-center justify-between rounded-2xl bg-panel-2 px-4 py-3 text-[14px]">
        <span>
          <span className={`mr-2 inline-block h-2 w-2 rounded-full ${sync.phase === 'synced' ? 'bg-sage' : sync.phase === 'error' ? 'bg-dusk' : 'bg-warm'}`} />
          {PHASE[sync.phase] ?? ''}
          {sync.phase === 'synced' && sync.lastSyncedAt && <span className="text-muted"> · {fmtTime(sync.lastSyncedAt)}</span>}
        </span>
        <button type="button" onClick={sync.syncNow} className="text-[13px] text-muted underline underline-offset-2">지금 동기화</button>
      </div>
      {sync.error && <p className="mt-2 text-[12px] break-all text-dusk">{sync.error}</p>}
      <p className="mt-2 text-[13px] text-muted">{sync.anonymous ? '이메일 없이 이 기기 전용 계정으로 저장 중이에요.' : `${sync.email} 계정으로 저장 중이에요.`}</p>

      {!mode && (
        <div className="mt-3 grid gap-2">
          {sync.anonymous && <Button onClick={() => setMode('link')}>이 기기 기록을 이메일에 연결</Button>}
          <Button variant={sync.anonymous ? 'ghost' : 'soft'} onClick={() => setMode('signin')}>다른 기기에서 쓰던 기록 불러오기</Button>
          {!sync.anonymous && (
            <Button variant="ghost" onBlur={() => setArmed(false)} onClick={() => (armed ? sync.signOut() : setArmed(true))}>
              {armed ? '한 번 더 누르면 로그아웃하고 이 기기 기록을 비워요' : '로그아웃'}
            </Button>
          )}
        </div>
      )}

      {mode && (
        <div className="mt-3 space-y-2">
          <form onSubmit={send} className="flex gap-2">
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="이메일" aria-label="이메일" autoComplete="email"
              className="h-11 min-w-0 flex-1 rounded-2xl bg-panel-2 px-4 text-[16px] ring-1 ring-line placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm" />
            <Button type="submit" disabled={busy || !email.trim()}>{sent ? '다시 보내기' : '메일 받기'}</Button>
          </form>
          {sent && (
            <form onSubmit={verify} className="flex gap-2">
              <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} placeholder="메일로 받은 코드" aria-label="인증 코드" autoComplete="one-time-code"
                className="h-11 min-w-0 flex-1 rounded-2xl bg-panel-2 px-4 text-[16px] tracking-widest ring-1 ring-line placeholder:tracking-normal placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-warm" />
              <Button type="submit" variant="primary" disabled={busy || !code.trim()}>확인</Button>
            </form>
          )}
          <Button variant="ghost" className="w-full" onClick={() => { setMode(null); setSent(false); setMsg(undefined) }}>취소</Button>
        </div>
      )}
      {msg && <p role="status" className="mt-2 text-[13px] text-muted">{msg}</p>}
    </Card>
  )
}
