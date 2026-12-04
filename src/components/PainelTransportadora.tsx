import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import MapaViagem from '@/components/MapaViagem'
import { alertas, operacoes } from '@/data/mock'
import { motoristas, viaturas } from '@/data/cadastros'
import { useDados } from '@/lib/dados'
import { ago } from '@/lib/format'

export default function PainelTransportadora() {
  useDados()
  const [sel, setSel] = useState<string | null>(null)
  const ativas = operacoes.filter((o) => o.estado !== 'concluida')
  const atual = sel && ativas.some((o) => o.id === sel) ? sel : (ativas[0]?.id ?? null)
  const porAprovar = viaturas.filter((v) => v.aprovacao === 'pendente' || v.aprovacao === 'ligada').length + motoristas.filter((m) => m.aprovacao === 'pendente').length

  return (
    <>
      <PageHeader
        title="Painel da transportadora"
        subtitle="As suas operações em tempo real."
        actions={<Link to="/nova-operacao" className="btn btn-primary"><Plus className="size-4" /> Nova operação</Link>}
      />
      <StatStrip
        items={[
          { label: 'Operações em curso', value: ativas.length },
          { label: 'Viaturas ativas', value: viaturas.filter((v) => v.aprovacao === 'ativa').length },
          { label: 'Por aprovar', value: porAprovar, tone: 'warn', hint: 'Viaturas e motoristas' },
          { label: 'Alertas abertos', value: alertas.length, tone: 'danger' },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        {atual ? (
          <MapaViagem id={atual} />
        ) : (
          <section className="card"><EstadoVazio titulo="Sem operações em curso" texto="Crie uma operação para acompanhar o trajeto aqui." acao={{ label: 'Nova operação', to: '/nova-operacao' }} /></section>
        )}
        <Section title={`Operações (${ativas.length})`} subtitle="Seleccione para ver o trajeto" bodyClassName="p-0">
          {ativas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem operações em curso.</div>}
          <ul>
            {ativas.map((o) => (
              <li key={o.id}>
                <button onClick={() => setSel(o.id)} className={clsx('w-full text-left px-5 py-3 border-t border-line/70', atual === o.id ? 'bg-ink/[0.06]' : 'hover:bg-ink/[0.03]')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="plate text-xs">{o.matricula}</span>
                    <RiscoBadge risco={o.risco} />
                  </div>
                  <div className="mt-1.5 text-[12.5px] text-muted truncate">{o.motorista} · {o.origem} → {o.destino}</div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-1.5 flex-1 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} /></div>
                    <EstadoBadge estado={o.estado} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
      {alertas.length > 0 && (
        <Section className="mt-4" title="Alertas das suas operações" bodyClassName="p-0">
          <ul>
            {alertas.slice(0, 5).map((a) => (
              <li key={a.id} className="px-5 py-3 border-t border-line/70 first:border-0 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold">{a.titulo}</div>
                  <div className="text-xs text-muted">{a.detalhe}</div>
                  <div className="mt-1 text-[11.5px] text-muted">{a.matricula} · {ago(a.minutosAtras)}</div>
                </div>
                <RiscoBadge risco={a.risco} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}