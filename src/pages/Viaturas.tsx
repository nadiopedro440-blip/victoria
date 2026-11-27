import { Cpu, Download, Fuel, Truck, WifiOff } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { viaturas, type Viatura } from '@/data/cadastros'
import { litros } from '@/lib/format'
import { exportCsv } from '@/lib/csv'

export default function Viaturas() {
  const columns: Column<Viatura>[] = [
    { header: 'Matrícula', cell: (v) => <span className="plate text-xs">{v.matricula}</span> },
    {
      header: 'Veículo',
      cell: (v) => (
        <div>
          <div className="font-medium">{v.marca} {v.modelo}</div>
          <div className="text-[11.5px] text-muted">{v.ano}</div>
        </div>
      ),
    },
    { header: 'Chassis (VIN)', cell: (v) => <span className="font-mono text-[12px] text-muted">{v.chassis}</span> },
    { header: 'Capacidade', cell: (v) => <span className="tnum">{litros(v.capacidade)}</span> },
    { header: 'Transportadora', cell: (v) => v.transportadora },
    {
      header: 'Equipamento',
      cell: (v) => (v.dispositivo ? <span className="font-mono text-[12.5px]">{v.dispositivo}</span> : <Tag tom="danger">Sem equipamento</Tag>),
    },
  ]

  return (
    <>
      <PageHeader
        title="Viaturas"
        subtitle="A matrícula é o identificador inicial. O chassis complementa a verificação contra matrículas duplicadas ou clonadas."
        actions={<button className="btn" onClick={() => exportCsv('viaturas.csv', viaturas)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Viaturas cadastradas', value: viaturas.length, icon: Truck, tone: 'info' },
          { label: 'Com equipamento IoT', value: viaturas.filter((v) => v.dispositivo).length, icon: Cpu, tone: 'ok' },
          { label: 'Sem equipamento', value: viaturas.filter((v) => !v.dispositivo).length, icon: WifiOff, tone: 'danger' },
          { label: 'Capacidade total', value: litros(viaturas.reduce((s, v) => s + v.capacidade, 0)), icon: Fuel, tone: 'brand' },
        ]}
      />
      <DataTable
        rows={viaturas}
        columns={columns}
        getKey={(v) => v.matricula}
        searchText={(v) => `${v.matricula} ${v.marca} ${v.modelo} ${v.chassis} ${v.transportadora} ${v.dispositivo ?? ''}`}
        searchPlaceholder="Pesquisar matrícula, chassis, marca…"
      />
    </>
  )
}