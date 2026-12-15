import { useState } from 'react'
import { localDate, logsInRange, logsToCsv, logsToText, stateToJson, type ExportRange } from '../lib/exportData.ts'
import { useApp } from '../lib/StoreProvider.tsx'
import { Button, Card, SectionTitle } from './ui.tsx'

type Format = 'csv' | 'json' | 'txt'
const FORMATS: { id: Format; label: string; hint: string; mime: string }[] = [
  { id: 'csv', label: '표 (CSV)', hint: '엑셀·구글 시트에서 열기', mime: 'text/csv;charset=utf-8' },
  { id: 'txt', label: '일기 (텍스트)', hint: '날짜별로 읽기 좋게', mime: 'text/plain;charset=utf-8' },
  { id: 'json', label: '전체 백업 (JSON)', hint: '계획·보상까지 모두', mime: 'application/json' },
]

export function ExportCard() {
  const { state, now, week } = useApp()
  const [msg, setMsg] = useState<string>()
  const [range, setRange] = useState<ExportRange>('all')
  const count = logsInRange(state, range).length

  const build = (f: Format) => (f === 'csv' ? logsToCsv(state, range) : f === 'txt' ? logsToText(state, range) : stateToJson(state, now))
  const name = (f: Format) => `me-tracking-${f !== 'json' && range !== 'all' ? `week${range + 1}-` : ''}${localDate(now)}.${f}`

  const download = (f: Format) => {
    try {
      const { mime } = FORMATS.find((x) => x.id === f)!
      const url = URL.createObjectURL(new Blob([build(f)], { type: mime }))
      const a = Object.assign(document.createElement('a'), { href: url, download: name(f) })
      document.body.append(a)
      a.click()
      // Removing the anchor in the same tick makes Chromium drop the filename.
      setTimeout(() => { a.remove(); URL.revokeObjectURL(url) }, 1000)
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

  const empty = count === 0
  return (
    <Card>
      <SectionTitle hint="내 기록은 내 것이에요. 언제든 파일로 가져갈 수 있어요.">기록 내보내기</SectionTitle>
      <div className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="radiogroup" aria-label="내보낼 기간">
        {(['all', ...Array.from({ length: week + 1 }, (_, i) => i)] as ExportRange[]).map((r) => (
          <button key={String(r)} type="button" role="radio" aria-checked={range === r} onClick={() => setRange(r)}
            className={`min-h-9 shrink-0 rounded-full px-3.5 text-[13px] ring-1 ${range === r ? 'bg-warm text-ink ring-warm' : 'bg-panel-2 text-muted ring-line'}`}>
            {r === 'all' ? '전체' : `${r + 1}주차`}
          </button>
        ))}
      </div>
      <p className="mb-2 text-[13px] text-muted">
        {range === 'all' ? '전체' : `${range + 1}주차`} 기록 {count}개 · 전체 백업(JSON)은 기간과 상관없이 모두 담겨요
      </p>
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
