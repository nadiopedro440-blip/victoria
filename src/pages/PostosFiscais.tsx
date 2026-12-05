import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import MapaSelecao from '@/components/MapaSelecao'
import { supabase } from '@/lib/supabase'

interface Posto { codigo: string; nome: string; lat: number; lng: number; estado: string; fiscalizacoes_hoje: number }
interface Fiscal { id: string; posto_codigo: string | null }

export default function PostosFiscais() {
  const [postos, setPostos] = useState<Posto[]>([])
  const [fiscais, setFiscais] = useState<Fiscal[]>([])
  const [sel, setSel] = useState<Posto | null>(null)

  useEffect(() => {
    let vivo = true
    void supabase.from('postos').select('codigo, nome, lat, lng, estado, fiscalizacoes_hoje').order('codigo').then(({ data }) => { if (vivo) setPostos((data ?? []) as Posto[]) })
    void supabase.from('fiscais').select('id, posto_codigo').then(({ data }) => { if (vivo) setFiscais((data ?? []) as Fiscal[]) })
    return () => { vivo = false }
  }, [])

  const colunas: Column<Posto>[] = [
    { header: 'Posto', cell: (p) => <div><div className="font-semibold">{p.nome}</div><div className="font-mono text-[11.5px] text-muted">{p.codigo}</div></div> },
    { header: 'Coordenadas', cell: (p) => <span className="font-mono text-[12px] text-muted">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span> },
    { header: 'Fiscais', className: 'text-right', cell: (p) => <span className="tnum">{fiscais.filter((f) => f.posto_codigo === p.codigo).length}</span> },
    { header: 'Fiscalizações hoje', className: 'text-right', cell: (p) => <span className="tnum">{p.fiscalizacoes_hoje}</span> },
    { header: 'Estado', cell: (p) => <Tag tom={p.estado === 'ativo' ? 'ok' : 'warn'}>{p.estado === 'ativo' ? 'Ativo' : 'Indisponível'}</Tag> },
  ]

  return (
    <>
      <PageHeader title="Postos de controlo" subtitle="Postos registados. Só consulta: o registo é feito pela Fiscalização central." />
      <StatStrip items={[
        { label: 'Postos', value: postos.length },
        { label: 'Ativos', value: postos.filter((p) => p.estado === 'ativo').length },
        { label: 'Indisponíveis', value: postos.filter((p) => p.estado !== 'ativo').length, tone: 'warn' },
      ]} />
      {sel && (
        <Section className="mb-4" title={sel.nome} subtitle={`${sel.codigo} · localização`} right={<button className="btn" onClick={() => setSel(null)}>Fechar</button>}>
          <MapaSelecao modo="ponto" valor={[[sel.lat, sel.lng]]} onChange={() => {}} altura="h-[300px]" />
        </Section>
      )}
      <DataTable rows={postos} columns={colunas} getKey={(p) => p.codigo} onRowClick={(p) => setSel(p)} searchText={(p) => `${p.nome} ${p.codigo}`} searchPlaceholder="Pesquisar posto…" empty="Ainda não há postos registados" />
    </>
  )
}