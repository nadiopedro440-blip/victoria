import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, distribuicaoRisco, operacoes, postos } from '@/data/mock'
import { dispositivos, transportadoras, viaturas } from '@/data/cadastros'
import { useDados } from '@/lib/dados'
import { ago, litros } from '@/lib/format'

interface Aviso { tom: 'danger' | 'warn'; texto: string; to: string }

export default function PainelAdmin() {
  useDados()
  const emCurso = operacoes.filter((o) => o.estado !== 'concluida')
  const emTransito = emCurso.filter((o) => o.estado === 'em_transito').length
  const retidas = emCurso.filter((o) => o.estado === 'retida').length
  const anomalia = emCurso.filter((o) => o.estado === 'com_anomalia').length
  const concluidas = operacoes.length - emCurso.length
  const criticos = alertas.filter((a) => a.risco === 'critico')
  const ativas = viaturas.filter((v) => v.aprovacao === 'ativa').length
  const porAprovar = viaturas.filter((v) => v.aprovacao === 'pendente' || v.aprovacao === 'ligada').length
  const semSinal = dispositivos.filter((d) => d.matricula !== '—' && d.ultimaComunicacaoMin >= 15).length
  const postosAtivos = postos.filter((p) => p.estado === 'ativo').length
  const licencas = transportadoras.filter((t) => t.estado !== 'valida').length
  const totalRisco = distribuicaoRisco.reduce((s, d) => s + d.valor, 0)

  const avisos: Aviso[] = []
  if (porAprovar > 0) avisos.push({ tom: 'warn', texto: `${porAprovar} viatura(s) por aprovar`, to: '/aprovacoes' })
  if (criticos.length > 0) avisos.push({ tom: 'danger', texto: `${criticos.length} alerta(s) crítico(s) em aberto`, to: '/alertas' })
  if (retidas > 0) avisos.push({ tom: 'danger', texto: `${retidas} operação(ões) retida(s) num posto`, to: '/operacoes' })
  if (semSinal > 0) avisos.push({ tom: 'warn', texto: `${semSinal} unidade(s) sem comunicar há mais de 15 min`, to: '/dispositivos' })
  if (licencas > 0) avisos.push({ tom: 'warn', texto: `${licencas} transportadora(s) com licença a expirar ou suspensa`, to: '/transportadoras' })
  if (postos.length > 0 && postosAtivos < postos.length) avisos.push({ tom: 'warn', texto: `${postos.length - postosAtivos} posto(s) indisponível(is)`, to: '/postos' })

  return (
    <>
      <PageHeader title="Painel do administrador" subtitle="Estado da plataforma, pendências de decisão e operações em curso." />

      <StatStrip items={[
        { label: 'Operações em curso', value: emCurso.length, hint: `${emTransito} em trânsito` },
        { label: 'Com anomalia', value: anomalia, tone: 'warn' },
        { label: 'Retidas', value: retidas, tone: 'danger' },
        { label: 'Concluídas', value: concluidas },
      ]} />
      <StatStrip items={[
        { label: 'Viaturas ativas', value: ativas, hint: `${viaturas.length} registadas` },
        { label: 'Por aprovar', value: porAprovar, tone: 'warn', hint: 'Decisão do administrador' },
        { label: 'Postos ativos', value: postosAtivos, hint: `${postos.length} registados` },
        { label: 'Alertas abertos', value: alertas.length, tone: 'danger', hint: criticos.length ? `${criticos.length} crítico(s)` : undefined },
      ]} />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          <Section title="Operações em curso" right={<Link to="/operacoes" className="text-xs font-semibold text-brand hover:underline">Ver todas</Link>} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead><tr className="border-b border-line">
                  <th className="px-5 py-2.5">Viatura</th><th className="px-3 py-2.5">Transportadora</th><th className="px-3 py-2.5">Percurso</th>
                  <th className="px-3 py-2.5 text-right">Carga</th><th className="px-3 py-2.5">Estado</th><th className="px-5 py-2.5">Risco</th>
                </tr></thead>
                <tbody>
                  {emCurso.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">Sem operações em curso.</td></tr>}
                  {emCurso.map((o) => (
                    <tr key={o.id} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-2.5"><Link to={`/operacoes/${o.id}`} className="block"><span className="plate text-xs">{o.matricula}</span><div className="mt-1 font-mono text-[11.5px] text-muted">{o.id}</div></Link></td>
                      <td className="px-3 py-2.5">{o.transportadora}<div className="text-[11.5px] text-muted">{o.motorista}</div></td>
                      <td className="px-3 py-2.5">{o.origem} → {o.destino}</td>
                      <td className="px-3 py-2.5 text-right tnum">{litros(o.litros)}</td>
                      <td className="px-3 py-2.5"><EstadoBadge estado={o.estado} /></td>
                      <td className="px-5 py-2.5"><RiscoBadge risco={o.risco} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title="Transportadoras" subtitle="Frota e actividade" bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead><tr className="border-b border-line">
                  <th className="px-5 py-2.5">Transportadora</th><th className="px-3 py-2.5 text-right">Viaturas</th>
                  <th className="px-3 py-2.5 text-right">Ativas</th><th className="px-3 py-2.5 text-right">Em curso</th><th className="px-5 py-2.5">Licença</th>
                </tr></thead>
                <tbody>
                  {transportadoras.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-muted">Ainda não há transportadoras.</td></tr>}
                  {transportadoras.map((t) => (
                    <tr key={t.id} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-2.5 font-medium">{t.nome}</td>
                      <td className="px-3 py-2.5 text-right tnum">{viaturas.filter((v) => v.transportadora === t.nome).length}</td>
                      <td className="px-3 py-2.5 text-right tnum">{viaturas.filter((v) => v.transportadora === t.nome && v.aprovacao === 'ativa').length}</td>
                      <td className="px-3 py-2.5 text-right tnum">{emCurso.filter((o) => o.transportadora === t.nome).length}</td>
                      <td className="px-5 py-2.5"><span className={'badge ' + (t.estado === 'valida' ? 'badge-ok' : 'badge-warn')}>{t.estado === 'valida' ? 'Válida' : 'A rever'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Requer atenção" bodyClassName="p-0">
            {avisos.length === 0 ? (
              <div className="flex items-center gap-2 px-5 py-6 text-[13px] text-ok"><CheckCircle2 className="size-4" /> Tudo em ordem.</div>
            ) : (
              <ul>
                {avisos.map((v) => (
                  <li key={v.texto} className="border-t border-line/70 first:border-0">
                    <Link to={v.to} className="flex items-center gap-3 px-5 py-3 hover:bg-ink/[0.04]">
                      <AlertTriangle className={'size-4 shrink-0 ' + (v.tom === 'danger' ? 'text-danger' : 'text-warn')} />
                      <span className="flex-1 text-[13px]">{v.texto}</span>
                      <ArrowRight className="size-3.5 text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Risco das operações">
            {totalRisco === 0 ? <div className="text-[13px] text-muted">Sem operações para classificar.</div> : (
              <ul className="space-y-3">
                {distribuicaoRisco.map((d) => (
                  <li key={d.nome}>
                    <div className="flex justify-between text-[12.5px]"><span>{d.nome}</span><span className="tnum text-muted">{d.valor}</span></div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full" style={{ width: `${(d.valor / totalRisco) * 100}%`, background: d.cor }} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Alertas recentes" right={<Link to="/alertas" className="text-xs font-semibold text-brand hover:underline">Ver todos</Link>} bodyClassName="p-0">
            {alertas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</div>}
            <ul>
              {alertas.slice(0, 5).map((a) => (
                <li key={a.id} className="border-t border-line/70 px-5 py-3 first:border-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><div className="text-[13px] font-semibold">{a.titulo}</div><div className="mt-0.5 text-xs text-muted">{a.detalhe}</div></div>
                    <RiscoBadge risco={a.risco} />
                  </div>
                  <div className="mt-1.5 text-[11.5px] text-muted">{a.matricula} · {ago(a.minutosAtras)}</div>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}