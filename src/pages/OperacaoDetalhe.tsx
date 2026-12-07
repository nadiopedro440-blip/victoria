import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe } from '@/data/cadastros'
import { ago, litros } from '@/lib/format'
import QrOperacao from '@/components/QrOperacao'
import HardwareViatura from '@/components/HardwareViatura'
import RelatorioViagem from '@/components/RelatorioViagem'
import PistaOperacao from '@/components/PistaOperacao'
import MapaViagem from '@/components/MapaViagem'
import CodigoEntrega from '@/components/CodigoEntrega'
import DeclararPeso from '@/components/DeclararPeso'
import { useAuth } from '@/lib/auth'
import { carregarDados } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { useProgresso } from '@/lib/progresso'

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
  const prog = useProgresso()
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)
  const op = operacoes.find((o) => o.id === id)
  const perfil = user?.perfil

  if (!op) {
    return (
      <div className="card p-10 text-center">
        <p className="text-muted">Operação não encontrada.</p>
        <Link to="/operacoes" className="btn mt-4">Voltar às operações</Link>
      </div>
    )
  }

  const transp = perfil === 'transportadora'
  const operador = perfil === 'operador'
  const instalacao = perfil === 'instalacao'
  const verRisco = !transp
  const alertasOp = alertas.filter((x) => x.operacaoId === op.id)
  const disp = dispositivoDe(op.matricula)
  const cargaOk = op.pesoRefG != null || prog.saida.has(op.id)
  const podePartir = op.estado === 'autorizada' && cargaOk && Boolean(op.motoristaConfirmou)

  const autorizar = async () => {
    setErro('')
    setA(true)
    const { error } = await supabase.rpc('autorizar_partida', { p_operacao: op.id })
    setA(false)
    if (error) { setErro(error.message); return }
    await carregarDados(true)
  }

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
              {verRisco && <RiscoBadge risco={op.risco} />}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {operador && op.estado === 'autorizada' && (
            <button className="btn btn-primary" disabled={!podePartir || a} onClick={() => void autorizar()}>Autorizar partida</button>
          )}
          {instalacao && (
            <>
              <Link to="/pesagens" className="btn">Pesagens</Link>
              <Link to="/selos" className="btn">Selos QR</Link>
            </>
          )}
          <button className="btn" onClick={() => window.print()}><Printer className="size-4" /> Imprimir manifesto</button>
        </div>
      </div>
      {erro && <div className="mb-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          {operador && op.estado === 'autorizada' && (
            <Section title="Para partir" subtitle="A partida só é autorizada com tudo isto cumprido">
              <ul className="space-y-2 text-[13px]">
                <li className="flex items-center justify-between"><span>Carga registada (pesagem de saída ou dispositivo)</span><Tag tom={cargaOk ? 'ok' : 'warn'}>{cargaOk ? 'Feito' : 'Falta'}</Tag></li>
                <li className="flex items-center justify-between"><span>Motorista confirmou que é o condutor</span><Tag tom={op.motoristaConfirmou ? 'ok' : 'warn'}>{op.motoristaConfirmou ? 'Feito' : 'Falta'}</Tag></li>
                <li className="flex items-center justify-between"><span>Selos aplicados</span><Tag tom={(prog.selos[op.id] ?? 0) > 0 ? 'ok' : 'neutral'}>{(prog.selos[op.id] ?? 0) > 0 ? `${prog.selos[op.id]} selos` : 'Nenhum'}</Tag></li>
              </ul>
            </Section>
          )}

          <Section title="Dados da operação" subtitle="Manifesto digital de transporte">
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
              {!transp && <Campo label="Transportadora">{op.transportadora}</Campo>}
              <Campo label="Motorista">{op.motorista}</Campo>
              <Campo label="Equipamento"><span className="font-mono">{disp?.id ?? '—'}</span></Campo>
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
              <OperationsMap items={[op]} selectedId={op.id} postos={transp ? [] : postos} fit className="h-full w-full" />
            </div>
          </Section>

          <MapaViagem id={op.id} titulo="Trajeto" />
          {op.estado === 'autorizada' && transp && <DeclararPeso operacao={op.id} />}
          {op.estado === 'em_descarga' && transp && <CodigoEntrega operacao={op.id} matricula={op.matricula} />}

          <PistaOperacao id={op.id} />

          <RelatorioViagem id={op.id} />
          {user && ["admin", "regulador", "fiscalizacao", "fiscal", "transportadora"].includes(user.perfil) && <HardwareViatura matricula={op.matricula} />}
        </div>

        {verRisco && (
          <div className="space-y-4">
            <Section title="Nível de risco" subtitle="Porque esta operação tem esta classificação">
              <div className="flex items-center gap-3">
                <RiscoBadge risco={op.risco} />
                <span className="text-xs text-muted">{alertasOp.length} alerta(s) associado(s)</span>
              </div>
              <ul className="mt-4 space-y-3">
                {alertasOp.length === 0 && <li className="text-[13px] text-muted">Sem inconsistências relevantes nesta operação.</li>}
                {alertasOp.map((x) => (
                  <li key={x.id} className="text-[13px]">
                    <div className="font-semibold">{x.titulo}</div>
                    <div className="text-xs text-muted mt-0.5">{x.detalhe}</div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 pt-4 border-t border-line text-xs text-muted">
                A classificação é indicativa e apoia a priorização. A decisão final pertence ao fiscal ou à autoridade competente.
              </p>
            </Section>
          </div>
        )}
      </div>
    </>
  )
}