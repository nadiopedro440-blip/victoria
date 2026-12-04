import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import clsx from 'clsx'
import Section from '@/components/ui/Section'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe } from '@/data/cadastros'

import { ago, litros } from '@/lib/format'
import QrOperacao from '@/components/QrOperacao'
import RelatorioViagem from '@/components/RelatorioViagem'
import PistaOperacao from '@/components/PistaOperacao'
import MapaViagem from '@/components/MapaViagem'
import CodigoEntrega from '@/components/CodigoEntrega'
import { useAuth } from '@/lib/auth'
import { autorizarPartida } from '@/lib/acoes'

const DOT = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', danger: 'bg-danger' }
const TOLERANCIA = 0.5

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-[13.5px] font-medium">{children}</div>
    </div>
  )
}

export default function OperacaoDetalhe() {
  const { id } = useParams()
  const { user } = useAuth()
  const op = operacoes.find((o) => o.id === id)

  if (!op) {
    return (
      <div className="card p-10 text-center">
        <p className="text-muted">Operação não encontrada.</p>
        <Link to="/operacoes" className="btn mt-4">Voltar às operações</Link>
      </div>
    )
  }

  const eventos: { hora: string; titulo: string; detalhe: string; tom: 'ok' | 'info' | 'warn' | 'danger' }[] = []
  const alertasOp = alertas.filter((a) => a.operacaoId === op.id)
  const disp = dispositivoDe(op.matricula)
  const recebido = op.estado === 'em_descarga' ? op.litros - Math.round(op.litros * 0.004) : null
  const dif = recebido !== null ? ((op.litros - recebido) / op.litros) * 100 : null

  return (
    <>
      <Link to="/operacoes" className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink mb-4">
        <ArrowLeft className="size-3.5" /> Operações
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <span className="plate text-lg !px-3 !py-1">{op.matricula}</span>
          <div>
            <h2 className="text-xl font-bold font-mono">{op.id}</h2>
            <div className="mt-1 flex items-center gap-2">
              <EstadoBadge estado={op.estado} />
              <RiscoBadge risco={op.risco} />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          
          
          {op.estado === 'autorizada' && user && ['admin', 'operador'].includes(user.perfil) && (
            <button
              className="btn btn-primary"
              onClick={() => void autorizarPartida(op.id).then((r) => { if (!r.ok) window.alert(r.erro ?? 'Não foi possível autorizar a partida.') })}
            >
              Autorizar partida
            </button>
          )}
          <button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir manifesto</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <Section title="Dados da operação" subtitle="Manifesto digital de transporte">
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              <Campo label="Transportadora">{op.transportadora}</Campo>
              <Campo label="Motorista">{op.motorista}</Campo>
              <Campo label="Equipamento">
                <span className="font-mono">{disp?.id ?? '—'}</span>
              </Campo>
              <Campo label="Combustível">{op.combustivel}</Campo>
              <Campo label="Quantidade declarada"><span className="tnum">{litros(op.litros)}</span></Campo>
              <Campo label="Última comunicação">
                {op.ultimaComunicacaoMin >= 15
                  ? <span className="badge badge-danger">Sem comunicação · {ago(op.ultimaComunicacaoMin)}</span>
                  : <span className="text-ok">{ago(op.ultimaComunicacaoMin)}</span>}
              </Campo>
              <Campo label="Origem">{op.origem}</Campo>
              <Campo label="Destino">{op.destino}</Campo>
              <Campo label="Motorista confirmou"><span>{op.motoristaConfirmou ? 'Sim' : 'Não'}</span></Campo>
              <Campo label="QR da operação"><QrOperacao valor={op.id} tamanho={96} /></Campo>
              <Campo label="Postos validados"><span className="tnum">{op.postosValidados} de {op.postosTotal}</span></Campo>
              <Campo label="Carga de referência"><span className="tnum">{op.pesoRefG != null ? `${op.pesoRefG} g` : '—'}</span></Campo>
              <Campo label="Carga medida">
                <span className="tnum">{op.pesoAtualG != null ? `${op.pesoAtualG} g` : '—'}</span>
                {op.simulado ? <span className="badge badge-warn ml-2">inclui dados simulados</span> : null}
              </Campo>
            </div>
          </Section>

          <Section title="Percurso" subtitle="Percurso autorizado (tracejado) e trecho já percorrido" bodyClassName="p-0 mt-4">
            <div className="h-[340px] overflow-hidden rounded-b-xl">
              <OperationsMap items={[op]} selectedId={op.id} postos={postos} fit className="h-full w-full" />
            </div>
          </Section>

          <MapaViagem id={op.id} titulo="Trajeto" />
          {op.estado === 'em_descarga' && user && ['admin', 'operador', 'transportadora'].includes(user.perfil) && <CodigoEntrega operacao={op.id} matricula={op.matricula} />}

          <PistaOperacao id={op.id} />

          <RelatorioViagem id={op.id} />

          <Section title="Conciliação de carga" subtitle="Quantidade carregada, transportada e recebida">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-line bg-elevated/50 p-4">
                <div className="text-xs text-muted">Carregada (origem)</div>
                <div className="mt-1.5 text-2xl font-bold tnum">{litros(op.litros)}</div>
              </div>
              <div className="rounded-lg border border-line bg-elevated/50 p-4">
                <div className="text-xs text-muted">Recebida (destino)</div>
                <div className="mt-1.5 text-2xl font-bold tnum">{recebido !== null ? litros(recebido) : '—'}</div>
              </div>
              <div className="rounded-lg border border-line bg-elevated/50 p-4">
                <div className="text-xs text-muted">Diferença</div>
                <div className={clsx('mt-1.5 text-2xl font-bold tnum', dif !== null && (dif <= TOLERANCIA ? 'text-ok' : 'text-danger'))}>
                  {dif !== null ? `${dif.toFixed(2).replace('.', ',')}%` : '—'}
                </div>
              </div>
            </div>
            <p className="mt-4 text-xs text-muted">
              Tolerância técnica configurada: {String(TOLERANCIA).replace('.', ',')}%. Uma diferença dentro da tolerância não gera ocorrência, e uma diferença fora dela
              exige investigação. Nunca é classificada automaticamente como desvio ilícito.
            </p>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Nível de risco" subtitle="Porque esta operação tem esta classificação">
            <div className="flex items-center gap-3">
              <RiscoBadge risco={op.risco} />
              <span className="text-xs text-muted">{alertasOp.length} alerta(s) associado(s)</span>
            </div>
            <ul className="mt-4 space-y-3">
              {alertasOp.length === 0 && <li className="text-[13px] text-muted">Sem inconsistências relevantes nesta operação.</li>}
              {alertasOp.map((a) => (
                <li key={a.id} className="text-[13px]">
                  <div className="font-semibold">{a.titulo}</div>
                  <div className="text-xs text-muted mt-0.5">{a.detalhe}</div>
                </li>
              ))}
            </ul>
            <p className="mt-4 pt-4 border-t border-line text-xs text-muted">
              A classificação é indicativa e apoia a priorização. A decisão final pertence ao fiscal ou à autoridade competente.
            </p>
          </Section>

          <Section title="Linha temporal" subtitle="Os eventos reais estão no relatório da viagem">
            <ol className="relative mt-1 ml-1.5 border-l border-line pl-6 space-y-5">
              {eventos.map((e, i) => (
                <li key={i} className="relative">
                  <span className={clsx('absolute -left-[31px] top-1 size-2.5 rounded-full ring-4 ring-surface', DOT[e.tom])} />
                  <div className="text-[11px] font-mono text-muted">{e.hora}</div>
                  <div className="text-[13.5px] font-semibold">{e.titulo}</div>
                  <div className="text-xs text-muted mt-0.5">{e.detalhe}</div>
                </li>
              ))}
            </ol>
          </Section>
        </div>
      </div>
    </>
  )
}