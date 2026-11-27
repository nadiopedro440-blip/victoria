import { Download, ShieldCheck, UserX, Users } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { fiscais, type Fiscal } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'

export default function Fiscais() {
  const columns: Column<Fiscal>[] = [
    {
      header: 'Fiscal',
      cell: (f) => (
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-full bg-elevated border border-line grid place-items-center text-xs font-bold text-brand">
            {f.nome.split(' ').map((p) => p[0]).slice(0, 2).join('')}
          </div>
          <div>
            <div className="font-semibold">{f.nome}</div>
            <div className="text-[11.5px] text-muted font-mono">{f.funcional}</div>
          </div>
        </div>
      ),
    },
    { header: 'Instituição', cell: (f) => <Tag tom="info">{f.instituicao}</Tag> },
    { header: 'Posto', cell: (f) => <span className="font-mono text-[12.5px]">{f.posto}</span> },
    { header: 'Turno', cell: (f) => <span className="text-muted">{f.turno}</span> },
    { header: 'Fiscalizações', cell: (f) => <span className="tnum">{f.fiscalizacoes}</span> },
    { header: 'Conta', cell: (f) => <Tag tom={f.estado === 'ativo' ? 'ok' : 'danger'}>{f.estado === 'ativo' ? 'Activa' : 'Suspensa'}</Tag> },
  ]

  return (
    <>
      <PageHeader
        title="Fiscais"
        subtitle="Cada fiscal tem conta individual e PIN próprio. Não existem contas partilhadas para autorizar operações."
        actions={<button className="btn" onClick={() => exportCsv('fiscais.csv', fiscais)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Fiscais registados', value: fiscais.length, icon: Users, tone: 'info' },
          { label: 'Contas activas', value: fiscais.filter((f) => f.estado === 'ativo').length, icon: ShieldCheck, tone: 'ok' },
          { label: 'Suspensas', value: fiscais.filter((f) => f.estado === 'suspenso').length, icon: UserX, tone: 'danger' },
          { label: 'Fiscalizações totais', value: fiscais.reduce((s, f) => s + f.fiscalizacoes, 0), icon: ShieldCheck, tone: 'brand' },
        ]}
      />
      <DataTable
        rows={fiscais}
        columns={columns}
        getKey={(f) => f.id}
        searchText={(f) => `${f.nome} ${f.funcional} ${f.instituicao} ${f.posto}`}
        searchPlaceholder="Pesquisar nome, nº funcional ou posto…"
      />
    </>
  )
}