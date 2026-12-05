import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import DataTable, { type Column } from '@/components/ui/DataTable'
import NovoPontoPista from '@/components/NovoPontoPista'
import { supabase } from '@/lib/supabase'

interface Ponto { tag: string; nome: string; tipo: string; posto_codigo: string | null }
const TIPO: Record<string, string> = { origem: 'Origem', posto: 'Posto', bifurcacao: 'Bifurcação', desvio: 'Desvio', destino: 'Destino', outro: 'Outro' }

export default function PontosPista() {
  const [lista, setLista] = useState<Ponto[]>([])
  const [k, setK] = useState(0)

  useEffect(() => {
    let vivo = true
    void supabase.from('pontos_pista').select('tag, nome, tipo, posto_codigo').order('tag').then(({ data }) => { if (vivo) setLista((data ?? []) as Ponto[]) })
    return () => { vivo = false }
  }, [k])

  const colunas: Column<Ponto>[] = [
    { header: 'Etiqueta', cell: (p) => <span className="font-mono text-[12.5px]">{p.tag}</span> },
    { header: 'Nome', cell: (p) => <span className="font-semibold">{p.nome}</span> },
    { header: 'Tipo', cell: (p) => TIPO[p.tipo] ?? p.tipo },
    { header: 'Posto', cell: (p) => p.posto_codigo ?? <span className="text-muted">—</span> },
  ]

  return (
    <>
      <PageHeader title="Pontos da pista" subtitle="Etiquetas RFID da pista da maquete. Cada registo fica na auditoria." />
      <NovoPontoPista onFeito={() => setK((x) => x + 1)} />
      <DataTable rows={lista} columns={colunas} getKey={(p) => p.tag} searchText={(p) => `${p.tag} ${p.nome}`} searchPlaceholder="Pesquisar etiqueta ou nome…" empty="Ainda não há pontos registados" />
    </>
  )
}