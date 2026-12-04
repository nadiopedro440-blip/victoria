import { useState } from 'react'
import { Search } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { RelatorioView, type Rel } from '@/components/RelatorioViagem'
import { consultarOperacao, listarActivas } from '@/lib/acoes'
import type { EstadoOperacao, Risco } from '@/types'

interface Item { id: string; matricula: string; estado: string; risco: string; origem: string; destino: string }

export default function Consulta() {
  const [alvo, setAlvo] = useState('')
  const [rel, setRel] = useState<Rel | null | undefined>(undefined)
  const [lista, setLista] = useState<Item[] | null>(null)
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)

  const procurar = async (valor: string) => {
    if (!valor.trim()) { setErro('Indique a matrícula ou o código da operação.'); return }
    setA(true)
    setErro('')
    const r = await consultarOperacao(valor)
    setA(false)
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível consultar.'); return }
    setRel((r.dados as Rel | null) ?? null)
  }

  const activas = async () => {
    setA(true)
    setErro('')
    const r = await listarActivas()
    setA(false)
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível consultar.'); return }
    setLista(r.dados ?? [])
  }

  const colunas: Column<Item>[] = [
    { header: 'Viatura', cell: (o) => <span className="plate text-xs">{o.matricula}</span> },
    { header: 'Operação', cell: (o) => <span className="font-mono text-[12px]">{o.id}</span> },
    { header: 'Percurso', cell: (o) => `${o.origem} → ${o.destino}` },
    { header: 'Estado', cell: (o) => <EstadoBadge estado={o.estado as EstadoOperacao} /> },
    { header: 'Risco', cell: (o) => <RiscoBadge risco={o.risco as Risco} /> },
  ]

  return (
    <>
      <PageHeader title="Consulta" subtitle="Consulta de operações por matrícula ou código. Cada consulta fica registada (quem, quando e o quê)." />
      <Section className="mb-4" title="Procurar">
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-[220px] rounded-lg border border-line bg-elevated px-4 py-3 focus-within:border-brand">
            <Search className="size-5 text-muted" />
            <input value={alvo} onChange={(e) => setAlvo(e.target.value)} placeholder="LD-00-00-AA ou OP-2026-0001"
              onKeyDown={(e) => { if (e.key === 'Enter') void procurar(alvo) }}
              className="bg-transparent outline-none !shadow-none w-full font-mono tracking-wider uppercase" />
          </div>
          <button className="btn btn-primary" disabled={a} onClick={() => void procurar(alvo)}>Consultar</button>
          <button className="btn" disabled={a} onClick={() => void activas()}>Operações em curso</button>
        </div>
        {erro && <div className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      </Section>

      {lista && (
        <div className="mb-4">
          <DataTable rows={lista} columns={colunas} getKey={(o) => o.id} onRowClick={(o) => void procurar(o.id)} empty="Sem operações em curso" />
        </div>
      )}
      {rel === null && <section className="card"><EstadoVazio titulo="Sem resultados" texto="Não há operação com esse código ou matrícula." /></section>}
      {rel && <RelatorioView rel={rel} />}
    </>
  )
}