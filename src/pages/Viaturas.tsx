import EstimativaPeso from '@/components/EstimativaPeso'
import { useState } from 'react'
import { Download } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { motoristas, viaturas, type Viatura } from '@/data/cadastros'
import { litros } from '@/lib/format'
import { exportCsv } from '@/lib/csv'
import { useAuth } from '@/lib/auth'
import { carregarDados, useDados } from '@/lib/dados'
import { atribuirMotorista, decidirViatura, novoCodigo } from '@/lib/acoes'

const ESTADO: Record<string, { l: string; tom: 'ok' | 'warn' | 'info' | 'danger' }> = {
  pendente: { l: 'Aguarda hardware', tom: 'warn' },
  ligada: { l: 'Por aprovar', tom: 'info' },
  ativa: { l: 'Ativa', tom: 'ok' },
  suspensa: { l: 'Suspensa', tom: 'danger' },
  rejeitada: { l: 'Rejeitada', tom: 'danger' },
}
const sel = 'rounded-lg border border-line bg-elevated px-2 py-1.5 text-[12.5px]'

export default function Viaturas() {
  useDados()
  const { user } = useAuth()
  const perfil = user?.perfil
  const admin = perfil === 'admin'
  const gere = admin || perfil === 'transportadora'
  const [escolha, setEscolha] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [codigos, setCodigos] = useState<Record<string, string>>({})

  const nome = (id: string | null) => motoristas.find((m) => m.id === id)?.nome ?? null

  const guardar = async (v: Viatura) => {
    const novo = escolha[v.matricula] ?? v.motoristaId ?? ''
    setA(true)
    setMsg(null)
    const r = await atribuirMotorista(v.matricula, novo)
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível atribuir.' }); return }
    setMsg({ ok: true, t: novo ? `Motorista atribuído a ${v.matricula}.` : `Motorista retirado de ${v.matricula}.` })
    setEscolha((e) => { const c = { ...e }; delete c[v.matricula]; return c })
    await carregarDados(true)
  }

  const decidir = async (v: Viatura, d: string) => {
    setA(true)
    const r = await decidirViatura(v.matricula, d, '')
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Viatura ${v.matricula}: ${d === 'suspender' ? 'suspensa' : 'reativada'}.` } : { ok: false, t: r.erro ?? 'Não foi possível concluir.' })
    await carregarDados(true)
  }

  const gerarCodigo = async (v: Viatura) => {
    setA(true)
    setMsg(null)
    const r = await novoCodigo(v.matricula)
    setA(false)
    const c = (r.dados as { codigo?: string } | null)?.codigo
    if (!r.ok || !c) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível gerar o código.' }); return }
    setCodigos((x) => ({ ...x, [v.matricula]: c }))
    setMsg({ ok: true, t: `Código de ${v.matricula} gerado. Copie-o agora: só aparece uma vez, e gerar outro invalida este.` })
  }

  const colunas: Column<Viatura>[] = [
    { header: 'Matrícula', cell: (v) => <span className="plate text-xs">{v.matricula}</span> },
    { header: 'Peso', cell: (v) => <EstimativaPeso matricula={v.matricula} /> },
    { header: 'Veículo', cell: (v) => <div><div className="font-medium">{[v.marca, v.modelo].filter(Boolean).join(' ') || '—'}</div><div className="text-[11.5px] text-muted tnum">{litros(v.capacidade)}</div></div> },
    ...(perfil !== 'transportadora' ? [{ header: 'Transportadora', cell: (v: Viatura) => v.transportadora } as Column<Viatura>] : []),
    { header: 'Estado', cell: (v) => <Tag tom={ESTADO[v.aprovacao]?.tom ?? 'neutral'}>{ESTADO[v.aprovacao]?.l ?? v.aprovacao}</Tag> },
    {
      header: 'Motorista',
      cell: (v) => {
        if (!gere || v.aprovacao === 'rejeitada') return <span>{nome(v.motoristaId) ?? <span className="text-muted">Sem motorista</span>}</span>
        const atual = escolha[v.matricula] ?? v.motoristaId ?? ''
        const candidatos = motoristas.filter((m) => m.transportadora === v.transportadora && m.aprovacao === 'aprovado' && m.estado === 'autorizado' && (!m.viatura || m.viatura === v.matricula))
        return (
          <div className="flex items-center gap-2">
            <select className={sel} value={atual} onChange={(e) => setEscolha((x) => ({ ...x, [v.matricula]: e.target.value }))}>
              <option value="">Sem motorista</option>
              {candidatos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
            <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a || atual === (v.motoristaId ?? '')} onClick={() => void guardar(v)}>Guardar</button>
          </div>
        )
      },
    },
    { header: 'Unidade', cell: (v) => <span className="font-mono text-[12px] text-muted">{v.dispositivo ?? '—'}</span> },
    ...(gere ? [{
      header: 'Hardware',
      cell: (v: Viatura) => v.aprovacao === 'rejeitada' ? null : (
        <div>
          <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void gerarCodigo(v)}>Código do hardware</button>
          {codigos[v.matricula] && <div className="mt-2 select-all font-mono text-[13px] font-bold tracking-wider">{codigos[v.matricula]}</div>}
        </div>
      ),
    } as Column<Viatura>] : []),
    ...(admin
      ? [{
          header: 'Controlo',
          cell: (v: Viatura) => v.aprovacao === 'ativa'
            ? <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(v, 'suspender')}>Suspender</button>
            : v.aprovacao === 'suspensa'
              ? <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(v, 'reativar')}>Reativar</button>
              : null,
        } as Column<Viatura>]
      : []),
  ]

  return (
    <>
      <PageHeader
        title="Viaturas"
        subtitle="Estado do hardware e motorista de cada viatura. Só as viaturas ativas, com motorista, podem fazer operações."
        actions={admin ? <button className="btn" onClick={() => exportCsv('viaturas.csv', viaturas)}><Download className="size-4" /> Exportar CSV</button> : undefined}
      />
      <StatStrip
        items={[
          { label: 'Viaturas', value: viaturas.length },
          { label: 'Ativas', value: viaturas.filter((v) => v.aprovacao === 'ativa').length },
          { label: 'Por ligar ou aprovar', value: viaturas.filter((v) => v.aprovacao === 'pendente' || v.aprovacao === 'ligada').length, tone: 'warn' },
        ]}
      />
      {msg && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <DataTable
        rows={viaturas}
        columns={colunas}
        getKey={(v) => v.matricula}
        searchText={(v) => `${v.matricula} ${v.marca} ${v.modelo} ${v.transportadora} ${v.dispositivo ?? ''}`}
        searchPlaceholder="Pesquisar matrícula ou marca…"
        empty="Ainda não há viaturas registadas"
      />
    </>
  )
}