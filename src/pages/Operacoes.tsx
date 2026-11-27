import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes } from '@/data/mock'
import { litros } from '@/lib/format'
import type { Operacao } from '@/types'

const FILTROS: { id: string; label: string; test: (o: Operacao) => boolean }[] = [
  { id: 'todas', label: 'Todas', test: () => true },
  { id: 'transito', label: 'Em trânsito', test: (o) => o.estado === 'em_transito' },
  { id: 'fiscalizacao', label: 'Em fiscalização', test: (o) => o.estado === 'em_fiscalizacao' },
  { id: 'anomalia', label: 'Com anomalia', test: (o) => o.estado === 'com_anomalia' },
  { id: 'retidas', label: 'Retidas', test: (o) => o.estado === 'retida' },
  { id: 'risco', label: 'Risco elevado/crítico', test: (o) => o.risco === 'elevado' || o.risco === 'critico' },
]

export default function Operacoes() {
  const nav = useNavigate()
  const [filtro, setFiltro] = useState('todas')
  const f = FILTROS.find((x) => x.id === filtro)!
  const rows = operacoes.filter(f.test)

  const columns: Column<Operacao>[] = [
    {
      header: 'Operação',
      cell: (o) => (
        <div>
          <span className="plate text-xs">{o.matricula}</span>
          <div className="mt-1.5 text-[11.5px] text-muted font-mono">{o.id}</div>
        </div>
      ),
    },
    {
      header: 'Transportadora',
      cell: (o) => (
        <div>
          <div className="font-medium">{o.transportadora}</div>
          <div className="text-[11.5px] text-muted">{o.motorista}</div>
        </div>
      ),
    },
    {
      header: 'Carga',
      cell: (o) => (
        <div>
          <div className="font-medium">{o.combustivel}</div>
          <div className="text-[11.5px] text-muted tnum">{litros(o.litros)}</div>
        </div>
      ),
    },
    {
      header: 'Percurso',
      cell: (o) => (
        <div className="font-medium">{o.origem.replace('Terminal ', '')} → {o.destino.replace('Depósito ', '')}</div>
      ),
    },
    {
      header: 'Progresso',
      className: 'w-40',
      cell: (o) => (
        <div>
          <div className="h-1.5 rounded-full bg-line overflow-hidden">
            <div className="h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} />
          </div>
          <div className="mt-1.5 text-[11.5px] text-muted tnum">{o.postosValidados}/{o.postosTotal} postos · {o.progresso}%</div>
        </div>
      ),
    },
    { header: 'Estado', cell: (o) => <EstadoBadge estado={o.estado} /> },
    { header: 'Risco', cell: (o) => <RiscoBadge risco={o.risco} /> },
  ]

  return (
    <>
      <PageHeader title="Operações de transporte" subtitle="Cada viagem é uma operação independente, com manifesto digital e histórico completo." />
      <DataTable
        rows={rows}
        columns={columns}
        getKey={(o) => o.id}
        searchText={(o) => `${o.id} ${o.matricula} ${o.transportadora} ${o.motorista} ${o.destino} ${o.origem}`}
        searchPlaceholder="Pesquisar matrícula, operação, transportadora…"
        onRowClick={(o) => nav(`/operacoes/${o.id}`)}
        filters={
          <div className="flex flex-wrap gap-1.5">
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
        }
      />
    </>
  )
}