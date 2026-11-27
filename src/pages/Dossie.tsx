import { useEffect, useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Tag from '@/components/ui/Tag'
import { alertas, operacoes } from '@/data/mock'
import { dispositivoDe, fiscalizacoes } from '@/data/cadastros'
import { timelineDe } from '@/data/timeline'
import { sha256 } from '@/lib/hash'
import { litros } from '@/lib/format'

const RES = {
  aprovada: 'Aprovada',
  aprovada_obs: 'Aprovada com observação',
  retida: 'Retida para inspecção',
  encaminhada: 'Encaminhada à autoridade',
} as const

const fmtAgora = () =>
  new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Luanda' }).format(new Date())

export default function Dossie() {
  const [opId, setOpId] = useState(operacoes[0]?.id ?? '')
  const op = operacoes.find((o) => o.id === opId) ?? operacoes[0]
  const [selo, setSelo] = useState('')
  const [geradoEm, setGeradoEm] = useState(fmtAgora)

  const eventos = useMemo(() => (op ? timelineDe(op) : []), [op])
  const als = useMemo(() => alertas.filter((a) => a.operacaoId === op?.id), [op])
  const fis = useMemo(() => fiscalizacoes.filter((f) => f.operacaoId === op?.id), [op])
  const disp = op ? dispositivoDe(op.matricula) : undefined

  useEffect(() => {
    if (!op) return
    setGeradoEm(fmtAgora())
    const conteudo = JSON.stringify({ op, eventos, alertas: als, fiscalizacoes: fis, dispositivo: disp ?? null })
    sha256(conteudo).then(setSelo)
  }, [op, eventos, als, fis, disp])

  if (!op) return <div className="card p-10 text-center text-muted">Sem operações.</div>

  const recebido = op.estado === 'em_descarga' ? op.litros - Math.round(op.litros * 0.004) : null

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Dossiê probatório"
          subtitle="Documento por operação para auditoria e encaminhamento às autoridades, com selo digital do conteúdo."
          actions={
            <>
              <select value={op.id} onChange={(e) => setOpId(e.target.value)} className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand">
                {operacoes.map((o) => <option key={o.id} value={o.id}>{o.matricula} · {o.id}</option>)}
              </select>
              <button className="btn btn-primary" onClick={() => window.print()}><Printer className="size-4" /> Imprimir / guardar PDF</button>
            </>
          }
        />
      </div>

      <article className="dossie card p-8 max-w-4xl mx-auto">
        <header className="pb-5 border-b border-line">
          <div className="text-xs text-muted">VICTORIA360 · Sistema de rastreamento e fiscalização do transporte de combustíveis</div>
          <h2 className="mt-1 text-2xl font-bold">Dossiê da operação {op.id}</h2>
          <div className="mt-1 text-[13px] text-muted">Gerado em {geradoEm}</div>
        </header>

        <section className="mt-6">
          <h3 className="text-[15px] font-semibold mb-3">1. Identificação</h3>
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2 text-[13.5px]">
            {[
              ['Matrícula', op.matricula],
              ['Transportadora', op.transportadora],
              ['Motorista', op.motorista],
              ['Equipamento', disp ? `${disp.id} · firmware v${disp.firmware} · ${disp.integridade}` : 'Sem equipamento associado'],
              ['Carga declarada', `${op.combustivel} · ${litros(op.litros)}`],
              ['Percurso', `${op.origem} → ${op.destino}`],
              ['Estado', op.estado],
              ['Nível de risco', op.risco],
              ['Postos validados', `${op.postosValidados} de ${op.postosTotal}`],
              ['Quantidade recebida', recebido !== null ? litros(recebido) : 'Por registar'],
            ].map(([l, v]) => (
              <div key={l}><div className="text-xs text-muted">{l}</div><div className="font-medium">{v}</div></div>
            ))}
          </div>
        </section>

        <section className="mt-7">
          <h3 className="text-[15px] font-semibold mb-3">2. Linha temporal</h3>
          <ol className="space-y-2 text-[13px]">
            {eventos.map((e, i) => (
              <li key={i} className="flex gap-3">
                <span className="font-mono text-muted w-12 shrink-0">{e.hora}</span>
                <span><span className="font-semibold">{e.titulo}.</span> {e.detalhe}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-7">
          <h3 className="text-[15px] font-semibold mb-3">3. Alertas associados</h3>
          {als.length === 0 ? (
            <p className="text-[13px] text-muted">Sem alertas associados a esta operação.</p>
          ) : (
            <ul className="space-y-2 text-[13px]">
              {als.map((a) => (
                <li key={a.id}><span className="font-semibold">{a.id} · {a.titulo}</span> ({a.risco}). {a.detalhe}</li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-7">
          <h3 className="text-[15px] font-semibold mb-3">4. Fiscalizações</h3>
          {fis.length === 0 ? (
            <p className="text-[13px] text-muted">Sem registos de fiscalização para esta operação.</p>
          ) : (
            <ul className="space-y-3 text-[13px]">
              {fis.map((f) => (
                <li key={f.id}>
                  <div><span className="font-semibold">{f.id}</span> · {f.posto} · {f.hora}</div>
                  <div className="text-muted">Fiscal: {f.fiscal} ({f.instituicao}) · Resultado: {RES[f.resultado]} · Auditoria {f.auditoria}</div>
                  <div className="text-muted">Observações: {f.observacoes}</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="mt-8 pt-5 border-t border-line text-[11.5px] text-muted">
          <div className="flex items-center gap-2"><Tag tom="info">Selo SHA-256</Tag><span>do conteúdo deste dossiê</span></div>
          <div className="mt-2 font-mono break-all text-ink">{selo || 'a calcular…'}</div>
          <p className="mt-3">
            O selo muda se qualquer dado do dossiê for alterado. Este documento identifica irregularidades e apoia a fiscalização. Não declara que alguém cometeu um crime. A qualificação cabe à autoridade competente.
          </p>
        </footer>
      </article>
    </>
  )
}