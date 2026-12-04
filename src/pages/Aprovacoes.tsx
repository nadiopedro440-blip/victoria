import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { supabase } from '@/lib/supabase'
import { decidirMotorista, decidirViatura, novoCodigo } from '@/lib/acoes'

interface V { matricula: string; marca: string | null; modelo: string | null; capacidade: number | null; transportadora_id: string; dispositivo_id: string | null; aprovacao: string }
interface M { id: string; nome: string; carta: string; categoria: string | null; transportadora_id: string; aprovacao: string }
type Res = { ok: boolean; dados?: unknown; erro?: string }

const quando = (s: string | null | undefined) =>
  s ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s)) : 'nunca'
const btn = 'btn !py-1.5 !px-2.5 text-xs'

export default function Aprovacoes() {
  const [vs, setVs] = useState<V[]>([])
  const [ms, setMs] = useState<M[]>([])
  const [nomes, setNomes] = useState<Record<string, string>>({})
  const [com, setCom] = useState<Record<string, string | null>>({})
  const [n, setN] = useState(0)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    let vivo = true
    void Promise.all([
      supabase.from('viaturas').select('matricula, marca, modelo, capacidade, transportadora_id, dispositivo_id, aprovacao').in('aprovacao', ['pendente', 'ligada', 'suspensa']),
      supabase.from('motoristas').select('id, nome, carta, categoria, transportadora_id, aprovacao').eq('aprovacao', 'pendente'),
      supabase.from('transportadoras').select('id, nome'),
      supabase.from('dispositivos').select('id, ultima_comunicacao'),
    ]).then(([v, m, t, d]) => {
      if (!vivo) return
      setVs((v.data ?? []) as V[])
      setMs((m.data ?? []) as M[])
      setNomes(Object.fromEntries(((t.data ?? []) as { id: string; nome: string }[]).map((x) => [x.id, x.nome])))
      setCom(Object.fromEntries(((d.data ?? []) as { id: string; ultima_comunicacao: string | null }[]).map((x) => [x.id, x.ultima_comunicacao])))
    })
    return () => { vivo = false }
  }, [n])

  const executar = async (fn: () => Promise<Res>, ok: (d: unknown) => string) => {
    setA(true)
    setMsg(null)
    const r = await fn()
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível concluir.' }); return }
    setMsg({ ok: true, t: ok(r.dados) })
    setN((x) => x + 1)
  }

  const colV: Column<V>[] = [
    { header: 'Viatura', cell: (v) => <div><span className="plate text-xs">{v.matricula}</span><div className="mt-1 text-[11.5px] text-muted">{[v.marca, v.modelo].filter(Boolean).join(' ')}{v.capacidade ? ` · ${v.capacidade.toLocaleString('pt-PT')} L` : ''}</div></div> },
    { header: 'Transportadora', cell: (v) => nomes[v.transportadora_id] ?? v.transportadora_id },
    { header: 'Unidade', cell: (v) => <div><span className="font-mono text-[12px]">{v.dispositivo_id ?? '—'}</span><div className="text-[11.5px] text-muted">Última comunicação: {quando(v.dispositivo_id ? com[v.dispositivo_id] : null)}</div></div> },
    { header: 'Estado', cell: (v) => <Tag tom={v.aprovacao === 'ligada' ? 'info' : v.aprovacao === 'suspensa' ? 'danger' : 'warn'}>{v.aprovacao === 'ligada' ? 'Hardware ligado: por aprovar' : v.aprovacao === 'suspensa' ? 'Suspensa' : 'Aguarda hardware'}</Tag> },
    {
      header: 'Acções',
      cell: (v) => (
        <div className="flex flex-wrap gap-2">
          {v.aprovacao === 'ligada' && <button className={btn + ' btn-primary'} disabled={a} onClick={() => void executar(() => decidirViatura(v.matricula, 'aprovar', ''), () => `Viatura ${v.matricula} aprovada: já pode operar.`)}>Aprovar</button>}
          {v.aprovacao === 'suspensa' && <button className={btn + ' btn-primary'} disabled={a} onClick={() => void executar(() => decidirViatura(v.matricula, 'reativar', ''), () => `Viatura ${v.matricula} reativada.`)}>Reativar</button>}
          {(v.aprovacao === 'pendente' || v.aprovacao === 'ligada') && <button className={btn} disabled={a} onClick={() => void executar(() => decidirViatura(v.matricula, 'rejeitar', ''), () => `Viatura ${v.matricula} rejeitada.`)}>Rejeitar</button>}
          {v.aprovacao !== 'suspensa' && <button className={btn} disabled={a} onClick={() => void executar(() => novoCodigo(v.matricula), (d) => `Novo código para ${v.matricula}: ${(d as { codigo: string }).codigo}. Copie-o agora, só aparece uma vez.`)}>Novo código</button>}
        </div>
      ),
    },
  ]

  const colM: Column<M>[] = [
    { header: 'Motorista', cell: (m) => <div><div className="font-semibold">{m.nome}</div><div className="text-[11.5px] text-muted font-mono">{m.id}</div></div> },
    { header: 'Carta', cell: (m) => <span className="font-mono text-[12.5px]">{m.carta}</span> },
    { header: 'Categoria', cell: (m) => m.categoria ?? '—' },
    { header: 'Transportadora', cell: (m) => nomes[m.transportadora_id] ?? m.transportadora_id },
    {
      header: 'Acções',
      cell: (m) => (
        <div className="flex gap-2">
          <button className={btn + ' btn-primary'} disabled={a} onClick={() => void executar(() => decidirMotorista(m.id, 'aprovar'), () => `Motorista ${m.nome} aprovado.`)}>Aprovar</button>
          <button className={btn} disabled={a} onClick={() => void executar(() => decidirMotorista(m.id, 'rejeitar'), () => `Motorista ${m.nome} rejeitado.`)}>Rejeitar</button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader title="Aprovações" subtitle="Viaturas só ficam ativas depois de o hardware comunicar com a plataforma e de serem aprovadas aqui. Cada decisão fica na auditoria." />
      {msg && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <Section title="Viaturas" subtitle="Por aprovar ou suspensas" bodyClassName="p-0">
        <DataTable rows={vs} columns={colV} getKey={(v) => v.matricula} empty="Nenhuma viatura por aprovar" />
      </Section>
      <Section className="mt-4" title="Motoristas" subtitle="Pedidos das transportadoras" bodyClassName="p-0">
        <DataTable rows={ms} columns={colM} getKey={(m) => m.id} empty="Nenhum motorista por aprovar" />
      </Section>
    </>
  )
}