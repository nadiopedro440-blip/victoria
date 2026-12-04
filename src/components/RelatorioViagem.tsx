import { useEffect, useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import clsx from 'clsx'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { useDados } from '@/lib/dados'

export interface Rel {
  operacao: {
    id: string; matricula: string; estado: string; litros: number; litros_recebidos: number | null
    peso_ref_g: number | null; peso_atual_g: number | null; criado_em: string; atualizado_em: string; dados_simulados: boolean
  }
  percurso: { ordem: number; tag: string; nome: string; tipo: string; passado_em: string | null }[]
  fiscalizacoes: { id: string; posto: string; resultado: string; observacoes: string | null; fisica: boolean; criado_em: string; fiscal: string | null }[]
  alertas: { id: string; tipo: string; titulo: string; detalhe: string | null; risco: string; estado: string; criado_em: string }[]
  eventos: { tipo: string; tag: string | null; peso_g: number | null; simulado: boolean; detalhe: string | null; criado_em: string }[]
  pesagens?: { id: string; tipo: string; local_nome: string; peso_kg: number; criado_em: string }[]
  selos?: { codigo: string; ponto: string; estado: string; verificado_em: string | null; posto: string | null }[]
  inspecoes?: { posto: string | null; conforme: boolean; observacoes: string | null; criado_em: string }[]
}
type Tom = 'ok' | 'info' | 'warn' | 'danger'
interface Item { t: string; titulo: string; detalhe: string; tom: Tom; origem?: 'medido' | 'simulado' }

const DOT: Record<Tom, string> = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', danger: 'bg-danger' }
const RESULTADO: Record<string, { l: string; tom: Tom }> = {
  aprovada: { l: 'Continuação autorizada', tom: 'ok' },
  aprovada_obs: { l: 'Autorizada com observações', tom: 'warn' },
  retida: { l: 'Retida para inspecção', tom: 'danger' },
  encaminhada: { l: 'Encaminhada', tom: 'warn' },
}
const TIPO_EVENTO: Record<string, string> = {
  carga: 'Carga registada', posto: 'Ponto da pista', peso: 'Medição de peso', abertura: 'Sensor de abertura',
  travagem: 'Travagem', tombamento: 'Inclinação', paragem: 'Paragem', gas: 'Vapores', vibracao: 'Vibração',
}
const PESAGEM: Record<string, string> = { saida: 'Saída', posto: 'Posto', destino: 'Destino' }
const hora = (ts: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(ts))

export function RelatorioView({ rel }: { rel: Rel }) {
  const o = rel.operacao
  const pes = rel.pesagens ?? []
  const selos = rel.selos ?? []
  const insp = rel.inspecoes ?? []

  const linha = useMemo<Item[]>(() => {
    const l: Item[] = [{ t: o.criado_em, titulo: 'Operação criada', detalhe: '', tom: 'info' }]
    for (const e of rel.eventos) {
      l.push({
        t: e.criado_em, titulo: TIPO_EVENTO[e.tipo] ?? e.tipo,
        detalhe: e.detalhe ?? (e.peso_g != null ? `${e.peso_g} g` : e.tag ?? ''),
        tom: e.tipo === 'abertura' || e.tipo === 'tombamento' ? 'danger' : 'info', origem: e.simulado ? 'simulado' : 'medido',
      })
    }
    for (const f of rel.fiscalizacoes) {
      const r = RESULTADO[f.resultado] ?? { l: f.resultado, tom: 'info' as Tom }
      l.push({ t: f.criado_em, titulo: `Fiscalização ${f.id} · ${f.posto}`, detalhe: `${r.l} · ${f.fiscal ?? '—'}${f.observacoes ? ' · ' + f.observacoes : ''}`, tom: r.tom })
    }
    for (const a of rel.alertas) l.push({ t: a.criado_em, titulo: a.titulo, detalhe: a.detalhe ?? '', tom: a.risco === 'critico' ? 'danger' : 'warn' })
    for (const p of pes) l.push({ t: p.criado_em, titulo: `Pesagem · ${PESAGEM[p.tipo] ?? p.tipo} · ${p.local_nome}`, detalhe: `${Number(p.peso_kg).toLocaleString('pt-PT')} kg`, tom: 'info' })
    for (const s of selos) if (s.verificado_em) l.push({ t: s.verificado_em, titulo: `Selo ${s.ponto}`, detalhe: `${s.estado === 'intacto' ? 'Intacto' : 'Violado'}${s.posto ? ' · ' + s.posto : ''}`, tom: s.estado === 'intacto' ? 'ok' : 'danger' })
    for (const i of insp) l.push({ t: i.criado_em, titulo: `Inspecção física${i.posto ? ' · ' + i.posto : ''}`, detalhe: (i.conforme ? 'Sem irregularidades' : 'Com irregularidades') + (i.observacoes ? ' · ' + i.observacoes : ''), tom: i.conforme ? 'ok' : 'warn' })
    if (o.estado === 'concluida') l.push({ t: o.atualizado_em, titulo: 'Entrega confirmada', detalhe: 'Operação encerrada.', tom: 'ok' })
    return l.sort((a, b) => Date.parse(a.t) - Date.parse(b.t))
  }, [rel, o, pes, selos, insp])

  return (
    <Section
      title="Relatório da viagem"
      subtitle={`${o.matricula} · ${o.id}`}
      right={<button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir</button>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-line bg-elevated/50 p-3">
          <div className="text-xs text-muted">Carga de referência</div>
          <div className="mt-1 font-semibold tnum">{o.peso_ref_g != null ? `${o.peso_ref_g} g` : '—'}</div>
        </div>
        <div className="rounded-lg border border-line bg-elevated/50 p-3">
          <div className="text-xs text-muted">Última carga medida</div>
          <div className="mt-1 font-semibold tnum">{o.peso_atual_g != null ? `${o.peso_atual_g} g` : '—'}</div>
        </div>
        <div className="rounded-lg border border-line bg-elevated/50 p-3">
          <div className="text-xs text-muted">Anomalias / autorizações</div>
          <div className="mt-1 font-semibold tnum">{rel.alertas.length} / {rel.fiscalizacoes.filter((f) => f.resultado.startsWith('aprovada')).length}</div>
        </div>
      </div>

      <div className="mt-5 text-xs text-muted mb-2">Percurso autorizado</div>
      <ol className="space-y-1.5 text-[13px]">
        {rel.percurso.length === 0 && <li className="text-muted">Esta operação não tem rota atribuída.</li>}
        {rel.percurso.map((p) => (
          <li key={p.ordem} className="flex items-center justify-between gap-3">
            <span><span className={clsx('inline-block size-2 rounded-full mr-2', p.passado_em || p.ordem === 0 ? 'bg-ok' : 'bg-line')} />{p.nome} <span className="text-muted font-mono text-[11px]">{p.tag}</span></span>
            <span className="text-muted text-[11.5px]">{p.ordem === 0 ? 'partida' : p.passado_em ? hora(p.passado_em) : 'por passar'}</span>
          </li>
        ))}
      </ol>

      {pes.length > 0 && (
        <>
          <div className="mt-5 text-xs text-muted mb-2">Pesagens</div>
          <ul className="space-y-1.5 text-[13px]">
            {pes.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3">
                <span>{PESAGEM[p.tipo] ?? p.tipo} · {p.local_nome}</span>
                <span className="tnum font-semibold">{Number(p.peso_kg).toLocaleString('pt-PT')} kg</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {selos.length > 0 && (
        <>
          <div className="mt-5 text-xs text-muted mb-2">Selos</div>
          <ul className="space-y-1.5 text-[13px]">
            {selos.map((s) => (
              <li key={s.codigo} className="flex items-center justify-between gap-3">
                <span>{s.ponto} <span className="text-muted font-mono text-[11px]">{s.codigo}</span></span>
                <span className={clsx('badge', s.estado === 'intacto' ? 'badge-ok' : s.estado === 'violado' ? 'badge-danger' : 'badge-neutral')}>
                  {s.estado === 'aplicado' ? 'Por verificar' : s.estado === 'intacto' ? 'Intacto' : 'Violado'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-5 text-xs text-muted mb-2">Linha temporal</div>
      <ol className="relative ml-1.5 border-l border-line pl-6 space-y-4">
        {linha.map((e, i) => (
          <li key={i} className="relative">
            <span className={clsx('absolute -left-[31px] top-1 size-2.5 rounded-full ring-4 ring-surface', DOT[e.tom])} />
            <div className="text-[11px] font-mono text-muted">
              {hora(e.t)}
              {e.origem && <span className={clsx('badge ml-2', e.origem === 'simulado' ? 'badge-warn' : 'badge-ok')}>{e.origem}</span>}
            </div>
            <div className="text-[13.5px] font-semibold">{e.titulo}</div>
            {e.detalhe && <div className="text-xs text-muted mt-0.5">{e.detalhe}</div>}
          </li>
        ))}
      </ol>
      <p className="mt-5 pt-4 border-t border-line text-xs text-muted">
        As anomalias são sinalizadas para verificação fiscal e nunca classificadas automaticamente como desvio de combustível.
        {o.dados_simulados ? ' Esta operação inclui dados simulados, identificados em cada evento.' : ''}
      </p>
    </Section>
  )
}

export default function RelatorioViagem({ id }: { id: string }) {
  const versao = useDados()
  const [rel, setRel] = useState<Rel | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let vivo = true
    void supabase.rpc('relatorio_viagem', { p_operacao: id }).then(({ data, error }) => {
      if (!vivo) return
      if (error) { setErro(error.message); return }
      setErro('')
      setRel(data as Rel | null)
    })
    return () => { vivo = false }
  }, [id, versao])

  if (erro) return <div className="card p-5 text-sm text-danger">{erro}</div>
  if (!rel) return null
  return <RelatorioView rel={rel} />
}