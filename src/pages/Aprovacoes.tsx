import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { supabase } from '@/lib/supabase'
import { decidirMotorista, decidirViatura, novoCodigo } from '@/lib/acoes'

interface V { matricula: string; marca: string | null; modelo: string | null; capacidade: number | null; transportadora_id: string; dispositivo_id: string | null; aprovacao: string }
interface M { id: string; nome: string; carta: string; categoria: string | null; transportadora_id: string }
interface T { id: string; nome: string }
type Res = { ok: boolean; dados?: unknown; erro?: string }
type Aviso = { tom: 'ok' | 'warn' | 'danger'; t: string }

const quando = (s: string | null | undefined) =>
  s ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s)) : null
const btn = 'btn !py-1.5 !px-2.5 text-xs'
const ESTADO: Record<string, { l: string; tom: 'ok' | 'warn' | 'info' | 'danger' }> = {
  pendente: { l: 'Por aprovar', tom: 'warn' }, ligada: { l: 'Por aprovar', tom: 'info' }, ativa: { l: 'Ativa', tom: 'ok' }, suspensa: { l: 'Suspensa', tom: 'danger' },
}

export default function Aprovacoes() {
  const [vs, setVs] = useState<V[]>([])
  const [ms, setMs] = useState<M[]>([])
  const [ts, setTs] = useState<T[]>([])
  const [com, setCom] = useState<Record<string, string | null>>({})
  const [codigos, setCodigos] = useState<Record<string, string>>({})
  const [n, setN] = useState(0)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    let vivo = true
    void Promise.all([
      supabase.from('viaturas').select('matricula, marca, modelo, capacidade, transportadora_id, dispositivo_id, aprovacao').neq('aprovacao', 'rejeitada').order('matricula'),
      supabase.from('motoristas').select('id, nome, carta, categoria, transportadora_id').eq('aprovacao', 'pendente'),
      supabase.from('transportadoras').select('id, nome').order('nome'),
      supabase.from('dispositivos').select('id, ultima_comunicacao'),
    ]).then(([v, m, t, d]) => {
      if (!vivo) return
      setVs((v.data ?? []) as V[])
      setMs((m.data ?? []) as M[])
      setTs((t.data ?? []) as T[])
      setCom(Object.fromEntries(((d.data ?? []) as { id: string; ultima_comunicacao: string | null }[]).map((x) => [x.id, x.ultima_comunicacao])))
    })
    return () => { vivo = false }
  }, [n])

  const correr = async (fn: () => Promise<Res>, ok: (d: unknown) => Aviso) => {
    setA(true); setAviso(null)
    const r = await fn()
    setA(false)
    if (!r.ok) { setAviso({ tom: 'danger', t: r.erro ?? 'Não foi possível concluir.' }); return }
    setAviso(ok(r.dados)); setN((x) => x + 1)
  }

  const aprovar = (v: V) => {
    const semHw = !(v.dispositivo_id && com[v.dispositivo_id])
    if (semHw && !window.confirm(`A unidade de ${v.matricula} ainda não comunicou com a plataforma. Aprovar mesmo assim? Cada operação desta viatura abrirá um alerta de risco até o hardware comunicar.`)) return
    void correr(() => decidirViatura(v.matricula, 'aprovar', ''), (d) =>
      (d as { hardware?: boolean } | null)?.hardware
        ? { tom: 'ok', t: `Viatura ${v.matricula} aprovada: já pode operar.` }
        : { tom: 'warn', t: `Viatura ${v.matricula} aprovada SEM HARDWARE ATIVO. A transportadora já pode criar operações, mas ficam com risco elevado até o hardware comunicar.` })
  }

  const colunas = (): Column<V>[] => [
    { header: 'Viatura', cell: (v) => <div><span className="plate text-xs">{v.matricula}</span><div className="mt-1 text-[11.5px] text-muted">{[v.marca, v.modelo].filter(Boolean).join(' ')}{v.capacidade ? ` · ${v.capacidade.toLocaleString('pt-PT')} L` : ''}</div></div> },
    {
      header: 'Hardware',
      cell: (v) => {
        const u = v.dispositivo_id ? quando(com[v.dispositivo_id]) : null
        return (
          <div>
            <span className="font-mono text-[12px]">{v.dispositivo_id ?? '—'}</span>
            <div className="mt-1"><Tag tom={u ? 'ok' : 'warn'}>{u ? `Comunicou ${u}` : 'Nunca comunicou'}</Tag></div>
            {codigos[v.matricula] && <div className="mt-2 font-mono text-[13px] font-bold tracking-wider">{codigos[v.matricula]}</div>}
          </div>
        )
      },
    },
    { header: 'Estado', cell: (v) => <Tag tom={ESTADO[v.aprovacao]?.tom ?? 'neutral'}>{ESTADO[v.aprovacao]?.l ?? v.aprovacao}</Tag> },
    {
      header: 'Acções',
      cell: (v) => {
        const semHw = !(v.dispositivo_id && com[v.dispositivo_id])
        return (
          <div className="flex flex-wrap gap-2">
            {(v.aprovacao === 'pendente' || v.aprovacao === 'ligada') && <button className={btn + ' btn-primary'} disabled={a} onClick={() => aprovar(v)}>{semHw ? 'Aprovar sem hardware' : 'Aprovar'}</button>}
            {v.aprovacao === 'suspensa' && <button className={btn + ' btn-primary'} disabled={a} onClick={() => void correr(() => decidirViatura(v.matricula, 'reativar', ''), () => ({ tom: 'ok', t: `Viatura ${v.matricula} reativada.` }))}>Reativar</button>}
            {v.aprovacao === 'ativa' && <button className={btn} disabled={a} onClick={() => void correr(() => decidirViatura(v.matricula, 'suspender', ''), () => ({ tom: 'ok', t: `Viatura ${v.matricula} suspensa.` }))}>Suspender</button>}
            {(v.aprovacao === 'pendente' || v.aprovacao === 'ligada') && <button className={btn} disabled={a} onClick={() => void correr(() => decidirViatura(v.matricula, 'rejeitar', ''), () => ({ tom: 'ok', t: `Viatura ${v.matricula} rejeitada.` }))}>Rejeitar</button>}
            {semHw && v.aprovacao !== 'suspensa' && (
              <button className={btn} disabled={a} onClick={() => void correr(() => novoCodigo(v.matricula), (d) => { setCodigos((c) => ({ ...c, [v.matricula]: (d as { codigo: string }).codigo })); return { tom: 'ok', t: `Código de ${v.matricula} gerado. Programe-o no hardware.` } })}>Mostrar código</button>
            )}
          </div>
        )
      },
    },
  ]

  const colM: Column<M>[] = [
    { header: 'Motorista', cell: (m) => <div><div className="font-semibold">{m.nome}</div><div className="text-[11.5px] text-muted font-mono">{m.id}</div></div> },
    { header: 'Carta', cell: (m) => <span className="font-mono text-[12.5px]">{m.carta}</span> },
    { header: 'Categoria', cell: (m) => m.categoria ?? '—' },
    { header: 'Transportadora', cell: (m) => ts.find((t) => t.id === m.transportadora_id)?.nome ?? m.transportadora_id },
    {
      header: 'Acções',
      cell: (m) => (
        <div className="flex gap-2">
          <button className={btn + ' btn-primary'} disabled={a} onClick={() => void correr(() => decidirMotorista(m.id, 'aprovar'), () => ({ tom: 'ok', t: `Motorista ${m.nome} aprovado.` }))}>Aprovar</button>
          <button className={btn} disabled={a} onClick={() => void correr(() => decidirMotorista(m.id, 'rejeitar'), () => ({ tom: 'ok', t: `Motorista ${m.nome} rejeitado.` }))}>Rejeitar</button>
        </div>
      ),
    },
  ]

  const cor = { ok: 'border-ok/30 bg-ok/10 text-ok', warn: 'border-warn/40 bg-warn/10', danger: 'border-danger/30 bg-danger/10 text-danger' }
  const comViaturas = ts.filter((t) => vs.some((v) => v.transportadora_id === t.id))

  return (
    <>
      <PageHeader title="Aprovações" subtitle="Aprove as viaturas e os motoristas de cada transportadora. Depois disso, a transportadora trabalha sozinha. Cada decisão fica na auditoria." />
      {aviso && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + cor[aviso.tom]}>{aviso.t}</div>}
      {comViaturas.length === 0 && <section className="card"><div className="px-5 py-10 text-center text-sm text-muted">Nenhuma viatura registada.</div></section>}
      {comViaturas.map((t) => {
        const lista = vs.filter((v) => v.transportadora_id === t.id)
        return (
          <Section key={t.id} className="mb-4" title={t.nome} subtitle={`${lista.length} viatura(s)`} bodyClassName="p-0">
            <DataTable rows={lista} columns={colunas()} getKey={(v) => v.matricula} />
          </Section>
        )
      })}
      <Section title="Motoristas por aprovar" subtitle="Pedidos das transportadoras" bodyClassName="p-0">
        <DataTable rows={ms} columns={colM} getKey={(m) => m.id} empty="Nenhum motorista por aprovar" />
      </Section>
    </>
  )
}