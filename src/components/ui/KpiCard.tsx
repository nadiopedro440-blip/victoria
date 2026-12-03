import type { LucideIcon } from 'lucide-react'
import clsx from 'clsx'

type Tone = 'brand' | 'ok' | 'warn' | 'danger' | 'info'

interface Props {
  label: string
  value: string | number
  hint?: string
  icon?: LucideIcon
  tone?: Tone
  spark?: number[]
}

export default function KpiCard({ label, value, hint, tone = 'brand' }: Props) {
  const alerta = (tone === 'danger' || tone === 'warn') && typeof value === 'number' && value > 0
  return (
    <div className={clsx('card kpi px-4 py-3.5', alerta && (tone === 'danger' ? 'kpi-danger' : 'kpi-warn'))}>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={clsx('mt-1.5 text-[26px] leading-none font-semibold tnum', value === 0 && 'text-muted')}>{value}</div>
      {hint && <div className="mt-2 text-xs text-muted">{hint}</div>}
    </div>
  )
}