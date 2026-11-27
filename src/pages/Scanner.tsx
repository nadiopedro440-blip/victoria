import { useState } from 'react'
import { CheckCircle2, Cpu, OctagonX, ScanLine, Search, ShieldCheck, TriangleAlert } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe, viaturas } from '@/data/cadastros'
import { ago, litros } from '@/lib/format'

interface Registo {
  id: string
  hora: string
  matricula: string
  decisao: string
  posto: string
  tom: 'ok' | 'danger' | 'info'
}

const AMOSTRAS = [
  { m: 'LD-41-27-AC', nota: 'Conforme' },
  { m: 'LD-18-90-FD', nota: 'Com anomalia' },
  { m: 'HU-22-14-MN', nota: 'Sem comunicação' },
  { m: 'LD-09-61-RT', nota: 'Sem operação' },
  { m: 'LD-77-12-ZZ', nota: 'Não registada' },
]

const norm = (s: string) => s.trim().toUpperCase()
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())

export default function Scanner() {
  const [entrada, setEntrada] = useState('')
  const [consulta, setConsulta] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [posto, setPosto] = useState(postos[0].codigo)
  const [registos, setRegistos] = useState<Registo[]>([])

  const consultar = (m: string) => {
    setEntrada(m)
    setConsulta(norm(m))
    setPin('')
  }

  const viatura = consulta ? viaturas.find((v) => v.matricula === consulta) : undefined
  const op = consulta ? operacoes.find((o) => o.matricula === consulta && o.estado !== 'concluida') : undefined
  const disp = consulta ? dispositivoDe(consulta) : undefined
  const alertasViatura = consulta ? alertas.filter((a) => a.matricula === consulta) : []

  const registar = (decisao: string, tom: Registo['tom'], exigePin = true) => {
    if (!consulta || (exigePin && pin.length !== 4)) return
    setRegistos((r) => [
      { id: `RF-${Date.now().toString().slice(-6)}`, hora: agora(), matricula: consulta, decisao, posto, tom },
      ...r,
    ])
    setPin('')
  }

  const estado: 'nenhum' | 'nao_registada' | 'sem_operacao' | 'ok' = !consulta
    ? 'nenhum'
    : !viatura
      ? 'nao_registada'
      : !op
        ? 'sem_operacao'
        : 'ok'

  return (
    <>
      <PageHeader
        title="Scanner de matrícula"
        subtitle="Simulação do VICTORIA360 Scanner e da aplicação Fiscal: lê a matrícula, cruza os dados e regista a decisão do fiscal."
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <Section title="Ler matrícula" subtitle="Escreva a matrícula (ou escolha um exemplo)">
            <form
              className="flex flex-wrap gap-3"
              onSubmit={(e) => {
                e.preventDefault()
                if (entrada.trim()) consultar(entrada)
              }}
            >
              <div className="flex items-center gap-3 flex-1 min-w-[260px] rounded-lg border border-line bg-elevated/60 px-4 py-3 focus-within:border-brand">
                <ScanLine className="size-5 text-brand" />
                <input
                  value={entrada}
                  onChange={(e) => setEntrada(e.target.value)}
                  placeholder="LD-00-00-AA"
                  className="bg-transparent outline-none w-full font-mono text-lg tracking-widest uppercase placeholder:text-muted/60"
                />
              </div>
              <button className="btn btn-primary !px-5" type="submit"><Search className="size-4" /> Consultar</button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {AMOSTRAS.map((a) => (
                <button key={a.m} onClick={() => consultar(a.m)} className="btn !py-1.5 !px-2.5">
                  <span className="font-mono text-xs">{a.m}</span>
                  <span className="text-[11px] text-muted font-normal">{a.nota}</span>
                </button>
              ))}
            </div>
          </Section>

          {estado === 'nao_registada' && (
            <section className="card border-danger/50 p-6">
              <div className="flex items-start gap-4">
                <div className="size-12 rounded-xl bg-danger/15 text-danger grid place-items-center shrink-0"><OctagonX className="size-6" /></div>
                <div>
                  <div className="text-lg font-bold text-danger">VIATURA NÃO REGISTADA — TRANSPORTE NÃO CONFIRMADO.</div>
                  <div className="mt-1 text-sm font-semibold text-warn">EQUIPAMENTO DE MONITORIZAÇÃO NÃO IDENTIFICADO.</div>
                  <p className="mt-3 text-[13px] text-muted max-w-xl">
                    Não existe transportadora, operação, autorização nem hardware associados à matrícula <span className="plate !text-[11px] !py-0">{consulta}</span>.
                    A ausência de registo é um indicador de risco e justifica verificação. Não constitui, isoladamente, prova de contrabando.
                  </p>
                  <button className="btn btn-primary mt-5" onClick={() => registar('Ocorrência aberta — viatura não registada', 'danger', false)}>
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
                    A viatura {viatura.marca} {viatura.modelo} ({viatura.transportadora}) está registada, mas não existe uma operação válida associada à carga transportada.
                  </p>
                  <div className="mt-4 flex items-center gap-2 text-xs text-muted">
                    <Cpu className="size-4" />
                    {disp ? `Equipamento ${disp.id} · última comunicação ${ago(disp.ultimaComunicacaoMin)}` : 'Sem equipamento associado'}
                  </div>
                  <button className="btn btn-primary mt-5" onClick={() => registar('Ocorrência aberta — operação não confirmada', 'danger', false)}>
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
                  ['Motorista', op.motorista],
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

              <div className="mt-6 pt-5 border-t border-line">
                <div className="text-sm font-semibold mb-3">Decisão do fiscal</div>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="block">
                    <span className="text-xs text-muted">Posto</span>
                    <select
                      value={posto}
                      onChange={(e) => setPosto(e.target.value)}
                      className="mt-1 block rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand"
                    >
                      {postos.filter((p) => p.estado === 'ativo').map((p) => (
                        <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-muted">PIN do fiscal (4 dígitos)</span>
                    <input
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      type="password"
                      inputMode="numeric"
                      placeholder="••••"
                      className="mt-1 block w-32 rounded-lg border border-line bg-elevated px-3 py-2 text-center font-mono tracking-[0.4em] outline-none focus:border-brand"
                    />
                  </label>
                  <button className="btn btn-primary" disabled={pin.length !== 4} onClick={() => registar('Continuação autorizada', 'ok')}>
                    <ShieldCheck className="size-4" /> Autorizar continuação
                  </button>
                  <button className="btn" disabled={pin.length !== 4} onClick={() => registar('Retida para inspecção', 'danger')}>
                    <OctagonX className="size-4" /> Reter para inspecção
                  </button>
                </div>
                <p className="mt-3 text-xs text-muted">A autorização exige autenticação individual. Nesta demonstração, qualquer PIN de 4 dígitos é aceite.</p>
              </div>
            </Section>
          )}
        </div>

        <Section title="Registos desta sessão" subtitle="Fiscalizações e ocorrências criadas aqui" bodyClassName="p-0 mt-3">
          <ul>
            {registos.length === 0 && <li className="px-5 py-6 text-[13px] text-muted">Ainda sem registos. Consulte uma matrícula e tome uma decisão.</li>}
            {registos.map((r) => (
              <li key={r.id} className="px-5 py-3 border-t border-line/70">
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