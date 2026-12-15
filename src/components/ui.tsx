import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { EMOTIONS } from '../lib/emotions.ts'
import type { EmotionId } from '../lib/types.ts'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl bg-panel p-5 ring-1 ring-line/60 ${className}`}>{children}</section>
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3">
      <h2 className="text-[15px] font-semibold text-cream">{children}</h2>
      {hint && <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{hint}</p>}
    </div>
  )
}

type Variant = 'primary' | 'soft' | 'ghost'
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-warm text-ink hover:bg-warm-deep font-semibold',
  soft: 'bg-panel-2 text-cream hover:bg-line ring-1 ring-line',
  ghost: 'text-muted hover:text-cream hover:bg-panel-2',
}

export function Button({
  variant = 'soft', className = '', ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl px-4 text-[15px] transition-[background-color,transform,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warm ${VARIANTS[variant]} ${className}`}
    />
  )
}

export function Modal({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="animate-rise w-full max-w-md rounded-3xl bg-panel p-6 shadow-2xl ring-1 ring-line outline-none"
      >
        {children}
      </div>
    </div>
  )
}

export function EmotionPicker({ value, onChange, compact }: { value?: EmotionId; onChange: (e: EmotionId) => void; compact?: boolean }) {
  return (
    <div role="radiogroup" aria-label="감정" className="grid grid-cols-4 gap-2">
      {EMOTIONS.map((e) => {
        const active = value === e.id
        return (
          <button
            key={e.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(e.id)}
            className={`flex flex-col items-center gap-0.5 rounded-2xl py-2 transition-[background-color,transform] duration-150 active:scale-95 ${
              active ? 'bg-warm/15 ring-2 ring-warm' : 'bg-panel-2 ring-1 ring-line hover:bg-line'
            } ${compact ? 'min-h-14' : 'min-h-16'}`}
          >
            <span className={compact ? 'text-xl' : 'text-2xl'} aria-hidden>{e.emoji}</span>
            <span className="text-[12px] text-cream/90">{e.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Must be held for `ms` to fire — used for deliberate, high-intent actions. */
export function HoldButton({ ms = 2000, onConfirm, children, className = '' }: { ms?: number; onConfirm: () => void; children: ReactNode; className?: string }) {
  const [progress, setProgress] = useState(0)
  const raf = useRef<number | null>(null)
  const start = useRef(0)

  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current)
    raf.current = null
    setProgress(0)
  }
  const begin = () => {
    start.current = performance.now()
    const step = () => {
      const p = Math.min(1, (performance.now() - start.current) / ms)
      setProgress(p)
      if (p >= 1) {
        raf.current = null
        onConfirm()
        setTimeout(() => setProgress(0), 200)
        return
      }
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
  }
  useEffect(() => stop, [])

  return (
    <button
      type="button"
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !raf.current) { e.preventDefault(); begin() } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop() }}
      className={`relative min-h-12 w-full touch-none select-none overflow-hidden rounded-2xl bg-panel-2 px-4 text-[15px] font-semibold text-warm ring-1 ring-warm/50 ${className}`}
    >
      <span className="absolute inset-y-0 left-0 bg-warm/25" style={{ width: `${progress * 100}%` }} aria-hidden />
      <span className="relative">{children}</span>
    </button>
  )
}

export function Dots({ done, total, locked }: { done: number; total: number; locked?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1" aria-label={`이번 주 ${done}번 / ${total}번`}>
      {Array.from({ length: Math.max(total, done) }, (_, i) => (
        <span
          key={i}
          className={`h-2 w-2 rounded-full ${
            i < done ? (i >= total ? 'bg-dusk' : locked ? 'bg-sage' : 'bg-warm') : 'bg-line'
          }`}
        />
      ))}
    </div>
  )
}

export function Banner({ tone = 'warm', icon, children }: { tone?: 'warm' | 'sage' | 'dusk'; icon?: string; children: ReactNode }) {
  const tones = {
    warm: 'bg-warm/10 text-warm ring-warm/30',
    sage: 'bg-sage/10 text-sage ring-sage/30',
    dusk: 'bg-dusk/10 text-dusk ring-dusk/30',
  }
  return (
    <div className={`flex gap-2.5 rounded-2xl px-4 py-3 text-[14px] leading-relaxed ring-1 ${tones[tone]}`}>
      {icon && <span aria-hidden className="shrink-0">{icon}</span>}
      <div>{children}</div>
    </div>
  )
}
