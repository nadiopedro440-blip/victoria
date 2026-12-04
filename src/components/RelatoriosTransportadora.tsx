import { useEffect, useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { motoristas } from '@/data/cadastros'
import { useDados } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { exportCsv } from '@/lib/csv'
import type { EstadoOperacao, Risco } from '@/types'

interface Linha {
  id: string; matricula: string; motorista: string; combustivel: string; origem: string; destino: string
  estado: string; risco: string; litros: number; recebidos: number | null; data: string; alertas: number
}

const sel = 'rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[13px]'
const data = (s: string) => new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Luanda' }).format(new Date(s))
const n = (v: number) => v.toLocaleString('pt-PT')

export default function RelatoriosTransportadora() {
  useDados()
  const [rows, setRows] = useState<Linha[]>([])
  const [erro, setErro] = useState('')
  const [estado, setEstado] = useState('')
  const [viatura, setViatura] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')

  useEffect(() => {
    let vivo = true
    void Promise.all([
      supabase.from('operacoes').select('*').order('criado_em', { ascending: false }).limit(2000),
      supabase.from('alertas').select('operacao_id'),
    ]).then(([o, a]) => {
      if (!vivo) return
      if (o.error) { setErro(o.error.message); return }
      const cont = new Map<string, number>()
      for (const x of (a.data ?? []) as { operacao_id: string | null }[]) if (x.operacao_id) cont.set(x.operacao_id, (cont.get(x.operacao_id) ?? 0) + 1)
      setRows(((o.data ?? []) as Record<string, unknown>[]).map((r) => ({
        id: String(r.id), matricula: String(r.matricula), motorista: motoristas.find((m) => m.id === r.motorista_id)?.nome ?? String(r.motorista_id ?? '—'),
        combustivel: String(r.combustivel ?? ''), origem: String(r.origem ?? ''), destino: String(r.destino ?? ''),
        estado: String(r.estado), risco: String(r.risco), litros: Number(r.litros ?? 0),
        recebidos: r.litros_recebidos == null ? null : Number(r.litros_recebidos),
        data: String(r.criado_em), alertas: cont.get(String(r.id)) ?? 0,
      })))
    })
    return () => { vivo = false }
  }, [])

  const filtradas = useMemo(() => rows.filter((r) =>
    (!estado || r.estado === estado) && (!viatura || r.matricula === viatura) &&
    (!de || r.data.slice(0, 10) >= de) && (!ate || r.data.slice(0, 10) <= ate)), [rows, estado, viatura, de, ate])

  const concl = filtradas.filter((r) => r.estado === 'concluida')
  const litrosTot = filtradas.reduce((s, r) => s + r.litros, 0)
  const comAlerta = filtradas.filter((r) => r.alertas > 0).length
  const difs = concl.filter((r) => r.recebidos != null && r.litros > 0).map((r) => Math.abs((r.recebidos! - r.litros) * 100 / r.litros))
  const difMedia = difs.length ? (difs.reduce((s, x) => s + x, 0) / difs.length).toFixed(1).replace('.', ',') + ' %' : '—'
  const matriculas = Array.from(new Set(rows.map((r) => r.matricula))).sort()

  const colunas: Column<Linha>[] = [
    { header: 'Data', cell: (r) => <span className="text-muted">{data(r.data)}</span> },
    { header: 'Operação', cell: (r) => <Link to={`/operacoes/${r.id}`} className="font-mono text-[12px] text-brand hover:underline">{r.id}</Link> },
    { header: 'Viatura', cell: (r) => <span className="plate text-xs">{r.matricula}</span> },
    { header: 'Motorista', cell: (r) => r.motorista },
    { header: 'Percurso', cell: (r) => `${r.origem} → ${r.destino}` },
    { header: 'Litros', className: 'text-right', cell: (r) => <span className="tnum">{n(r.litros)}</span> },
    { header: 'Recebidos', className: 'text-right', cell: (r) => <span className="tnum">{r.recebidos != null ? n(r.recebidos) : '—'}</span> },
    { header: 'Alertas', className: 'text-right', cell: (r) => <span className="tnum">{r.alertas}</span> },
    { header: 'Estado', cell: (r) => <EstadoBadge estado={r.estado as EstadoOperacao} /> },
    { header: 'Risco', cell: (r) => <RiscoBadge risco={r.risco as Risco} /> },
  ]

  return (
    <>
      <PageHeader
        title="Relatórios"
        subtitle="Todas as operações da sua transportadora, com filtros por período, viatura e estado."
        actions={<>
          <button className="btn" onClick={() => exportCsv('operacoes.csv', filtradas)}><Download className="size-4" /> Exportar CSV</button>
          <button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir</button>
        </>}
      />
      {erro && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      <StatStrip items={[
        { label: 'Operações', value: filtradas.length, hint: `${concl.length} concluída(s)` },
        { label: 'Litros transportados', value: n(litrosTot) },
        { label: 'Com alertas', value: comAlerta, tone: 'warn' },
        { label: 'Diferença média na entrega', value: difMedia },
      ]} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="block"><span className="text-xs text-muted">De</span><input type="date" className={sel + ' block mt-1'} value={de} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="block"><span className="text-xs text-muted">Até</span><input type="date" className={sel + ' block mt-1'} value={ate} onChange={(e) => setAte(e.target.value)} /></label>
        <label className="block">
          <span className="text-xs text-muted">Viatura</span>
          <select className={sel + ' block mt-1'} value={viatura} onChange={(e) => setViatura(e.target.value)}>
            <option value="">Todas</option>{matriculas.map((m) => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs text-muted">Estado</span>
          <select className={sel + ' block mt-1'} value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            {['autorizada', 'em_transito', 'em_fiscalizacao', 'com_anomalia', 'retida', 'em_descarga', 'concluida'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </label>
      </div>
      <DataTable rows={filtradas} columns={colunas} getKey={(r) => r.id} searchText={(r) => `${r.id} ${r.matricula} ${r.motorista} ${r.origem} ${r.destino}`} searchPlaceholder="Pesquisar operação, viatura ou motorista…" empty="Ainda não há operações" />
    </>
  )
}