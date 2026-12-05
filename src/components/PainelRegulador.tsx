import { Link } from 'react-router-dom'
import { ClipboardList, Radar, ScrollText, Search } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import { RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { transportadoras, viaturas } from '@/data/cadastros'
import { useDados } from '@/lib/dados'
import { ago } from '@/lib/format'

const ATALHOS = [
  { to: '/sala-controlo', label: 'Sala de controlo', texto: 'Monitorização em tempo real', icon: Radar },
  { to: '/relatorios', label: 'Relatórios', texto: 'Operações e conformidade', icon: ClipboardList },
  { to: '/auditoria', label: 'Auditoria', texto: 'Acções e consultas registadas', icon: ScrollText },
  { to: '/consulta', label: 'Consulta', texto: 'Por matrícula ou operação', icon: Search },
]

export default function PainelRegulador() {
  useDados()
  const emCurso = operacoes.filter((o) => o.estado !== 'concluida')
  const criticos = alertas.filter((a) => a.risco === 'critico')
  const retidas = emCurso.filter((o) => o.estado === 'retida').length
  const comRisco = operacoes.filter((o) => o.risco === 'elevado' || o.risco === 'critico').length
  const conformidade = operacoes.length ? Math.round(((operacoes.length - comRisco) / operacoes.length) * 100) : null
  const postosAtivos = postos.filter((p) => p.estado === 'ativo').length

  const linhas = transportadoras.map((t) => {
    const ops = operacoes.filter((o) => o.transportadora === t.nome)
    const risco = ops.filter((o) => o.risco === 'elevado' || o.risco === 'critico').length
    return {
      id: t.id, nome: t.nome, frota: viaturas.filter((v) => v.transportadora === t.nome && v.aprovacao === 'ativa').length,
      total: ops.length, curso: ops.filter((o) => o.estado !== 'concluida').length, risco,
      conf: ops.length ? Math.round(((ops.length - risco) / ops.length) * 100) : null,
    }
  })

  return (
    <>
      <PageHeader title="Painel de supervisão" subtitle="Acompanhamento do transporte de combustíveis. Perfil de leitura: não altera operações nem cadastros." />
      <StatStrip items={[
        { label: 'Operações em curso', value: emCurso.length, hint: `${operacoes.length} no total` },
        { label: 'Conformidade', value: conformidade === null ? '—' : `${conformidade} %`, hint: 'Operações sem risco elevado' },
        { label: 'Alertas críticos', value: criticos.length, tone: 'danger', hint: `${alertas.length} abertos` },
        { label: 'Retidas em posto', value: retidas, tone: 'danger', hint: `${postosAtivos} postos ativos` },
      ]} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ATALHOS.map((a) => (
          <Link key={a.to} to={a.to} className="card card-hover flex items-center gap-3 px-4 py-3.5">
            <a.icon className="size-5 shrink-0 text-brand" strokeWidth={1.7} />
            <div className="min-w-0"><div className="text-[13.5px] font-semibold">{a.label}</div><div className="truncate text-xs text-muted">{a.texto}</div></div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Section className="xl:col-span-2" title="Desempenho por transportadora" subtitle="Indicador de acompanhamento; um alerta é um indício para verificação, não uma acusação" bodyClassName="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead><tr className="border-b border-line">
                <th className="px-5 py-2.5">Transportadora</th><th className="px-3 py-2.5 text-right">Viaturas ativas</th>
                <th className="px-3 py-2.5 text-right">Operações</th><th className="px-3 py-2.5 text-right">Em curso</th>
                <th className="px-3 py-2.5 text-right">Com risco</th><th className="px-5 py-2.5 text-right">Conformidade</th>
              </tr></thead>
              <tbody>
                {linhas.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-muted">Ainda não há transportadoras.</td></tr>}
                {linhas.map((l) => (
                  <tr key={l.id} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-2.5 font-medium">{l.nome}</td>
                    <td className="px-3 py-2.5 text-right tnum">{l.frota}</td>
                    <td className="px-3 py-2.5 text-right tnum">{l.total}</td>
                    <td className="px-3 py-2.5 text-right tnum">{l.curso}</td>
                    <td className="px-3 py-2.5 text-right tnum">{l.risco}</td>
                    <td className="px-5 py-2.5 text-right tnum">{l.conf === null ? '—' : `${l.conf} %`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Alertas recentes" right={<Link to="/alertas" className="text-xs font-semibold text-brand hover:underline">Ver todos</Link>} bodyClassName="p-0">
          {alertas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</div>}
          <ul>
            {alertas.slice(0, 6).map((a) => (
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
    </>
  )
}