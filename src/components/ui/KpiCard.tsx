import { useEffect, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import clsx from 'clsx'

type Tone = 'brand' | 'ok' | 'warn' | 'danger' | 'info'

const tones: Record<Tone, string> = {
  brand: 'text-brand bg-brand/12',
  ok: 'text-ok bg-ok/12',
  warn: 'text-warn bg-warn/12',
  danger: 'text-danger bg-danger/12',
  info: 'text-info bg-info/12',
}

function useContar(alvo: number, dur = 900): number {
  const [v, setV] = useState(0)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setV(alvo)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const passo = (t: number) => {
      const k = Math.min((t - t0) / dur, 1)
      const e = 1 - Math.pow(1 - k, 3)
      setV(k < 1 ? Math.round(alvo * e) : alvo)
      if (k < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [alvo, dur])
  return v
}

function Spark({ dados }: { dados: number[] }) {
  if (dados.length < 2) return null
  const w = 96
  const h = 28
  const min = Math.min(...dados)
  const max = Math.max(...dados)
  const span = max - min || 1
  const pts = dados.map((d, i) => `${(i / (dados.length - 1)) * w},${h - 3 - ((d - min) / span) * (h - 6)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="kpi-spark" aria-hidden="true">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

interface Props {
  label: string
  value: string | number
  hint?: string
  icon: LucideIcon
  tone?: Tone
  spark?: number[]
}

export default function KpiCard({ label, value, hint, icon: Icon, tone = 'brand', spark }: Props) {
  const numero = typeof value === 'number'
  const animado = useContar(numero ? value : 0)

  return (
    <div className="card card-hover kpi p-5">
      <div className="flex items-start justify-between">
        <div className="text-[13px] text-muted font-medium">{label}</div>
        <div className={clsx('kpi-ico size-9 rounded-lg grid place-items-center', tones[tone])}>
          <Icon className="size-[18px]" strokeWidth={1.9} />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="kpi-num text-[32px] leading-none font-bold tnum">{numero ? animado : value}</div>
        {spark && (
          <span className={clsx(tones[tone].split(' ')[0])}>
            <Spark dados={spark} />
          </span>
        )}
      </div>
      {hint && <div className="mt-2.5 text-xs text-muted">{hint}</div>}
    </div>
  )
}