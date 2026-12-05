import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { QrCode, Scale, ScanLine } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { supabase } from '@/lib/supabase'
import { useDados } from '@/lib/dados'
import { ago } from '@/lib/format'

export default function PainelFiscal() {
  useDados()
  const [codigo, setCodigo] = useState('')
  useEffect(() => {
    void supabase.rpc('meu_posto').then(({ data }) => { if (typeof data === 'string') setCodigo(data) })
  }, [])

  const posto = postos.find((p) => p.codigo === codigo)
  const aControlo = operacoes.filter((o) => o.estado === 'em_fiscalizacao' || o.estado === 'retida')
  const transito = operacoes.filter((o) => o.estado === 'em_transito' || o.estado === 'com_anomalia').length
  const destino = operacoes.filter((o) => o.estado === 'em_descarga').length

  return (
    <>
      <PageHeader title="Painel do posto" subtitle={posto ? `${posto.nome} · ${posto.codigo}` : 'Sem posto atribuído. Peça ao administrador para o associar à sua ficha.'} />
      <StatStrip items={[
        { label: 'A aguardar controlo', value: aControlo.length, tone: 'warn', hint: 'Parados num posto' },
        { label: 'Em trânsito', value: transito },
        { label: 'No destino', value: destino },
        { label: 'Alertas abertos', value: alertas.length, tone: 'danger' },
      ]} />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Link to="/scanner" className="btn btn-primary !justify-start !py-4"><ScanLine className="size-5" /> Ler QR / matrícula</Link>
        <Link to="/pesagens" className="btn !justify-start !py-4"><Scale className="size-5" /> Registar pesagem</Link>
        <Link to="/selos" className="btn !justify-start !py-4"><QrCode className="size-5" /> Verificar selos</Link>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="A aguardar controlo" subtitle="Camiões parados num posto" bodyClassName="p-0">
          {aControlo.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Nenhum camião à espera.</div>}
          <ul>
            {aControlo.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0">
                <div className="min-w-0"><span className="plate text-xs">{o.matricula}</span><div className="mt-1 truncate text-xs text-muted">{o.origem} → {o.destino}</div></div>
                <div className="flex shrink-0 items-center gap-2"><RiscoBadge risco={o.risco} /><EstadoBadge estado={o.estado} /></div>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Alertas recentes" bodyClassName="p-0">
          {alertas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</div>}
          <ul>
            {alertas.slice(0, 6).map((a) => (
              <li key={a.id} className="border-t border-line/70 px-5 py-3 first:border-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="text-[13px] font-semibold">{a.titulo}</div><div className="mt-0.5 text-xs text-muted">{a.detalhe}</div></div>
                  <RiscoBadge risco={a.risco} />
                </div>
                <div className="mt-1.5 text-[11.5px] text-muted">{a.matricula} · {ago(a.minutosAtras)}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}