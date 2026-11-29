import { useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import {
  BellRing, CornerUpRight, Cpu, Fuel, LockOpen, MapPinOff, OctagonX, Scale, Send, TriangleAlert, WifiOff,
  type LucideIcon,
} from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import KpiCard from '@/components/ui/KpiCard'
import { RiscoBadge } from '@/components/ui/Badges'
import { alertas } from '@/data/mock'
import { ago } from '@/lib/format'
import { useDados } from '@/lib/dados'
import { tratarAlerta } from '@/lib/acoes'
import type { TipoAlerta } from '@/types'

const ICONES: Record<TipoAlerta, LucideIcon> = {
  desvio_percurso: CornerUpRight,
  abertura_nao_autorizada: LockOpen,
  alteracao_peso: Scale,
  perda_comunicacao: WifiOff,
  posto_sem_validacao: MapPinOff,
  hardware_inconsistente: Cpu,
  viatura_nao_registada: TriangleAlert,
  diferenca_entrega: Fuel,
}

const ESTADO = {
  nova: { label: 'Nova', cls: 'badge-info' },
  em_analise: { label: 'Em análise', cls: 'badge-warn' },
  encaminhada: { label: 'Encaminhada', cls: 'badge-neutral' },
}

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'critico', label: 'Crítico' },
  { id: 'elevado', label: 'Elevado' },
  { id: 'moderado', label: 'Moderado' },
]

export default function Alertas() {
  useDados()
  const lista = alertas
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todos')

  const mudar = async (id: string, estado: 'em_analise' | 'encaminhada') => {
    setErro('')
    const r = await tratarAlerta(id, estado)
    if (!r.ok) setErro(r.erro ?? 'Não foi possível actualizar o alerta.')
  }

  const visiveis = lista.filter((a) => filtro === 'todos' || a.risco === filtro)

  return (
    <>
      <PageHeader
        title="Alertas e ocorrências"
        subtitle="Anomalias detectadas pelo motor de conciliação. O sistema identifica irregularidades. A decisão e a qualificação cabem às autoridades."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        <KpiCard label="Total de alertas" value={lista.length} icon={BellRing} tone="info" />
        <KpiCard label="Críticos" value={lista.filter((a) => a.risco === 'critico').length} icon={OctagonX} tone="danger" />
        <KpiCard label="Em análise" value={lista.filter((a) => a.estado === 'em_analise').length} icon={TriangleAlert} tone="warn" />
        <KpiCard label="Encaminhados" value={lista.filter((a) => a.estado === 'encaminhada').length} icon={Send} tone="ok" />
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {FILTROS.map((x) => (
          <button
            key={x.id}
            onClick={() => setFiltro(x.id)}
            className={clsx(
              'rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors',
              filtro === x.id ? 'bg-brand/15 border-brand/40 text-brand' : 'border-line text-muted hover:text-ink hover:bg-ink/[0.04]',
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      {erro && <div className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      <div className="space-y-3">
        {visiveis.map((a) => {
          const Icon = ICONES[a.tipo]
          const e = ESTADO[a.estado]
          return (
            <article key={a.id} className="card card-hover p-5 flex flex-col gap-4 md:flex-row md:items-center">
              <div className="size-11 shrink-0 rounded-xl bg-elevated border border-line grid place-items-center text-brand">
                <Icon className="size-5" strokeWidth={1.8} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[14.5px] font-semibold">{a.titulo}</h3>
                  <RiscoBadge risco={a.risco} />
                  <span className={`badge ${e.cls}`}>{e.label}</span>
                </div>
                <p className="mt-1 text-[13px] text-muted">{a.detalhe}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
                  <span className="plate !text-[11px] !py-0">{a.matricula}</span>
                  <span>{ago(a.minutosAtras)}</span>
                  <span className="font-mono">{a.id}</span>
                  {a.operacaoId && (
                    <Link to={`/operacoes/${a.operacaoId}`} className="text-brand font-semibold hover:underline">Ver operação</Link>
                  )}
                </div>
              </div>
              <div className="flex gap-2 md:shrink-0">
                {a.estado === 'nova' && <button className="btn" onClick={() => void mudar(a.id, 'em_analise')}>Assumir análise</button>}
                {a.estado !== 'encaminhada' && (
                  <button className="btn btn-primary" onClick={() => void mudar(a.id, 'encaminhada')}>
                    <Send className="size-4" /> Encaminhar
                  </button>
                )}
              </div>
            </article>
          )
        })}
        {visiveis.length === 0 && <div className="card p-10 text-center text-muted">Sem alertas para este filtro.</div>}
      </div>
    </>
  )
}