import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import PainelTransportadora from '@/components/PainelTransportadora'
import { alertas, operacoes } from '@/data/mock'
import { motoristas, viaturas } from '@/data/cadastros'
import { useAuth } from '@/lib/auth'
import { useDados } from '@/lib/dados'
import { ago, litros } from '@/lib/format'

export default function Dashboard() {
  const { user } = useAuth()
  useDados()
  if (user?.perfil === 'transportadora') return <PainelTransportadora />

  const emCurso = operacoes.filter((o) => o.estado !== 'concluida')
  const emTransito = emCurso.filter((o) => o.estado === 'em_transito').length
  const criticos = alertas.filter((a) => a.risco === 'critico')
  const retidas = operacoes.filter((o) => o.estado === 'retida').length
  const podeCriar = user ? ['admin', 'operador'].includes(user.perfil) : false
  const admin = user?.perfil === 'admin'
  const porAprovar = viaturas.filter((v) => v.aprovacao === 'pendente' || v.aprovacao === 'ligada').length + motoristas.filter((m) => m.aprovacao === 'pendente').length

  return (
    <>
      <PageHeader
        title="Painel"
        subtitle="Situação das operações de transporte e dos alertas."
        actions={podeCriar ? <Link to="/nova-operacao" className="btn btn-primary"><Plus className="size-4" /> Nova operação</Link> : undefined}
      />

      {criticos.length > 0 && (
        <Link to="/alertas" className="card hero-alert mb-4 flex items-center gap-4 p-4 group">
          <span className="size-2.5 rounded-full bg-danger dot-alert shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">{criticos.length} alerta(s) crítico(s) a exigir intervenção</div>
            <div className="text-xs text-muted truncate">{criticos.map((a) => `${a.matricula} · ${a.titulo}`).join('  |  ')}</div>
          </div>
          <span className="text-xs font-semibold text-brand flex items-center gap-1 shrink-0">Abrir alertas <ArrowRight className="size-3.5" /></span>
        </Link>
      )}

      <StatStrip
        items={[
          { label: 'Operações em curso', value: emCurso.length, hint: `${emTransito} em trânsito` },
          { label: 'Alertas abertos', value: alertas.length, tone: 'danger', hint: criticos.length ? `${criticos.length} crítico(s)` : undefined },
          { label: 'Operações retidas', value: retidas, tone: 'danger' },
          admin
            ? { label: 'Por aprovar', value: porAprovar, tone: 'warn', hint: 'Viaturas e motoristas' }
            : { label: 'Viaturas ativas', value: viaturas.filter((v) => v.aprovacao === 'ativa').length },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Section className="xl:col-span-2" title="Operações em curso" right={<Link to="/operacoes" className="text-xs font-semibold text-brand hover:underline">Ver todas</Link>} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5">Viatura</th>
                  <th className="px-3 py-2.5">Carga</th>
                  <th className="px-3 py-2.5">Percurso</th>
                  <th className="px-3 py-2.5">Estado</th>
                  <th className="px-5 py-2.5">Risco</th>
                </tr>
              </thead>
              <tbody>
                {emCurso.length === 0 && <tr><td colSpan={5} className="px-5 py-10 text-center text-muted">Sem operações em curso.</td></tr>}
                {emCurso.map((o) => (
                  <tr key={o.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-2.5"><Link to={`/operacoes/${o.id}`} className="block"><span className="plate text-xs">{o.matricula}</span><div className="mt-1 text-[11.5px] text-muted font-mono">{o.id}</div></Link></td>
                    <td className="px-3 py-2.5"><div className="font-medium">{o.combustivel}</div><div className="text-[11.5px] text-muted tnum">{litros(o.litros)}</div></td>
                    <td className="px-3 py-2.5"><div className="font-medium">{o.origem} → {o.destino}</div><div className="text-[11.5px] text-muted">{o.transportadora} · {o.motorista}</div></td>
                    <td className="px-3 py-2.5"><EstadoBadge estado={o.estado} /></td>
                    <td className="px-5 py-2.5"><RiscoBadge risco={o.risco} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Alertas recentes" right={<Link to="/alertas" className="text-xs font-semibold text-brand hover:underline">Ver todos</Link>} bodyClassName="p-0">
          {alertas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</div>}
          <ul>
            {alertas.slice(0, 5).map((a) => (
              <li key={a.id} className="px-5 py-3 border-t border-line/70 first:border-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="text-[13.5px] font-semibold">{a.titulo}</div><div className="mt-0.5 text-xs text-muted">{a.detalhe}</div></div>
                  <RiscoBadge risco={a.risco} />
                </div>
                <div className="mt-1.5 text-[11.5px] text-muted">{a.matricula} · {ago(a.minutosAtras)}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}