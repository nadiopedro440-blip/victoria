import ManutencaoRemota from '@/components/ManutencaoRemota'
import CodigosHardware from '@/components/CodigosHardware'
import { Cpu, Download, ShieldAlert, Wifi, WifiOff } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { dispositivos, type Dispositivo } from '@/data/cadastros'
import { ago } from '@/lib/format'
import { exportCsv } from '@/lib/csv'

const INTEG = {
  integro: { tom: 'ok', label: 'Íntegro' },
  suspeito: { tom: 'warn', label: 'Suspeito' },
  violado: { tom: 'danger', label: 'Possível manipulação' },
} as const

export default function Dispositivos() {
  const online = (d: Dispositivo) => d.ultimaComunicacaoMin < 15

  const columns: Column<Dispositivo>[] = [
    { header: 'Equipamento', cell: (d) => <span className="font-mono font-semibold">{d.id}</span> },
    { header: 'Viatura', cell: (d) => <span className="plate text-xs">{d.matricula}</span> },
    { header: 'Firmware', cell: (d) => <span className="font-mono text-[12.5px]">v{d.firmware}</span> },
    { header: 'Ligação', cell: (d) => <Tag tom={online(d) ? 'ok' : 'danger'}>{online(d) ? 'Online' : 'Sem comunicação'}</Tag> },
    { header: 'Última comunicação', cell: (d) => <span className="text-muted">{ago(d.ultimaComunicacaoMin)}</span> },
    { header: 'GNSS', cell: (d) => <Tag tom={d.sinalGnss ? 'ok' : 'warn'}>{d.sinalGnss ? 'Sinal OK' : 'Sem sinal'}</Tag> },
    { header: 'Integridade', cell: (d) => <Tag tom={INTEG[d.integridade].tom}>{INTEG[d.integridade].label}</Tag> },
  ]

  return (
    <>
      <PageHeader
        title="Dispositivos IoT"
        subtitle="Equipamentos embarcados nos camiões: identidade, comunicação, firmware e integridade."
        actions={<button className="btn" onClick={() => exportCsv('dispositivos.csv', dispositivos)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Equipamentos', value: dispositivos.length, icon: Cpu, tone: 'info' },
          { label: 'Online', value: dispositivos.filter(online).length, icon: Wifi, tone: 'ok' },
          { label: 'Sem comunicação', value: dispositivos.filter((d) => !online(d)).length, icon: WifiOff, tone: 'warn' },
          { label: 'Integridade em risco', value: dispositivos.filter((d) => d.integridade !== 'integro').length, icon: ShieldAlert, tone: 'danger' },
        ]}
      />
      <DataTable
        rows={dispositivos}
        columns={columns}
        getKey={(d) => d.id}
        searchText={(d) => `${d.id} ${d.matricula} ${d.firmware}`}
        searchPlaceholder="Pesquisar equipamento ou matrícula…"
      />
    <CodigosHardware so="admin" />
    <ManutencaoRemota />
    </>
  )
}