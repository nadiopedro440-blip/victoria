import { useEffect, useState } from 'react'
import { Camera, CheckCircle2, Cpu, OctagonX, PackageCheck, ScanLine, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import QrLeitor from '@/components/QrLeitor'
import VerificarSelo from '@/components/VerificarSelo'
import ChecklistInspecao from '@/components/ChecklistInspecao'
import ConciliacaoFiscal from '@/components/ConciliacaoFiscal'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe, viaturas } from '@/data/cadastros'
import { ago, litros } from '@/lib/format'
import { useDados } from '@/lib/dados'
import { supabase } from '@/lib/supabase'
import { confirmarEntrega, registarFiscalizacao, type ResultadoFiscalizacao } from '@/lib/acoes'

interface Registo { id: string; hora: string; matricula: string; decisao: string; posto: string; tom: 'ok' | 'danger' | 'info' }

const norm = (s: string) => s.trim().toUpperCase()
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand'

export default function Scanner() {
  useDados()
  const [entrada, setEntrada] = useState('')
  const [consulta, setConsulta] = useState<string | null>(null)
  const [viaQr, setViaQr] = useState(false)
  const [confirmado, setConfirmado] = useState(false)
  const [lerQr, setLerQr] = useState(false)
  const [seloCodigo, setSeloCodigo] = useState<string | null>(null)
  const [fixo, setFixo] = useState('')
  const [posto, setPosto] = useState('')
  const [obs, setObs] = useState('')
  const [registos, setRegistos] = useState<Registo[]>([])
  const [msg, setMsg] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  useEffect(() => {
    void supabase.rpc('meu_perfil_fiscal').then(({ data }) => {
      const x = data as { perfil_completo?: boolean } | null
      if (x && x.perfil_completo === false) window.location.assign('/meu-perfil')
    })
    void supabase.rpc('meu_posto').then(({ data }) => {
      if (typeof data === 'string' && data) setFixo(data)
    })
  }, [])

  const postosAtivos = postos.filter((p) => p.estado === 'ativo')
  const postoSel = fixo || posto || postosAtivos[0]?.codigo || ''

  const consultar = (texto: string, qr = false) => {
    const t = norm(texto)
    setMsg(null)
    setSucesso(null)
    setObs('')
    setConfirmado(false)
        if (t.startsWith('S-')) {
      setSeloCodigo(t)
      setConsulta(null)
      setEntrada(t)
      return
    }
    setSeloCodigo(null)
if (t.startsWith('OP-')) {
      const o = operacoes.find((x) => x.id === t)
      if (!o) { setConsulta(null); setMsg(`Operação não encontrada: ${t}`); return }
      setEntrada(o.matricula)
      setConsulta(o.matricula)
      setViaQr(true)
      return
    }
    setEntrada(t)
    setConsulta(t)
    setViaQr(qr)
  }

  const viatura = consulta ? viaturas.find((v) => v.matricula === consulta) : undefined
  const op = consulta ? operacoes.find((o) => o.matricula === consulta && o.estado !== 'concluida') : undefined
  const disp = consulta ? dispositivoDe(consulta) : undefined
  const alertasViatura = consulta ? alertas.filter((a) => a.matricula === consulta) : []

  const registar = async (decisao: string, resultado: ResultadoFiscalizacao, tom: Registo['tom']) => {
    if (!consulta) return
    if (!postoSel) { setMsg('Não há postos activos registados.'); return }
    setAEnviar(true)
    setMsg(null)
    const r = await registarFiscalizacao({ matricula: consulta, posto: postoSel, resultado, observacoes: obs })
    setAEnviar(false)
    if (!r.ok) { setMsg(r.erro ?? 'Não foi possível registar a fiscalização.'); return }
    setRegistos((x) => [{ id: String(r.dados ?? ''), hora: agora(), matricula: consulta, decisao, posto: postoSel, tom }, ...x])
    setSucesso(`Registado: ${String(r.dados ?? '')}`)
    setObs('')
  }

  const entregar = async () => {
    if (!op) return
    setAEnviar(true)
    setMsg(null)
    const r = await confirmarEntrega(op.id, obs)
    setAEnviar(false)
    if (!r.ok) { setMsg(r.erro ?? 'Não foi possível confirmar a entrega.'); return }
    const com = Boolean(r.dados?.alerta)
    setRegistos((x) => [{ id: op.id, hora: agora(), matricula: op.matricula, decisao: com ? 'Entrega confirmada com diferença' : 'Entrega confirmada', posto: postoSel || '—', tom: com ? 'danger' : 'ok' }, ...x])
    setSucesso(com ? `Entrega de ${op.id} confirmada. Diferença acima da tolerância: alerta aberto para verificação.` : `Entrega de ${op.id} confirmada e operação encerrada.`)
    setConsulta(null)
    setEntrada('')
    setObs('')
  }

  const estado: 'nenhum' | 'nao_registada' | 'sem_operacao' | 'ok' = !consulta ? 'nenhum' : !viatura ? 'nao_registada' : !op ? 'sem_operacao' : 'ok'
  const erro = msg && <div className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{msg}</div>
  const bloqueadoQr = viaQr && !confirmado

  return (
    <>
      <PageHeader title="Scanner de matrícula" subtitle="Leia o QR da operação ou escreva a matrícula. Cada decisão fica na auditoria." />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <Section title="Identificar o camião" subtitle={fixo ? `Posto ${fixo}` : 'QR da operação ou matrícula'}>
            <form className="flex flex-wrap gap-3" onSubmit={(e) => { e.preventDefault(); if (entrada.trim()) consultar(entrada) }}>
              <div className="flex items-center gap-3 flex-1 min-w-[220px] rounded-lg border border-line bg-elevated/60 px-4 py-3 focus-within:border-brand">
                <ScanLine className="size-5 text-brand" />
                <input
                  value={entrada} onChange={(e) => setEntrada(e.target.value)} placeholder="LD-00-00-AA"
                  className="bg-transparent outline-none w-full font-mono text-lg tracking-widest uppercase placeholder:text-muted/60"
                />
              </div>
              <button className="btn btn-primary !px-5 !py-3" type="submit"><Search className="size-4" /> Consultar</button>
              <button className="btn !py-3" type="button" onClick={() => setLerQr((v) => !v)}><Camera className="size-4" /> Ler QR</button>
            </form>
            {lerQr && <QrLeitor onLido={(t) => { setLerQr(false); consultar(t, true) }} onFechar={() => setLerQr(false)} />}
            {estado === 'nenhum' && erro}
            {sucesso && <div className="mt-4 rounded-lg border border-ok/30 bg-ok/10 px-3.5 py-2.5 text-sm text-ok">{sucesso}</div>}
          </Section>

                    {seloCodigo && <VerificarSelo codigo={seloCodigo} posto={postoSel} onFim={() => setSeloCodigo(null)} />}
{estado === 'nao_registada' && (
            <section className="card border-danger/50 p-6">
              <div className="flex items-start gap-4">
                <div className="size-12 rounded-xl bg-danger/15 text-danger grid place-items-center shrink-0"><OctagonX className="size-6" /></div>
                <div>
                  <div className="text-lg font-bold text-danger">VIATURA NÃO REGISTADA — TRANSPORTE NÃO CONFIRMADO.</div>
                  <p className="mt-3 text-[13px] text-muted max-w-xl">
                    Não existe transportadora, operação nem hardware associados à matrícula <span className="plate !text-[11px] !py-0">{consulta}</span>.
                    A ausência de registo é um indicador de risco e justifica verificação. Não constitui, isoladamente, prova de contrabando.
                  </p>
                  {erro}
                  <button className="btn btn-primary mt-5 !py-3" disabled={aEnviar} onClick={() => void registar('Encaminhada — viatura não registada', 'encaminhada', 'danger')}>
                    Abrir ocorrência e encaminhar
                  </button>
                </div>
              </div>
            </section>
          )}

          {estado === 'sem_operacao' && viatura && (
            <section className="card border-warn/50 p-6">
              <div className="flex items-start gap-4">
                <div className="size-12 rounded-xl bg-warn/15 text-warn grid place-items-center shrink-0"><TriangleAlert className="size-6" /></div>
                <div>
                  <div className="text-lg font-bold text-warn">OPERAÇÃO NÃO CONFIRMADA</div>
                  <p className="mt-2 text-[13px] text-muted max-w-xl">
                    A viatura {viatura.marca} {viatura.modelo} ({viatura.transportadora}) está registada, mas não existe uma operação válida associada.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-xs text-muted">
                    <Cpu className="size-4" />
                    {disp ? `Equipamento ${disp.id} · última comunicação ${ago(disp.ultimaComunicacaoMin)}` : 'Sem equipamento associado'}
                  </div>
                  {erro}
                  <button className="btn btn-primary mt-5 !py-3" disabled={aEnviar} onClick={() => void registar('Encaminhada — operação não confirmada', 'encaminhada', 'danger')}>
                    Abrir ocorrência
                  </button>
                </div>
              </div>
            </section>
          )}

          {estado === 'ok' && viatura && op && (
            <Section
              title="Resultado da consulta"
              subtitle={`Operação ${op.id}`}
              right={<div className="flex items-center gap-2"><EstadoBadge estado={op.estado} /><RiscoBadge risco={op.risco} /></div>}
            >
              <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Viatura', `${viatura.marca} ${viatura.modelo} · ${viatura.ano}`],
                  ['Transportadora', op.transportadora],
                  ['Motorista', op.motoristaCarta ? ` · carta ` : op.motorista],
                  ['Carga declarada', `${op.combustivel} · ${litros(op.litros)}`],
                  ['Origem', op.origem],
                  ['Destino', op.destino],
                ].map(([l, v]) => (
                  <div key={l}>
                    <div className="text-xs text-muted">{l}</div>
                    <div className="mt-1 text-[13.5px] font-medium">{v}</div>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-line bg-elevated/50 p-3">
                  <div className="text-xs text-muted">Equipamento</div>
                  <div className="mt-1 font-mono text-[13px] font-semibold">{disp?.id ?? '—'}</div>
                </div>
                <div className="rounded-lg border border-line bg-elevated/50 p-3">
                  <div className="text-xs text-muted">Comunicação</div>
                  <div className={clsx('mt-1 text-[13px] font-semibold', op.ultimaComunicacaoMin >= 15 ? 'text-danger' : 'text-ok')}>
                    {op.ultimaComunicacaoMin >= 15 ? `Sem sinal · ${ago(op.ultimaComunicacaoMin)}` : `Online · ${ago(op.ultimaComunicacaoMin)}`}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-elevated/50 p-3">
                  <div className="text-xs text-muted">Postos validados</div>
                  <div className="mt-1 text-[13px] font-semibold tnum">{op.postosValidados} de {op.postosTotal}</div>
                </div>
              </div>

              <div className="mt-5">
                <div className="text-xs text-muted mb-2">Alertas desta viatura</div>
                {alertasViatura.length === 0 ? (
                  <div className="flex items-center gap-2 text-[13px] text-ok"><CheckCircle2 className="size-4" /> Sem alertas abertos.</div>
                ) : (
                  <ul className="space-y-2">
                    {alertasViatura.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-elevated/50 px-3 py-2 text-[13px]">
                        <span><span className="font-semibold">{a.titulo}</span> <span className="text-muted">· {a.detalhe}</span></span>
                        <RiscoBadge risco={a.risco} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <ConciliacaoFiscal key={op.id} operacao={op.id} />

              <div className="mt-6 pt-5 border-t border-line">
                <div className="text-sm font-semibold mb-3">{op.estado === 'em_descarga' ? 'Confirmação de entrega' : 'Decisão do fiscal'}</div>

                {viaQr && (
                  <label className="mb-4 flex items-start gap-2 text-[13px]">
                    <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} className="mt-0.5 size-4" />
                    <span>Confirmo que o veículo à minha frente tem a matrícula <span className="plate !text-[11px] !py-0">{viatura.matricula}</span>.</span>
                  </label>
                )}

                <div className="flex flex-wrap items-end gap-3">
                  {op.estado !== 'em_descarga' && !fixo && (
                    <label className="block">
                      <span className="text-xs text-muted">Posto</span>
                      <select value={postoSel} onChange={(e) => setPosto(e.target.value)} className={campo}>
                        {postosAtivos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
                      </select>
                    </label>
                  )}
                  <label className="block flex-1 min-w-[200px]">
                    <span className="text-xs text-muted">Observações</span>
                    <input value={obs} onChange={(e) => setObs(e.target.value)} className={campo} />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {op.estado === 'em_descarga' ? (
                    <button className="btn btn-primary !py-3" disabled={aEnviar || bloqueadoQr} onClick={() => void entregar()}>
                      <PackageCheck className="size-4" /> Confirmar entrega e encerrar
                    </button>
                  ) : (
                    <>
                      <button className="btn btn-primary !py-3" disabled={aEnviar || bloqueadoQr || op.estado !== 'em_fiscalizacao'} onClick={() => void registar('Continuação autorizada', 'aprovada', 'ok')}>
                        <ShieldCheck className="size-4" /> Autorizar continuação
                      </button>
                      <button className="btn !py-3" disabled={aEnviar || bloqueadoQr} onClick={() => void registar('Retida para inspecção', 'retida', 'danger')}>
                        <OctagonX className="size-4" /> Reter para inspecção
                      </button>
                    </>
                  )}
                </div>
                {op.estado !== 'em_fiscalizacao' && op.estado !== 'em_descarga' && (
                  <p className="mt-3 text-xs text-warn">O camião não está retido num posto, por isso a autorização está bloqueada. Só é aceite quando o camião para e lê a etiqueta do posto.</p>
                )}
                {erro}
                <p className="mt-3 text-xs text-muted">A decisão é gravada com o utilizador autenticado, o posto e a hora, e não pode ser alterada.</p>
                {op.estado !== 'em_descarga' && <ChecklistInspecao key={op.id} operacao={op.id} />}
              </div>
            </Section>
          )}
        </div>

        <Section title="Registos desta sessão" subtitle="Decisões tomadas aqui" bodyClassName="p-0 mt-3">
          <ul>
            {registos.length === 0 && <li className="px-5 py-6 text-[13px] text-muted">Ainda sem registos.</li>}
            {registos.map((r) => (
              <li key={r.id + r.hora} className="px-5 py-3 border-t border-line/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="plate !text-[11px] !py-0">{r.matricula}</span>
                  <Tag tom={r.tom}>{r.decisao}</Tag>
                </div>
                <div className="mt-1.5 text-[11.5px] text-muted font-mono">{r.id} · {r.posto} · {r.hora}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}