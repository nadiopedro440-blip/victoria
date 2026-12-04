import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { supabase } from '@/lib/supabase'

type Linha = Record<string, unknown> & { _k: string }
const t = (v: unknown) => (v == null ? '' : String(v))
const quando = (l: Linha) => t(l.criado_em ?? l.created_at ?? l.hora ?? l.ts ?? l.momento)
const fmt = (s: string) => {
  const d = new Date(s)
  return Number.isNaN(d.getTime())
    ? s
    : new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(d)
}
const comChave = (rows: Record<string, unknown>[]): Linha[] => rows.map((r, i) => ({ ...r, _k: String(r.id ?? i) }))

export default function Auditoria() {
  const [regs, setRegs] = useState<Linha[]>([])
  const [cons, setCons] = useState<Linha[]>([])
  const [erro, setErro] = useState('')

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

  const colRegs: Column<Linha>[] = [
    { header: 'Data e hora', cell: (l) => <span className="whitespace-nowrap text-muted">{fmt(quando(l))}</span> },
    { header: 'Responsável', cell: (l) => <span className="font-medium">{t(l.ator ?? l.utilizador)}</span> },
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

  return (
    <>
      <PageHeader
        title="Auditoria"
        subtitle="Registo das acções feitas na plataforma e das consultas de Polícia Nacional e ANTT. Gravado no servidor, sem possibilidade de alteração ou remoção."
      />
      {erro && <div className="card p-4 mb-4 text-sm text-danger">{erro}</div>}
      <DataTable rows={regs} columns={colRegs} getKey={(l) => l._k} searchText={(l) => `${t(l.ator)} ${t(l.acao)} ${t(l.detalhe)}`} searchPlaceholder="Pesquisar acção, responsável ou detalhe…" empty="Ainda não há registos de auditoria" />
      <Section className="mt-4" title="Consultas de acesso" subtitle="Quem consultou o quê (Polícia Nacional, ANTT, regulador)" bodyClassName="p-0">
        <DataTable rows={cons} columns={colCons} getKey={(l) => l._k} empty="Ainda não houve consultas" />
      </Section>
    </>
  )
}