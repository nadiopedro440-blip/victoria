import { useEffect, useMemo, useState } from 'react'
import { Building2, ClipboardCheck, Cpu, Download, Fuel, Route as RouteIcon, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { postos } from '@/data/mock'
import { dispositivos, motoristas, transportadoras } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'
import { supabase } from '@/lib/supabase'

type Linha = Record<string, unknown>
interface Alerta { tipo: string }
interface Fisc { posto_codigo: string; resultado: string }
interface Pes { operacao_id: string; tipo: string; peso_kg: number }

const t = (v: unknown) => (v == null ? '' : String(v))
const luanda = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(d)
const pct = (n: number) => n.toFixed(2).replace('.', ',')
const sel = 'rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[13px]'

const ALERTA: Record<string, string> = {
  desvio_percurso: 'Desvio de percurso', abertura_nao_autorizada: 'Abertura não autorizada', alteracao_peso: 'Alteração de peso',
  perda_comunicacao: 'Perda de comunicação', posto_sem_validacao: 'Passagem sem validação', hardware_inconsistente: 'Hardware inconsistente',
  viatura_nao_registada: 'Viatura não registada', diferenca_entrega: 'Diferença na entrega', massa_acima_esperado: 'Massa acima do esperado',
  massa_abaixo_esperado: 'Massa abaixo do esperado', selo_violado: 'Selo violado', inspecao_nao_conforme: 'Inspeção com irregularidades',
  travagem_brusca: 'Travagem brusca', tombamento: 'Tombamento', paragem_nao_autorizada: 'Paragem não prevista',
  gas_detetado: 'Vapores detetados', transferencia_suspeita: 'Possível transferência',
}

const tooltipStyle = {
  background: 'var(--color-elevated)',
  border: '1px solid var(--color-line)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-ink)',
}

interface Relatorio { icon: LucideIcon; titulo: string; descricao: string; gerar: () => void }

export default function Relatorios() {
  const [de, setDe] = useState(() => luanda(new Date(Date.now() - 29 * 86400000)))
  const [ate, setAte] = useState(() => luanda(new Date()))
  const [ops, setOps] = useState<Linha[]>([])
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [fisc, setFisc] = useState<Fisc[]>([])
  const [pes, setPes] = useState<Pes[]>([])
  const [tol, setTol] = useState(2)
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)

  useEffect(() => {
    let vivo = true
    setPronto(false)
    const ini = `${de}T00:00:00+01:00`
    const fim = `${ate}T23:59:59+01:00`
    void Promise.all([
      supabase.from('operacoes').select('*').gte('criado_em', ini).lte('criado_em', fim).order('criado_em', { ascending: false }).limit(2000),
      supabase.from('alertas').select('tipo').gte('criado_em', ini).lte('criado_em', fim).limit(5000),
      supabase.from('fiscalizacoes').select('posto_codigo, resultado').gte('criado_em', ini).lte('criado_em', fim).limit(5000),
      supabase.from('pesagens').select('operacao_id, tipo, peso_kg').order('criado_em').limit(5000),
      supabase.from('parametros').select('valor').eq('chave', 'tolerancia_massa_pct').maybeSingle(),
    ]).then(([o, a, f, p, tl]) => {
      if (!vivo) return
      const e = o.error ?? a.error ?? f.error ?? p.error
      setErro(e ? e.message : '')
      setOps((o.data ?? []) as Linha[])
      setAlertas((a.data ?? []) as Alerta[])
      setFisc((f.data ?? []) as Fisc[])
      setPes((p.data ?? []) as Pes[])
      const v = Number((tl.data as { valor: number } | null)?.valor)
      setTol(Number.isFinite(v) && v > 0 ? v : 2)
      setPronto(true)
    })
    return () => { vivo = false }
  }, [de, ate])

  const nomeTr = (id: unknown) => transportadoras.find((x) => x.id === id)?.nome ?? t(id)
  const nomeMt = (id: unknown) => motoristas.find((x) => x.id === id)?.nome ?? t(id)
  const nomePosto = (c: string) => postos.find((x) => x.codigo === c)?.nome ?? c

  const conc = useMemo(() => {
    const saida: Record<string, number> = {}
    const destino: Record<string, number> = {}
    for (const p of pes) {
      if (p.tipo === 'saida') saida[p.operacao_id] = Number(p.peso_kg)
      if (p.tipo === 'destino') destino[p.operacao_id] = Number(p.peso_kg)
    }
    const porOp = ops
      .filter((o) => saida[t(o.id)] != null && destino[t(o.id)] != null)
      .map((o) => {
        const s = saida[t(o.id)]!
        const d = destino[t(o.id)]!
        const dif = ((d - s) * 100) / s
        return { operacao: t(o.id), transportadora: nomeTr(o.transportadora_id), tid: t(o.transportadora_id), saida: s, destino: d, dif }
      })
    const m: Record<string, { nome: string; saida: number; destino: number; n: number }> = {}
    for (const r of porOp) {
      const x = (m[r.tid] ??= { nome: r.transportadora, saida: 0, destino: 0, n: 0 })
      x.saida += r.saida; x.destino += r.destino; x.n += 1
    }
    const porTr = Object.values(m).map((x) => ({
      nome: x.nome, n: x.n, saida: Math.round(x.saida) / 1000, destino: Math.round(x.destino) / 1000,
      dif: ((x.destino - x.saida) * 100) / x.saida,
    }))
    return { porOp, porTr }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ops, pes])

  const porTipo = useMemo(() => {
    const m: Record<string, number> = {}
    for (const a of alertas) m[a.tipo] = (m[a.tipo] ?? 0) + 1
    return Object.entries(m).map(([k, total]) => ({ tipo: ALERTA[k] ?? k, total })).sort((a, b) => b.total - a.total)
  }, [alertas])

  const porPosto = useMemo(() => {
    const m: Record<string, { total: number; autorizadas: number; retidas: number; encaminhadas: number }> = {}
    for (const f of fisc) {
      const x = (m[f.posto_codigo] ??= { total: 0, autorizadas: 0, retidas: 0, encaminhadas: 0 })
      x.total += 1
      if (f.resultado.startsWith('aprovada')) x.autorizadas += 1
      else if (f.resultado === 'retida') x.retidas += 1
      else if (f.resultado === 'encaminhada') x.encaminhadas += 1
    }
    return Object.entries(m).map(([codigo, x]) => ({ codigo, posto: nomePosto(codigo), ...x })).sort((a, b) => b.total - a.total)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fisc])

  const RELATORIOS: Relatorio[] = [
    {
      icon: RouteIcon, titulo: 'Operações do período',
      descricao: 'Operações criadas no período, com viatura, motorista, carga, percurso, estado e risco.',
      gerar: () => exportCsv('operacoes.csv', ops.map((o) => ({
        operacao: t(o.id), criada_em: t(o.criado_em), matricula: t(o.matricula), transportadora: nomeTr(o.transportadora_id),
        motorista: nomeMt(o.motorista_id), combustivel: t(o.combustivel), litros: t(o.litros), origem: t(o.origem), destino: t(o.destino),
        estado: t(o.estado), risco: t(o.risco),
      }))),
    },
    {
      icon: Fuel, titulo: 'Conciliação de massa',
      descricao: 'Pesagem de saída contra pesagem de destino, por operação, com a tolerância em vigor.',
      gerar: () => exportCsv('conciliacao_massa.csv', conc.porOp.map((r) => ({
        operacao: r.operacao, transportadora: r.transportadora, saida_kg: r.saida, destino_kg: r.destino,
        diferenca_pct: pct(r.dif), tolerancia_pct: pct(tol), dentro_da_tolerancia: Math.abs(r.dif) <= tol ? 'Sim' : 'Não',
      }))),
    },
    {
      icon: ClipboardCheck, titulo: 'Fiscalizações por posto',
      descricao: 'Fiscalizações registadas no período em cada posto, por resultado.',
      gerar: () => exportCsv('fiscalizacoes_por_posto.csv', porPosto.map((p) => ({
        codigo: p.codigo, posto: p.posto, total: p.total, autorizadas: p.autorizadas, retidas: p.retidas, encaminhadas: p.encaminhadas,
      }))),
    },
    {
      icon: TriangleAlert, titulo: 'Alertas por tipo',
      descricao: 'Alertas gerados no período, por tipo. Cada alerta é um indício a verificar.',
      gerar: () => exportCsv('alertas_por_tipo.csv', porTipo),
    },
    {
      icon: Building2, titulo: 'Transportadoras',
      descricao: 'Licenciamento, frota e operações criadas no período.',
      gerar: () => exportCsv('transportadoras.csv', transportadoras.map((x) => ({
        id: x.id, nome: x.nome, nif: x.nif, licenca: x.licenca, situacao: x.estado, frota: x.frota,
        operacoes_no_periodo: ops.filter((o) => o.transportadora_id === x.id).length,
      }))),
    },
    {
      icon: Cpu, titulo: 'Equipamentos',
      descricao: 'Estado dos dispositivos embarcados, firmware e última comunicação (situação atual).',
      gerar: () => exportCsv('dispositivos.csv', dispositivos),
    },
  ]

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Dados reais da plataforma no período escolhido, para consulta, auditoria e partilha com as entidades competentes."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className={sel} value={de} max={ate} onChange={(e) => setDe(e.target.value)} aria-label="De" />
            <span className="text-xs text-muted">até</span>
            <input type="date" className={sel} value={ate} min={de} onChange={(e) => setAte(e.target.value)} aria-label="Até" />
          </div>
        }
      />
      {erro && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {RELATORIOS.map((r) => (
          <div key={r.titulo} className="card card-hover p-5 flex flex-col">
            <div className="size-10 rounded-lg bg-brand/12 text-brand grid place-items-center">
              <r.icon className="size-5" strokeWidth={1.8} />
            </div>
            <h3 className="mt-4 text-[15px] font-semibold">{r.titulo}</h3>
            <p className="mt-1 text-[13px] text-muted flex-1">{r.descricao}</p>
            <button className="btn mt-5 self-start" disabled={!pronto} onClick={r.gerar}><Download className="size-4" /> Gerar CSV</button>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Section title="Conciliação de massa por transportadora" subtitle="Toneladas · saída contra destino, só operações com as duas pesagens">
          {pronto && conc.porTr.length === 0 ? (
            <EstadoVazio titulo="Sem dados no período" texto="Aparece quando houver operações com pesagem de saída e de destino." />
          ) : (
            <>
              <div className="h-[260px] -ml-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={conc.porTr} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={4}>
                    <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="nome" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} />
                    <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={40} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(28,26,22,0.05)' }} />
                    <Bar dataKey="saida" name="Saída" fill="var(--color-muted)" fillOpacity={0.55} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="destino" name="Destino" fill="var(--color-brand)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {conc.porTr.map((c) => (
                  <li key={c.nome} className="flex items-center justify-between text-[13px] rounded-lg border border-line bg-elevated/50 px-3 py-2">
                    <span>{c.nome} <span className="text-muted">({c.n})</span></span>
                    <span className="flex items-center gap-2">
                      <span className="font-mono tnum text-muted">{pct(c.dif)}%</span>
                      <Tag tom={Math.abs(c.dif) <= tol ? 'ok' : 'danger'}>{Math.abs(c.dif) <= tol ? 'Dentro' : 'Investigar'}</Tag>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">
                Tolerância em vigor: {pct(tol)}% (Configurações). As pesagens são da massa bruta do veículo, por isso a diferença inclui o combustível gasto no percurso.
                Uma diferença fora da tolerância exige verificação e não é, por si só, um desvio ilícito.
              </p>
            </>
          )}
        </Section>

        <Section title="Alertas por tipo" subtitle={`De ${de.split('-').reverse().join('/')} a ${ate.split('-').reverse().join('/')}`}>
          {pronto && porTipo.length === 0 ? (
            <EstadoVazio titulo="Sem alertas no período" />
          ) : (
            <div className="h-[340px] -ml-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porTipo} layout="vertical" margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} />
                  <YAxis type="category" dataKey="tipo" tickLine={false} axisLine={false} width={170} tick={{ fill: 'var(--color-ink)', fontSize: 12 }} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(28,26,22,0.05)' }} />
                  <Bar dataKey="total" name="Ocorrências" fill="var(--color-brand)" radius={[0, 4, 4, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
      </div>
    </>
  )
}