import { Activity, Download, MapPin, WifiOff } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import OperationsMap from '@/components/map/OperationsMap'
import { postos } from '@/data/mock'
import { exportCsv } from '@/lib/csv'
import type { Posto } from '@/types'

export default function Postos() {
  const columns: Column<Posto>[] = [
    { header: 'Código', cell: (p) => <span className="font-mono text-[12.5px]">{p.codigo}</span> },
    { header: 'Posto', cell: (p) => <span className="font-semibold">{p.nome}</span> },
    { header: 'Coordenadas', cell: (p) => <span className="font-mono text-[12px] text-muted">{p.lat.toFixed(2)}, {p.lng.toFixed(2)}</span> },
    { header: 'Estado', cell: (p) => <Tag tom={p.estado === 'ativo' ? 'ok' : 'danger'}>{p.estado === 'ativo' ? 'Activo' : 'Indisponível'}</Tag> },
    { header: 'Fiscal de serviço', cell: (p) => p.fiscalDeServico },
    { header: 'Hoje', cell: (p) => <span className="tnum">{p.fiscalizacoesHoje}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Postos de controlo"
        subtitle="Postos fixos obrigatórios nos percursos autorizados, administrados pela entidade competente."
        actions={<button className="btn" onClick={() => exportCsv('postos.csv', postos)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Postos cadastrados', value: postos.length, icon: MapPin, tone: 'info' },
          { label: 'Activos', value: postos.filter((p) => p.estado === 'ativo').length, icon: Activity, tone: 'ok' },
          { label: 'Indisponíveis', value: postos.filter((p) => p.estado !== 'ativo').length, icon: WifiOff, tone: 'danger' },
          { label: 'Fiscalizações hoje', value: postos.reduce((s, p) => s + p.fiscalizacoesHoje, 0), icon: Activity, tone: 'brand' },
        ]}
      />
      <Section title="Localização dos postos" subtitle="Verde: activo · Vermelho: indisponível" className="mb-4" bodyClassName="p-0 mt-4">
        <div className="h-[380px] overflow-hidden rounded-b-xl">
          <OperationsMap items={[]} postos={postos} />
        </div>
      </Section>
      <DataTable rows={postos} columns={columns} getKey={(p) => p.codigo} searchText={(p) => `${p.codigo} ${p.nome} ${p.fiscalDeServico}`} searchPlaceholder="Pesquisar posto ou fiscal…" />
    </>
  )
}