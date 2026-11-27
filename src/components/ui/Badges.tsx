import type { EstadoOperacao, Risco } from '@/types'

const estadoMap: Record<EstadoOperacao, { label: string; cls: string }> = {
  autorizada: { label: 'Autorizada', cls: 'badge-info' },
  em_transito: { label: 'Em trânsito', cls: 'badge-ok' },
  em_fiscalizacao: { label: 'Em fiscalização', cls: 'badge-info' },
  retida: { label: 'Retida', cls: 'badge-danger' },
  com_anomalia: { label: 'Com anomalia', cls: 'badge-warn' },
  em_descarga: { label: 'Em descarga', cls: 'badge-neutral' },
  concluida: { label: 'Concluída', cls: 'badge-neutral' },
}

const riscoMap: Record<Risco, { label: string; cls: string }> = {
  baixo: { label: 'Baixo', cls: 'badge-ok' },
  moderado: { label: 'Moderado', cls: 'badge-warn' },
  elevado: { label: 'Elevado', cls: 'badge-danger' },
  critico: { label: 'Crítico', cls: 'badge-danger' },
}

export function EstadoBadge({ estado }: { estado: EstadoOperacao }) {
  const e = estadoMap[estado]
  return <span className={`badge ${e.cls}`}>{e.label}</span>
}

export function RiscoBadge({ risco }: { risco: Risco }) {
  const r = riscoMap[risco]
  return (
    <span className={`badge ${r.cls}`}>
      {risco === 'critico' && <span className="size-1.5 rounded-full bg-danger" />}
      {r.label}
    </span>
  )
}