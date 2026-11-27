import { BadgeCheck, Download, OctagonX, Users } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { motoristas, type Motorista } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'

export default function Motoristas() {
  const columns: Column<Motorista>[] = [
    {
      header: 'Motorista',
      cell: (m) => (
        <div>
          <div className="font-semibold">{m.nome}</div>
          <div className="text-[11.5px] text-muted font-mono">{m.id}</div>
        </div>
      ),
    },
    { header: 'Carta de condução', cell: (m) => <span className="font-mono text-[12.5px]">{m.carta}</span> },
    { header: 'Categoria', cell: (m) => <Tag tom="neutral">{m.categoria}</Tag> },
    { header: 'Transportadora', cell: (m) => m.transportadora },
    { header: 'Operações', cell: (m) => <span className="tnum">{m.operacoes}</span> },
    { header: 'Estado', cell: (m) => <Tag tom={m.estado === 'autorizado' ? 'ok' : 'danger'}>{m.estado === 'autorizado' ? 'Autorizado' : 'Suspenso'}</Tag> },
  ]

  return (
    <>
      <PageHeader
        title="Motoristas"
        subtitle="Motoristas autorizados, viaturas associadas e histórico de operações."
        actions={<button className="btn" onClick={() => exportCsv('motoristas.csv', motoristas)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Motoristas registados', value: motoristas.length, icon: Users, tone: 'info' },
          { label: 'Autorizados', value: motoristas.filter((m) => m.estado === 'autorizado').length, icon: BadgeCheck, tone: 'ok' },
          { label: 'Suspensos', value: motoristas.filter((m) => m.estado === 'suspenso').length, icon: OctagonX, tone: 'danger' },
          { label: 'Operações realizadas', value: motoristas.reduce((s, m) => s + m.operacoes, 0), icon: Users, tone: 'brand' },
        ]}
      />
      <DataTable
        rows={motoristas}
        columns={columns}
        getKey={(m) => m.id}
        searchText={(m) => `${m.nome} ${m.carta} ${m.transportadora} ${m.id}`}
        searchPlaceholder="Pesquisar nome, carta ou transportadora…"
      />
    </>
  )
}