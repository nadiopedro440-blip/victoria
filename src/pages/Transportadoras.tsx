import { Building2, Download, ShieldCheck, TriangleAlert, Truck } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { transportadoras, type Transportadora } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'

const LIC = {
  valida: { tom: 'ok', label: 'Válida' },
  a_expirar: { tom: 'warn', label: 'A expirar' },
  suspensa: { tom: 'danger', label: 'Suspensa' },
} as const

export default function Transportadoras() {
  const columns: Column<Transportadora>[] = [
    {
      header: 'Transportadora',
      cell: (t) => (
        <div>
          <div className="font-semibold">{t.nome}</div>
          <div className="text-[11.5px] text-muted font-mono">{t.id}</div>
        </div>
      ),
    },
    { header: 'NIF', cell: (t) => <span className="font-mono text-[12.5px]">{t.nif}</span> },
    { header: 'Licença', cell: (t) => <span className="font-mono text-[12.5px]">{t.licenca}</span> },
    { header: 'Situação', cell: (t) => <Tag tom={LIC[t.estado].tom}>{LIC[t.estado].label}</Tag> },
    { header: 'Frota', cell: (t) => <span className="tnum">{t.frota} viaturas</span> },
    { header: 'Operações/mês', cell: (t) => <span className="tnum">{t.operacoesMes}</span> },
    { header: 'Contacto', cell: (t) => <span className="text-muted">{t.contacto}</span> },
  ]

  return (
    <>
      <PageHeader
        title="Transportadoras"
        subtitle="Cadastro central das empresas autorizadas a operar no transporte de combustíveis."
        actions={<button className="btn" onClick={() => exportCsv('transportadoras.csv', transportadoras)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Transportadoras', value: transportadoras.length, icon: Building2, tone: 'info' },
          { label: 'Licença válida', value: transportadoras.filter((t) => t.estado === 'valida').length, icon: ShieldCheck, tone: 'ok' },
          { label: 'A expirar / suspensas', value: transportadoras.filter((t) => t.estado !== 'valida').length, icon: TriangleAlert, tone: 'warn' },
          { label: 'Frota total', value: transportadoras.reduce((s, t) => s + t.frota, 0), icon: Truck, tone: 'brand' },
        ]}
      />
      <DataTable
        rows={transportadoras}
        columns={columns}
        getKey={(t) => t.id}
        searchText={(t) => `${t.nome} ${t.nif} ${t.licenca} ${t.id}`}
        searchPlaceholder="Pesquisar nome, NIF ou licença…"
      />
    </>
  )
}