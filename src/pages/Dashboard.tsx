import {
  Route as RouteIcon, WifiOff, TriangleAlert, ClipboardCheck,
  Building2, Truck, MapPin, OctagonX, Download, Plus, ArrowRight,
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/ui/PageHeader'
import KpiCard from '@/components/ui/KpiCard'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, distribuicaoRisco, operacoes, operacoesPorDia, postos, resumo } from '@/data/mock'
import { transportadoras } from '@/data/cadastros'
import { useAuth } from '@/lib/auth'
import { useDados } from '@/lib/dados'
import { exportCsv } from '@/lib/csv'
import { ago, litros } from '@/lib/format'













const tooltipStyle = {
  background: 'var(--color-elevated)',
  border: '1px solid var(--color-line)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-ink)',
}

const saudacao = () => {
  const h = Number(new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', hour12: false, timeZone: 'Africa/Luanda' }).format(new Date()))
  return h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite'
}

export default function Dashboard() {
  const { user } = useAuth()
  const primeiro = user?.nome.split(' ')[0] ?? ''
  useDados()
  const emCurso = operacoes.filter((o) => o.estado !== 'concluida')
  const emTransito = emCurso.filter((o) => o.estado === 'em_transito').length
  const semComunicacao = operacoes.filter((o) => o.ultimaComunicacaoMin >= 15).length
  const anomaliasAbertas = alertas.length
  const criticos = alertas.filter((a) => a.risco === 'critico')
  const retidas = operacoes.filter((o) => o.estado === 'retida').length
  const totalRisco = distribuicaoRisco.reduce((s, d) => s + d.valor, 0)
  const postosFora = postos.filter((p) => p.estado !== 'ativo').length
  const licencasEmRisco = transportadoras.filter((t) => t.estado !== 'valida').length
  const serieConcluidas = operacoesPorDia.map((d) => d.concluidas)
  const serieAnomalias = operacoesPorDia.map((d) => d.anomalias)

  return (
    <>
      <PageHeader
        title="Painel de controlo"
        subtitle="Situação operacional do transporte de combustíveis, alertas e fiscalizações."
        actions={
          <>
            <button
              className="btn"
              onClick={() =>
                exportCsv(
                  'operacoes.csv',
                  operacoes.map((o) => ({
                    operacao: o.id, matricula: o.matricula, transportadora: o.transportadora, motorista: o.motorista,
                    combustivel: o.combustivel, litros: o.litros, origem: o.origem, destino: o.destino, estado: o.estado, risco: o.risco,
                  })),
                )
              }
            >
              <Download className="size-4" /> Exportar
            </button>
            {user && ['admin', 'operador', 'transportadora'].includes(user.perfil) && <Link to="/registos" className="btn btn-primary"><Plus className="size-4" /> Nova operação</Link>}
          </>
        }
      />

      <section className="card hero-day p-5 mb-4">
        <div className="text-[13px] text-muted">{saudacao()}, {primeiro}</div>
        <div className="mt-1 text-[19px] font-semibold leading-snug">
          {emCurso.length} operações em curso, {emTransito} em trânsito normal e {retidas} retida(s) para inspecção.
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[12.5px] text-muted">
          <span><span className="font-semibold text-ink tnum">{semComunicacao}</span> sem comunicação</span>
          <span><span className="font-semibold text-ink tnum">{anomaliasAbertas}</span> alertas abertos</span>
          <span><span className="font-semibold text-ink tnum">{resumo.fiscalizacoesHoje}</span> fiscalizações hoje</span>
        </div>
      </section>

      {criticos.length > 0 && (
        <Link to="/alertas" className="card hero-alert mb-4 flex items-center gap-4 p-4 group">
          <span className="size-2.5 rounded-full bg-danger dot-alert shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold">
              {criticos.length} alerta(s) crítico(s) a exigir intervenção prioritária
            </div>
            <div className="text-xs text-muted truncate">
              {criticos.map((a) => `${a.matricula} · ${a.titulo}`).join('  |  ')}
            </div>
          </div>
          <span className="text-xs font-semibold text-brand flex items-center gap-1 shrink-0">
            Abrir alertas <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Operações em curso" value={emCurso.length} hint={`${emTransito} em trânsito normal`} icon={RouteIcon} tone="brand" spark={serieConcluidas} />
        <KpiCard label="Viaturas sem comunicação" value={semComunicacao} hint="Sem sinal há mais de 15 min" icon={WifiOff} tone="warn" />
        <KpiCard label="Anomalias abertas" value={anomaliasAbertas} hint={`${criticos.length} crítico(s) a exigir acção`} icon={TriangleAlert} tone="danger" spark={serieAnomalias} />
        <KpiCard label="Fiscalizações hoje" value={resumo.fiscalizacoesHoje} hint="Registos com identidade do fiscal" icon={ClipboardCheck} tone="ok" />
        <KpiCard
          label="Transportadoras"
          value={resumo.transportadoras}
          hint={licencasEmRisco === 0 ? 'Todas com licença válida' : `${licencasEmRisco} com licença a expirar ou suspensa`}
          icon={Building2}
          tone="info"
        />
        <KpiCard label="Viaturas cadastradas" value={resumo.viaturas} hint={`${resumo.motoristas} motoristas registados`} icon={Truck} tone="info" />
        <KpiCard
          label="Postos activos"
          value={`${resumo.postosAtivos}/${resumo.postosTotal}`}
          hint={postosFora === 0 ? 'Todos operacionais' : `${postosFora} posto(s) indisponível(eis)`}
          icon={MapPin}
          tone="ok"
        />
        <KpiCard label="Operações retidas" value={retidas} hint="A aguardar inspecção" icon={OctagonX} tone="danger" />
      </div>

      {/* Gráficos */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Section
          className="xl:col-span-2"
          title="Operações por dia"
          subtitle="Últimos 14 dias · concluídas e com anomalia"
          right={
            <div className="flex items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-brand" /> Concluídas</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-danger" /> Anomalias</span>
            </div>
          }
        >
          {operacoesPorDia.length === 0 && <EstadoVazio titulo="Ainda sem histórico" texto="O gráfico aparece quando houver operações registadas." />}
          <div className={operacoesPorDia.length === 0 ? 'hidden' : 'h-[280px] -ml-3'}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={operacoesPorDia} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gBrand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="dia" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} interval={1} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={36} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--color-line)' }} />
                <Area type="monotone" dataKey="concluidas" name="Concluídas" stroke="var(--color-brand)" strokeWidth={2.2} fill="url(#gBrand)" />
                <Area type="monotone" dataKey="anomalias" name="Anomalias" stroke="var(--color-danger)" strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Section>

        <Section title="Risco das operações" subtitle="Distribuição actual">
          <div className="relative h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={distribuicaoRisco} dataKey="valor" nameKey="nome" innerRadius={58} outerRadius={82} paddingAngle={3} stroke="none">
                  {distribuicaoRisco.map((d) => <Cell key={d.nome} fill={d.cor} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="text-center">
                <div className="text-3xl font-bold tnum">{totalRisco}</div>
                <div className="text-xs text-muted">operações</div>
              </div>
            </div>
          </div>
          <ul className="mt-3 space-y-2">
            {distribuicaoRisco.map((d) => (
              <li key={d.nome} className="flex items-center justify-between text-[13px]">
                <span className="flex items-center gap-2 text-muted">
                  <span className="size-2.5 rounded-sm" style={{ background: d.cor }} /> {d.nome}
                </span>
                <span className="font-semibold tnum">{d.valor}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {/* Operações + alertas */}
      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Section
          className="xl:col-span-2"
          title="Operações em curso"
          subtitle="Acompanhamento por viatura · clique para abrir o detalhe"
          right={<Link to="/operacoes" className="text-xs font-semibold text-brand hover:underline">Ver todas</Link>}
          bodyClassName="pt-4"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="text-xs text-muted border-b border-line">
                  <th className="font-medium px-5 py-2.5">Viatura</th>
                  <th className="font-medium px-3 py-2.5">Carga</th>
                  <th className="font-medium px-3 py-2.5">Percurso</th>
                  <th className="font-medium px-3 py-2.5 w-36">Progresso</th>
                  <th className="font-medium px-3 py-2.5">Estado</th>
                  <th className="font-medium px-5 py-2.5">Risco</th>
                </tr>
              </thead>
              <tbody>
                {emCurso.length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-10 text-center text-[13px] text-muted">Sem operações em curso.</td></tr>
                )}
                {emCurso.map((o) => (
                  <tr key={o.id} className="border-b border-line/70 last:border-0 transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/operacoes/${o.id}`} className="block">
                        <span className="plate text-xs">{o.matricula}</span>
                        <div className="mt-1.5 text-[11.5px] text-muted font-mono">{o.id}</div>
                      </Link>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{o.combustivel}</div>
                      <div className="text-[11.5px] text-muted tnum">{litros(o.litros)}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{o.origem.replace('Terminal ', '')} → {o.destino.replace('Depósito ', '')}</div>
                      <div className="text-[11.5px] text-muted">{o.transportadora}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="h-1.5 rounded-full bg-line overflow-hidden">
                        <div className="bar-grow h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} />
                      </div>
                      <div className="mt-1.5 text-[11.5px] text-muted tnum">
                        {o.postosValidados}/{o.postosTotal} postos · {o.progresso}%
                      </div>
                    </td>
                    <td className="px-3 py-3"><EstadoBadge estado={o.estado} /></td>
                    <td className="px-5 py-3"><RiscoBadge risco={o.risco} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Alertas recentes"
          subtitle="Últimas anomalias detectadas"
          right={<Link to="/alertas" className="text-xs font-semibold text-brand hover:underline">Ver todos</Link>}
          bodyClassName="pt-3 pb-2"
        >
          <ul>
            {alertas.length === 0 && <li className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</li>}
            {alertas.slice(0, 5).map((a) => (
              <li key={a.id} className="px-5 py-3 border-b border-line/70 last:border-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold">{a.titulo}</div>
                    <div className="mt-0.5 text-xs text-muted">{a.detalhe}</div>
                  </div>
                  <RiscoBadge risco={a.risco} />
                </div>
                <div className="mt-2 flex items-center gap-3 text-[11.5px] text-muted">
                  <span className="plate !text-[11px] !py-0">{a.matricula}</span>
                  <span>{ago(a.minutosAtras)}</span>
                  <span className="font-mono">{a.id}</span>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {/* Postos */}
      <Section
        className="mt-4"
        title="Postos de controlo"
        subtitle="Estado e actividade de hoje"
        right={<Link to="/postos" className="text-xs font-semibold text-brand hover:underline">Gerir postos</Link>}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {postos.length === 0 && (
            <div className="sm:col-span-full">
              <EstadoVazio titulo="Sem postos de controlo" texto="Registe o primeiro posto para o ver aqui." acao={{ label: 'Registar posto', to: '/registos' }} />
            </div>
          )}
          {postos.map((p) => (
            <div key={p.codigo} className="rounded-lg border border-line bg-elevated/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[13.5px] font-semibold">{p.nome}</div>
                  <div className="text-[11.5px] text-muted font-mono mt-0.5">{p.codigo}</div>
                </div>
                <span className={`badge ${p.estado === 'ativo' ? 'badge-ok' : 'badge-danger'}`}>
                  {p.estado === 'ativo' ? 'Activo' : 'Indisponível'}
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="text-2xl font-bold tnum leading-none">{p.fiscalizacoesHoje}</div>
                  <div className="text-[11.5px] text-muted mt-1">fiscalizações hoje</div>
                </div>
                <div className="text-right text-[11.5px] text-muted">
                  Fiscal de serviço
                  <div className="text-ink text-[12.5px] font-medium">{p.fiscalDeServico}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}