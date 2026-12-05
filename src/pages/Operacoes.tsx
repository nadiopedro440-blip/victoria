import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes } from '@/data/mock'
import { litros, ago } from '@/lib/format'
import { exportCsv } from '@/lib/csv'
import { useAuth } from '@/lib/auth'
import { carregarDados } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { useProgresso } from '@/lib/progresso'
import type { Operacao } from '@/types'

const sel = 'rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[13px]'
const percurso = (o: Operacao) => `${o.origem} → ${o.destino}`

const colOperacao: Column<Operacao> = {
  header: 'Operação',
  cell: (o) => (
    <div>
      <span className="plate text-xs">{o.matricula}</span>
      <div className="mt-1.5 text-[11.5px] text-muted font-mono">{o.id}</div>
    </div>
  ),
}
const colMotorista: Column<Operacao> = {
  header: 'Motorista',
  cell: (o) => <div><div className="font-medium">{o.motorista}</div><div className="text-[11.5px] text-muted">{o.transportadora}</div></div>,
}
const colCarga: Column<Operacao> = {
  header: 'Carga',
  cell: (o) => <div><div className="font-medium">{o.combustivel}</div><div className="text-[11.5px] text-muted tnum">{litros(o.litros)}</div></div>,
}
const colPercurso: Column<Operacao> = { header: 'Percurso', cell: (o) => <span className="font-medium">{percurso(o)}</span> }
const colProgresso: Column<Operacao> = {
  header: 'Progresso',
  className: 'w-40',
  cell: (o) => (
    <div>
      <div className="h-1.5 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} /></div>
      <div className="mt-1.5 text-[11.5px] text-muted tnum">{o.postosValidados}/{o.postosTotal} postos · {o.progresso}%</div>
    </div>
  ),
}
const colEstado: Column<Operacao> = { header: 'Estado', cell: (o) => <EstadoBadge estado={o.estado} /> }
const colRisco: Column<Operacao> = { header: 'Risco', cell: (o) => <RiscoBadge risco={o.risco} /> }

function Abas<T extends string>({ itens, valor, onChange }: { itens: { id: T; label: string; n: number }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {itens.map((x) => (
        <button key={x.id} onClick={() => onChange(x.id)}
          className={clsx('rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors',
            valor === x.id ? 'bg-brand/15 border-brand/40 text-brand' : 'border-line text-muted hover:text-ink hover:bg-ink/[0.04]')}>
          {x.label} <span className="tnum opacity-70">({x.n})</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- OPERADOR: fila de trabalho por etapas ---------- */
function VistaOperador() {
  const nav = useNavigate()
  const prog = useProgresso()
  const [aba, setAba] = useState<'partida' | 'transito' | 'atencao' | 'descarga'>('partida')
  const [erro, setErro] = useState('')
  const [a, setA] = useState('')

  const grupos = {
    partida: operacoes.filter((o) => o.estado === 'autorizada'),
    transito: operacoes.filter((o) => o.estado === 'em_transito'),
    atencao: operacoes.filter((o) => ['com_anomalia', 'retida', 'em_fiscalizacao'].includes(o.estado)),
    descarga: operacoes.filter((o) => o.estado === 'em_descarga'),
  }
  const falta = (o: Operacao) => {
    const f: string[] = []
    if (!(o.pesoRefG != null || prog.saida.has(o.id))) f.push('carga')
    if (!o.motoristaConfirmou) f.push('confirmação do motorista')
    return f
  }

  const autorizar = async (id: string) => {
    setErro('')
    setA(id)
    const { error } = await supabase.rpc('autorizar_partida', { p_operacao: id })
    setA('')
    if (error) { setErro(error.message); return }
    await carregarDados(true)
  }

  const colPartida: Column<Operacao>[] = [
    colOperacao, colMotorista, colPercurso,
    {
      header: 'Para partir',
      cell: (o) => {
        const f = falta(o)
        return (
          <div>
            {f.length ? <Tag tom="warn">Falta: {f.join(', ')}</Tag> : <Tag tom="ok">Pronta para partir</Tag>}
            <div className="mt-1 text-[11.5px] text-muted">Selos aplicados: {prog.selos[o.id] ?? 0}</div>
          </div>
        )
      },
    },
    {
      header: 'Acção',
      cell: (o) => (
        <button className="btn btn-primary !py-1.5 !px-2.5 text-xs" disabled={falta(o).length > 0 || a === o.id}
          onClick={(e) => { e.stopPropagation(); void autorizar(o.id) }}>Autorizar partida</button>
      ),
    },
  ]
  const colOutras: Column<Operacao>[] = [colOperacao, colMotorista, colCarga, colPercurso, colProgresso, colEstado, colRisco]

  return (
    <>
      <PageHeader title="Operações" subtitle="A sua fila de trabalho, por etapa. Uma operação só parte com a carga registada e o motorista confirmado."
        actions={<Link to="/nova-operacao" className="btn btn-primary"><Plus className="size-4" /> Nova operação</Link>} />
      {erro && <div className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      <DataTable
        rows={grupos[aba]}
        columns={aba === 'partida' ? colPartida : colOutras}
        getKey={(o) => o.id}
        searchText={(o) => `${o.id} ${o.matricula} ${o.motorista} ${o.transportadora}`}
        searchPlaceholder="Pesquisar matrícula ou operação…"
        onRowClick={(o) => nav(`/operacoes/${o.id}`)}
        empty="Nenhuma operação nesta etapa"
        filters={<Abas valor={aba} onChange={setAba} itens={[
          { id: 'partida', label: 'Aguardam partida', n: grupos.partida.length },
          { id: 'transito', label: 'Em trânsito', n: grupos.transito.length },
          { id: 'atencao', label: 'Com anomalia ou retidas', n: grupos.atencao.length },
          { id: 'descarga', label: 'Em descarga', n: grupos.descarga.length },
        ]} />}
      />
    </>
  )
}

/* ---------- TRANSPORTADORA: as suas operações, sem risco interno ---------- */
function VistaTransportadora() {
  const nav = useNavigate()
  const [aba, setAba] = useState<'curso' | 'concluidas'>('curso')
  const curso = operacoes.filter((o) => o.estado !== 'concluida')
  const feitas = operacoes.filter((o) => o.estado === 'concluida')
  const cols: Column<Operacao>[] = [
    colOperacao,
    { header: 'Motorista', cell: (o) => o.motorista },
    colCarga, colPercurso, colProgresso, colEstado,
    { header: 'Último sinal', cell: (o) => <span className={o.ultimaComunicacaoMin >= 15 ? 'text-warn font-medium' : 'text-muted'}>{ago(o.ultimaComunicacaoMin)}</span> },
  ]
  return (
    <>
      <PageHeader title="As minhas operações" subtitle="Acompanhe as suas viagens. Clique numa operação para ver o trajeto no mapa."
        actions={<Link to="/nova-operacao" className="btn btn-primary"><Plus className="size-4" /> Nova operação</Link>} />
      <DataTable
        rows={aba === 'curso' ? curso : feitas}
        columns={cols}
        getKey={(o) => o.id}
        searchText={(o) => `${o.id} ${o.matricula} ${o.motorista} ${o.destino}`}
        searchPlaceholder="Pesquisar matrícula, motorista ou destino…"
        onRowClick={(o) => nav(`/operacoes/${o.id}`)}
        empty={aba === 'curso' ? 'Sem operações em curso' : 'Ainda sem operações concluídas'}
        filters={<Abas valor={aba} onChange={setAba} itens={[{ id: 'curso', label: 'Em curso', n: curso.length }, { id: 'concluidas', label: 'Concluídas', n: feitas.length }]} />}
      />
    </>
  )
}

/* ---------- INSTALAÇÃO: origem (saída e selos) e destino (chegada) ---------- */
function VistaInstalacao() {
  const nav = useNavigate()
  const prog = useProgresso()
  const origem = operacoes.filter((o) => o.estado === 'autorizada')
  const destino = operacoes.filter((o) => o.estado === 'em_transito' || o.estado === 'em_descarga')
  const ligacao = (to: string, texto: string): ReactNode => (
    <Link to={to} onClick={(e) => e.stopPropagation()} className="text-brand font-semibold hover:underline text-xs">{texto}</Link>
  )
  const colOrigem: Column<Operacao>[] = [
    colOperacao, colCarga,
    { header: 'Pesagem de saída', cell: (o) => <Tag tom={prog.saida.has(o.id) ? 'ok' : 'warn'}>{prog.saida.has(o.id) ? 'Registada' : 'Por registar'}</Tag> },
    { header: 'Selos', cell: (o) => <Tag tom={(prog.selos[o.id] ?? 0) > 0 ? 'ok' : 'warn'}>{(prog.selos[o.id] ?? 0) > 0 ? `${prog.selos[o.id]} aplicados` : 'Por aplicar'}</Tag> },
    { header: 'Ir para', cell: () => <span className="flex gap-3">{ligacao('/pesagens', 'Pesagens')}{ligacao('/selos', 'Selos QR')}</span> },
  ]
  const colDestino: Column<Operacao>[] = [
    colOperacao, colCarga, colEstado,
    { header: 'Pesagem de destino', cell: (o) => o.estado === 'em_descarga' ? <Tag tom={prog.destino.has(o.id) ? 'ok' : 'warn'}>{prog.destino.has(o.id) ? 'Registada' : 'Por registar'}</Tag> : <span className="text-muted text-xs">A chegar</span> },
    { header: 'Ir para', cell: (o) => (o.estado === 'em_descarga' ? ligacao('/pesagens', 'Pesagens') : null) },
  ]
  return (
    <>
      <PageHeader title="Operações" subtitle="O trabalho da instalação: veículos a sair (pesagem e selos) e veículos a chegar (pesagem de destino)." />
      <Section className="mb-4" title={`Origem: a aguardar saída (${origem.length})`} subtitle="Pesar à saída e aplicar os selos antes da partida" bodyClassName="p-0">
        <DataTable rows={origem} columns={colOrigem} getKey={(o) => o.id} onRowClick={(o) => nav(`/operacoes/${o.id}`)} empty="Nenhum veículo a aguardar saída" />
      </Section>
      <Section title={`Destino: a chegar (${destino.length})`} subtitle="Veículos em trânsito e em descarga" bodyClassName="p-0">
        <DataTable rows={destino} columns={colDestino} getKey={(o) => o.id} onRowClick={(o) => nav(`/operacoes/${o.id}`)} empty="Nenhum veículo a chegar" />
      </Section>
    </>
  )
}

/* ---------- REGULADOR e FISCALIZAÇÃO CENTRAL: acompanhamento e comparação (só leitura) ---------- */
const ESTADOS: [string, string][] = [
  ['', 'Todos os estados'], ['autorizada', 'Aguarda partida'], ['em_transito', 'Em trânsito'], ['em_fiscalizacao', 'Em fiscalização'],
  ['com_anomalia', 'Com anomalia'], ['retida', 'Retida'], ['em_descarga', 'Em descarga'], ['concluida', 'Concluída'],
]
function VistaGeral() {
  const nav = useNavigate()
  const [tr, setTr] = useState('')
  const [es, setEs] = useState('')
  const [ri, setRi] = useState('')
  const transps = Array.from(new Set(operacoes.map((o) => o.transportadora))).sort()
  const rows = operacoes.filter((o) => (!tr || o.transportadora === tr) && (!es || o.estado === es) && (!ri || o.risco === ri))
  const cols: Column<Operacao>[] = [colOperacao, colMotorista, colCarga, colPercurso, colProgresso, colEstado, colRisco]
  return (
    <>
      <PageHeader title="Operações" subtitle="Acompanhamento de todas as operações, com filtros por transportadora, estado e risco. Só leitura."
        actions={<button className="btn" onClick={() => exportCsv('operacoes.csv', rows.map((o) => ({
          operacao: o.id, matricula: o.matricula, transportadora: o.transportadora, motorista: o.motorista, combustivel: o.combustivel,
          litros: o.litros, origem: o.origem, destino: o.destino, estado: o.estado, risco: o.risco, progresso: o.progresso,
        })))}><Download className="size-4" /> Exportar CSV</button>} />
      <DataTable
        rows={rows}
        columns={cols}
        getKey={(o) => o.id}
        searchText={(o) => `${o.id} ${o.matricula} ${o.transportadora} ${o.motorista} ${o.destino} ${o.origem}`}
        searchPlaceholder="Pesquisar matrícula, operação, transportadora…"
        onRowClick={(o) => nav(`/operacoes/${o.id}`)}
        empty="Sem operações para estes filtros"
        filters={
          <div className="flex flex-wrap gap-2">
            <select className={sel} value={tr} onChange={(e) => setTr(e.target.value)}>
              <option value="">Todas as transportadoras</option>
              {transps.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select className={sel} value={es} onChange={(e) => setEs(e.target.value)}>
              {ESTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select className={sel} value={ri} onChange={(e) => setRi(e.target.value)}>
              <option value="">Todos os riscos</option>
              <option value="critico">Crítico</option>
              <option value="elevado">Elevado</option>
              <option value="moderado">Moderado</option>
              <option value="baixo">Baixo</option>
            </select>
          </div>
        }
      />
    </>
  )
}

export default function Operacoes() {
  const { user } = useAuth()
  switch (user?.perfil) {
    case 'operador': return <VistaOperador />
    case 'transportadora': return <VistaTransportadora />
    case 'instalacao': return <VistaInstalacao />
    default: return <VistaGeral />
  }
}