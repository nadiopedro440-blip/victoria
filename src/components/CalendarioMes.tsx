import type { ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const isoDia = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
export const hojeLuanda = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(new Date())

interface Props {
  ano: number
  mes: number
  onMes: (delta: number) => void
  selecionados?: string[]
  foco?: string | null
  onDia: (dia: string) => void
  nota?: (dia: string) => ReactNode
}

export default function CalendarioMes({ ano, mes, onMes, selecionados = [], foco = null, onDia, nota }: Props) {
  const hoje = hojeLuanda()
  const dias = new Date(ano, mes + 1, 0).getDate()
  const offset = (new Date(ano, mes, 1).getDay() + 6) % 7
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button className="btn !py-1.5 !px-2.5" onClick={() => onMes(-1)} aria-label="Mês anterior"><ChevronLeft className="size-4" /></button>
        <div className="text-[14px] font-semibold">{MESES[mes]} {ano}</div>
        <button className="btn !py-1.5 !px-2.5" onClick={() => onMes(1)} aria-label="Mês seguinte"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">{SEMANA.map((s) => <div key={s}>{s}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: offset }, (_, i) => <div key={'v' + i} />)}
        {Array.from({ length: dias }, (_, i) => {
          const d = isoDia(ano, mes, i + 1)
          return (
            <button key={d} onClick={() => onDia(d)}
              className={clsx('min-h-[52px] rounded-lg border px-1.5 py-1 text-left text-[12.5px] transition-colors',
                selecionados.includes(d) ? 'border-brand bg-brand/15' : foco === d ? 'border-ink/40' : 'border-line hover:bg-ink/[0.04]',
                d < hoje && 'opacity-50', d === hoje && 'ring-1 ring-brand/50')}>
              <div className="font-medium">{i + 1}</div>
              {nota?.(d)}
            </button>
          )
        })}
      </div>
    </div>
  )
}