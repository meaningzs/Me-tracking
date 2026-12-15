import { useState } from 'react'
import { localDate, logsToCsv, logsToText, stateToJson } from '../lib/exportData.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { Button, Card, SectionTitle } from './ui.tsx'

type Format = 'csv' | 'json' | 'txt'
const FORMATS: { id: Format; label: string; hint: string; mime: string }[] = [
  { id: 'csv', label: '표 (CSV)', hint: '엑셀·구글 시트에서 열기', mime: 'text/csv;charset=utf-8' },
  { id: 'txt', label: '일기 (텍스트)', hint: '날짜별로 읽기 좋게', mime: 'text/plain;charset=utf-8' },
  { id: 'json', label: '전체 백업 (JSON)', hint: '계획·보상까지 모두', mime: 'application/json' },
]

export function ExportCard() {
  const { state, now } = useApp()
  const [msg, setMsg] = useState<string>()

  const build = (f: Format) => (f === 'csv' ? logsToCsv(state) : f === 'txt' ? logsToText(state) : stateToJson(state, now))
  const name = (f: Format) => `me-tracking-${localDate(now)}.${f}`

  const download = (f: Format) => {
    try {
      const { mime } = FORMATS.find((x) => x.id === f)!
      const url = URL.createObjectURL(new Blob([build(f)], { type: mime }))
      const a = Object.assign(document.createElement('a'), { href: url, download: name(f) })
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setMsg(`${name(f)} 파일을 저장했어요. 저장이 안 되면 ‘복사’를 눌러주세요.`)
    } catch {
      setMsg('이 화면에서는 파일 저장이 막혀 있어요. ‘복사’를 눌러 붙여넣어 주세요.')
    }
  }
  const copy = async (f: Format) => {
    try {
      await navigator.clipboard.writeText(f === 'csv' ? build(f).replace(/^﻿/, '') : build(f))
      setMsg('클립보드에 복사했어요.')
    } catch {
      setMsg('복사가 막혀 있어요. 파일 저장을 이용해 주세요.')
    }
  }

  const empty = state.logs.length === 0
  return (
    <Card>
      <SectionTitle hint={`지금까지의 기록 ${state.logs.length}개를 내 파일로 가져가요.`}>기록 내보내기</SectionTitle>
      <ul className="space-y-2">
        {FORMATS.map((f) => (
          <li key={f.id} className="flex items-center gap-2 rounded-2xl bg-panel-2 py-2 pr-2 pl-4 ring-1 ring-line">
            <div className="min-w-0 flex-1">
              <p className="text-[15px]">{f.label}</p>
              <p className="text-[12px] text-muted">{f.hint}</p>
            </div>
            <Button className="px-3 text-[14px]" disabled={empty && f.id !== 'json'} onClick={() => download(f.id)}>저장</Button>
            <Button variant="ghost" className="px-3 text-[14px]" disabled={empty && f.id !== 'json'} onClick={() => copy(f.id)}>복사</Button>
          </li>
        ))}
      </ul>
      {msg && <p role="status" className="mt-3 text-[13px] text-muted">{msg}</p>}
    </Card>
  )
}
