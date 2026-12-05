import { useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { supabase } from '@/lib/supabase'
import { exportCsv } from '@/lib/csv'

type Linha = Record<string, unknown> & { _k: string }
const t = (v: unknown) => (v == null ? '' : String(v))
const quando = (l: Linha) => t(l.criado_em ?? l.created_at ?? l.hora ?? l.ts ?? l.momento)
const quem = (l: Linha) => t(l.ator ?? l.utilizador)
const fmt = (s: string) => {
  const d = new Date(s)
  return Number.isNaN(d.getTime())
    ? s
    : new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(d)
}
const comChave = (rows: Record<string, unknown>[]): Linha[] => rows.map((r, i) => ({ ...r, _k: String(r.id ?? i) }))
const sel = 'rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-[13px]'

export default function Auditoria() {
  const [regs, setRegs] = useState<Linha[]>([])
  const [cons, setCons] = useState<Linha[]>([])
  const [erro, setErro] = useState('')
  const [ator, setAtor] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')

  useEffect(() => {
    let vivo = true
    void supabase.from('auditoria').select('*').limit(1000).then(({ data, error }) => {
      if (!vivo) return
      if (error) { setErro(error.message); return }
      const l = comChave((data ?? []) as Record<string, unknown>[])
      l.sort((a, b) => Date.parse(quando(b)) - Date.parse(quando(a)) || Number(b.id ?? 0) - Number(a.id ?? 0))
      setRegs(l)
    })
    void supabase.from('consultas').select('*').order('criado_em', { ascending: false }).limit(300).then(({ data }) => {
      if (vivo) setCons(comChave((data ?? []) as Record<string, unknown>[]))
    })
    return () => { vivo = false }
  }, [])

  const atores = useMemo(() => Array.from(new Set(regs.map(quem).filter(Boolean))).sort(), [regs])
  const vis = useMemo(
    () => regs.filter((l) => (!ator || quem(l) === ator) && (!de || quando(l).slice(0, 10) >= de) && (!ate || quando(l).slice(0, 10) <= ate)),
    [regs, ator, de, ate],
  )

  const colRegs: Column<Linha>[] = [
    { header: 'Data e hora', cell: (l) => <span className="whitespace-nowrap text-muted">{fmt(quando(l))}</span> },
    { header: 'Responsável', cell: (l) => <span className="font-medium">{quem(l)}</span> },
    { header: 'Acção', cell: (l) => t(l.acao) },
    { header: 'Detalhe', cell: (l) => <span className="text-muted">{t(l.detalhe)}</span> },
    { header: 'Hash', cell: (l) => <span className="font-mono text-[11.5px] text-muted">{t(l.hash ?? l.hash_atual ?? l.hash_registo).slice(0, 12)}</span> },
  ]
  const colCons: Column<Linha>[] = [
    { header: 'Data e hora', cell: (l) => <span className="whitespace-nowrap text-muted">{fmt(t(l.criado_em))}</span> },
    { header: 'Quem', cell: (l) => <span className="font-medium">{t(l.nome) || '—'}</span> },
    { header: 'Perfil', cell: (l) => t(l.perfil) },
    { header: 'Entidade', cell: (l) => t(l.entidade) },
    { header: 'Consulta', cell: (l) => <span className="text-muted">{t(l.tipo)} · {t(l.alvo)}</span> },
  ]

  const filtros = (
    <div className="flex flex-wrap items-center gap-2">
      <select className={sel} value={ator} onChange={(e) => setAtor(e.target.value)}>
        <option value="">Todos os responsáveis</option>
        {atores.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <input type="date" className={sel} value={de} onChange={(e) => setDe(e.target.value)} aria-label="De" />
      <input type="date" className={sel} value={ate} onChange={(e) => setAte(e.target.value)} aria-label="Até" />
    </div>
  )

  return (
    <>
      <PageHeader
        title="Auditoria"
        subtitle="Registo das acções feitas na plataforma e das consultas de acesso. Gravado no servidor, sem possibilidade de alteração ou remoção."
        actions={<button className="btn" onClick={() => exportCsv('auditoria.csv', vis)}><Download className="size-4" /> Exportar CSV</button>}
      />
      {erro && <div className="card p-4 mb-4 text-sm text-danger">{erro}</div>}
      <DataTable rows={vis} columns={colRegs} getKey={(l) => l._k} filters={filtros} searchText={(l) => `${quem(l)} ${t(l.acao)} ${t(l.detalhe)}`} searchPlaceholder="Pesquisar acção, responsável ou detalhe…" empty="Ainda não há registos de auditoria" />
      <Section className="mt-4" title="Consultas de acesso" subtitle="Quem consultou o quê (regulador e sala de controlo)" bodyClassName="p-0">
        <DataTable rows={cons} columns={colCons} getKey={(l) => l._k} empty="Ainda não houve consultas" />
      </Section>
    </>
  )
}