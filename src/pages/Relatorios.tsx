import { Building2, ClipboardCheck, Cpu, Download, Fuel, Route as RouteIcon, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { operacoes, postos } from '@/data/mock'
import { dispositivos, transportadoras } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'

const TOLERANCIA = 0.5

const conciliacao = [
  { nome: 'Kwanza Cargas', declarado: 412, recebido: 410.2 },
  { nome: 'TransPetro', declarado: 468, recebido: 465.9 },
  { nome: 'Atlântico', declarado: 301, recebido: 299.4 },
  { nome: 'Cunene Fuel', declarado: 224, recebido: 222.7 },
  { nome: 'Benguela Oil', declarado: 256, recebido: 252.1 },
  { nome: 'Huíla', declarado: 63, recebido: 60.8 },
]

const anomaliasTipo = [
  { tipo: 'Desvio de percurso', total: 14 },
  { tipo: 'Passagem sem validação', total: 11 },
  { tipo: 'Perda de comunicação', total: 9 },
  { tipo: 'Abertura não prevista', total: 6 },
  { tipo: 'Alteração de peso', total: 5 },
  { tipo: 'Viatura não registada', total: 4 },
  { tipo: 'Diferença na entrega', total: 3 },
]

const dif = (d: number, r: number) => ((d - r) / d) * 100

const tooltipStyle = {
  background: 'var(--color-elevated)',
  border: '1px solid var(--color-line)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-ink)',
}

interface Relatorio {
  icon: LucideIcon
  titulo: string
  descricao: string
  gerar: () => void
}

const RELATORIOS: Relatorio[] = [
  {
    icon: RouteIcon,
    titulo: 'Operações do período',
    descricao: 'Todas as operações com viatura, motorista, carga, percurso, estado e risco.',
    gerar: () =>
      exportCsv(
        'operacoes.csv',
        operacoes.map((o) => ({
          operacao: o.id, matricula: o.matricula, transportadora: o.transportadora, motorista: o.motorista,
          combustivel: o.combustivel, litros: o.litros, origem: o.origem, destino: o.destino, estado: o.estado, risco: o.risco,
        })),
      ),
  },
  {
    icon: Fuel,
    titulo: 'Conciliação de cargas',
    descricao: 'Quantidade declarada contra recebida, com a diferença e a verificação da tolerância.',
    gerar: () =>
      exportCsv(
        'conciliacao.csv',
        conciliacao.map((c) => ({
          transportadora: c.nome,
          declarado_milhares_L: c.declarado,
          recebido_milhares_L: c.recebido,
          diferenca_pct: dif(c.declarado, c.recebido).toFixed(2),
          dentro_da_tolerancia: dif(c.declarado, c.recebido) <= TOLERANCIA ? 'Sim' : 'Não',
        })),
      ),
  },
  {
    icon: ClipboardCheck,
    titulo: 'Fiscalizações por posto',
    descricao: 'Actividade de cada posto de controlo e fiscal de serviço.',
    gerar: () =>
      exportCsv(
        'fiscalizacoes_por_posto.csv',
        postos.map((p) => ({ codigo: p.codigo, posto: p.nome, estado: p.estado, fiscal_de_servico: p.fiscalDeServico, fiscalizacoes_hoje: p.fiscalizacoesHoje })),
      ),
  },
  {
    icon: TriangleAlert,
    titulo: 'Anomalias por tipo',
    descricao: 'Distribuição das anomalias detectadas nos últimos 30 dias.',
    gerar: () => exportCsv('anomalias_por_tipo.csv', anomaliasTipo),
  },
  {
    icon: Building2,
    titulo: 'Transportadoras',
    descricao: 'Situação de licenciamento, frota e volume de operações.',
    gerar: () =>
      exportCsv(
        'transportadoras.csv',
        transportadoras.map((t) => ({ id: t.id, nome: t.nome, nif: t.nif, licenca: t.licenca, situacao: t.estado, frota: t.frota, operacoes_mes: t.operacoesMes })),
      ),
  },
  {
    icon: Cpu,
    titulo: 'Equipamentos e integridade',
    descricao: 'Estado dos dispositivos embarcados, firmware e indícios de manipulação.',
    gerar: () => exportCsv('dispositivos.csv', dispositivos),
  },
]

export default function Relatorios() {
  return (
    <>
      <PageHeader title="Relatórios" subtitle="Relatórios operacionais e de conciliação para consulta, auditoria e partilha com as entidades competentes." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {RELATORIOS.map((r) => (
          <div key={r.titulo} className="card card-hover p-5 flex flex-col">
            <div className="size-10 rounded-lg bg-brand/12 text-brand grid place-items-center">
              <r.icon className="size-5" strokeWidth={1.8} />
            </div>
            <h3 className="mt-4 text-[15px] font-semibold">{r.titulo}</h3>
            <p className="mt-1 text-[13px] text-muted flex-1">{r.descricao}</p>
            <button className="btn mt-5 self-start" onClick={r.gerar}><Download className="size-4" /> Gerar CSV</button>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Section title="Conciliação por transportadora" subtitle="Milhares de litros · declarado contra recebido">
          <div className="h-[260px] -ml-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={conciliacao} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="nome" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={40} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(28,26,22,0.05)' }} />
                <Bar dataKey="declarado" name="Declarado" fill="var(--color-muted)" fillOpacity={0.55} radius={[4, 4, 0, 0]} />
                <Bar dataKey="recebido" name="Recebido" fill="var(--color-brand)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {conciliacao.map((c) => {
              const d = dif(c.declarado, c.recebido)
              return (
                <li key={c.nome} className="flex items-center justify-between text-[13px] rounded-lg border border-line bg-elevated/50 px-3 py-2">
                  <span>{c.nome}</span>
                  <span className="flex items-center gap-2">
                    <span className="font-mono tnum text-muted">{d.toFixed(2).replace('.', ',')}%</span>
                    <Tag tom={d <= TOLERANCIA ? 'ok' : 'danger'}>{d <= TOLERANCIA ? 'Dentro' : 'Investigar'}</Tag>
                  </span>
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-xs text-muted">Tolerância técnica de {String(TOLERANCIA).replace('.', ',')}%. Uma diferença fora da tolerância exige investigação, e não é automaticamente um desvio ilícito.</p>
        </Section>

        <Section title="Anomalias por tipo" subtitle="Últimos 30 dias">
          <div className="h-[340px] -ml-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={anomaliasTipo} layout="vertical" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" horizontal={false} />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} />
                <YAxis type="category" dataKey="tipo" tickLine={false} axisLine={false} width={150} tick={{ fill: 'var(--color-ink)', fontSize: 12 }} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(28,26,22,0.05)' }} />
                <Bar dataKey="total" name="Ocorrências" fill="var(--color-brand)" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Section>
      </div>
    </>
  )
}