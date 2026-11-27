import { useState } from 'react'
import { CheckCircle2, ClipboardCheck, Download, OctagonX, Printer, Send } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Modal from '@/components/ui/Modal'
import Tag from '@/components/ui/Tag'
import { fiscalizacoes, type Fiscalizacao } from '@/data/cadastros'
import { operacoes } from '@/data/mock'
import { exportCsv } from '@/lib/csv'



const RES = {
  aprovada: { tom: 'ok', label: 'Aprovada' },
  aprovada_obs: { tom: 'warn', label: 'Aprovada com observação' },
  retida: { tom: 'danger', label: 'Retida para inspecção' },
  encaminhada: { tom: 'info', label: 'Encaminhada à autoridade' },
} as const

const VERIF_BASE = [
  'Identificação do fiscal',
  'Leitura da matrícula',
  'Consulta da operação',
  'Verificação do motorista',
  'Verificação da documentação',
  'Consulta do hardware',
  'Análise dos alertas',
]

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-[13.5px] font-medium">{children}</div>
    </div>
  )
}

export default function Fiscalizacoes() {
  const [aberta, setAberta] = useState<Fiscalizacao | null>(null)
  const op = aberta ? operacoes.find((o) => o.id === aberta.operacaoId) : undefined

  const columns: Column<Fiscalizacao>[] = [
    { header: 'Registo', cell: (f) => <span className="font-mono text-[12.5px] font-semibold">{f.id}</span> },
    { header: 'Viatura', cell: (f) => <span className="plate text-xs">{f.matricula}</span> },
    { header: 'Posto', cell: (f) => f.posto },
    {
      header: 'Fiscal',
      cell: (f) => (
        <div>
          <div className="font-medium">{f.fiscal}</div>
          <div className="text-[11.5px] text-muted">{f.instituicao}</div>
        </div>
      ),
    },
    { header: 'Data e hora', cell: (f) => <span className="text-muted">{f.hora}</span> },
    { header: 'Resultado', cell: (f) => <Tag tom={RES[f.resultado].tom}>{RES[f.resultado].label}</Tag> },
  ]

  return (
    <>
      <PageHeader
        title="Fiscalizações"
        subtitle="Cada fiscalização gera um registo digital com a identidade do agente, as verificações, as evidências e a decisão tomada."
        actions={<button className="btn" onClick={() => exportCsv('fiscalizacoes.csv', fiscalizacoes)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Fiscalizações registadas', value: fiscalizacoes.length, icon: ClipboardCheck, tone: 'info' },
          { label: 'Aprovadas', value: fiscalizacoes.filter((f) => f.resultado.startsWith('aprovada')).length, icon: CheckCircle2, tone: 'ok' },
          { label: 'Retidas', value: fiscalizacoes.filter((f) => f.resultado === 'retida').length, icon: OctagonX, tone: 'danger' },
          { label: 'Encaminhadas', value: fiscalizacoes.filter((f) => f.resultado === 'encaminhada').length, icon: Send, tone: 'brand' },
        ]}
      />
      <DataTable
        rows={fiscalizacoes}
        columns={columns}
        getKey={(f) => f.id}
        searchText={(f) => `${f.id} ${f.matricula} ${f.posto} ${f.fiscal} ${f.operacaoId}`}
        searchPlaceholder="Pesquisar registo, matrícula ou fiscal…"
        onRowClick={setAberta}
      />

      <Modal
        open={!!aberta}
        onClose={() => setAberta(null)}
        title="REGISTO DE FISCALIZAÇÃO E AUTORIZAÇÃO DE CONTINUIDADE"
        footer={
          <>
            <button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir</button>
            <button className="btn btn-primary" onClick={() => setAberta(null)}>Fechar</button>
          </>
        }
      >
        {aberta && (
          <div className="space-y-6">
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <Campo label="Identificador do registo"><span className="font-mono">{aberta.id}</span></Campo>
              <Campo label="Identificador da operação"><span className="font-mono">{aberta.operacaoId}</span></Campo>
              <Campo label="Matrícula"><span className="plate text-xs">{aberta.matricula}</span></Campo>
              <Campo label="Transportadora">{op?.transportadora ?? '—'}</Campo>
              <Campo label="Motorista">{op?.motorista ?? '—'}</Campo>
              <Campo label="Posto de controlo">{aberta.posto}</Campo>
              <Campo label="Fiscal responsável">{aberta.fiscal}</Campo>
              <Campo label="Entidade">{aberta.instituicao}</Campo>
              <Campo label="Data e hora">{aberta.hora}</Campo>
              <Campo label="Resultado"><Tag tom={RES[aberta.resultado].tom}>{RES[aberta.resultado].label}</Tag></Campo>
            </div>

            <div>
              <div className="text-xs text-muted mb-2">Verificações realizadas</div>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {[...VERIF_BASE, ...(aberta.fisica ? ['Inspecção física da viatura'] : [])].map((v) => (
                  <li key={v} className="flex items-center gap-2 text-[13px]">
                    <CheckCircle2 className="size-4 text-ok shrink-0" /> {v}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="text-xs text-muted mb-1">Observações</div>
              <p className="text-[13.5px] rounded-lg border border-line bg-elevated/50 p-3">{aberta.observacoes}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-line text-xs text-muted">
              <span>Identificador de auditoria: <span className="font-mono text-ink">{aberta.auditoria}</span></span>
              <span>Este registo não pode ser apagado. Qualquer correcção fica registada com justificação.</span>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}