import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Camera, Fuel, MapPin, OctagonX, ScanLine, ShieldCheck, TriangleAlert, Wifi, WifiOff } from 'lucide-react'
import clsx from 'clsx'
import Tag from '@/components/ui/Tag'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe, viaturas } from '@/data/cadastros'
import { ago, litros } from '@/lib/format'
import { PERFIS, useAuth } from '@/lib/auth'

interface Item {
  id: string
  hora: string
  tipo: string
  matricula: string
  detalhe: string
  estado: 'sincronizado' | 'pendente'
}

type Aba = 'ler' | 'carga' | 'postos' | 'ocorrencia'

const CHAVE = 'v360_fila'
const carregar = (): Item[] => {
  try {
    const s = localStorage.getItem(CHAVE)
    return s ? (JSON.parse(s) as Item[]) : []
  } catch {
    return []
  }
}
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const norm = (s: string) => s.trim().toUpperCase()

const ABAS: { id: Aba; label: string; icon: typeof ScanLine }[] = [
  { id: 'ler', label: 'Ler matrícula', icon: ScanLine },
  { id: 'carga', label: 'Verificar carga', icon: Fuel },
  { id: 'postos', label: 'Postos', icon: MapPin },
  { id: 'ocorrencia', label: 'Ocorrência', icon: TriangleAlert },
]

const AMOSTRAS = ['LD-41-27-AC', 'LD-18-90-FD', 'LD-09-61-RT', 'LD-77-12-ZZ']

export default function FiscalMovel() {
  const { user } = useAuth()
  const inicio = user ? PERFIS[user.perfil].inicio : '/'

  const [aba, setAba] = useState<Aba>('ler')
  const [entrada, setEntrada] = useState('')
  const [consulta, setConsulta] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [posto, setPosto] = useState(postos[0].codigo)
  const [foto, setFoto] = useState<string | null>(null)
  const [fila, setFila] = useState<Item[]>(carregar)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [forcarOffline, setForcarOffline] = useState(false)
  const [ultimaSync, setUltimaSync] = useState(agora)
  const [aviso, setAviso] = useState<string | null>(null)
  const [tipoOc, setTipoOc] = useState('Passagem sem validação')
  const [matOc, setMatOc] = useState('')
  const [obsOc, setObsOc] = useState('')
  const inputFoto = useRef<HTMLInputElement>(null)

  const estaOnline = online && !forcarOffline
  const pendentes = fila.filter((f) => f.estado === 'pendente').length

  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(fila))
    } catch {
      /* ignorar */
    }
  }, [fila])

  useEffect(() => {
    if (!estaOnline || pendentes === 0) return
    const t = setTimeout(() => {
      setFila((f) => f.map((x) => ({ ...x, estado: 'sincronizado' as const })))
      setUltimaSync(agora())
      setAviso(`${pendentes} registo(s) sincronizado(s) com o servidor.`)
    }, 1500)
    return () => clearTimeout(t)
  }, [estaOnline, pendentes])

  useEffect(() => {
    if (!aviso) return
    const t = setTimeout(() => setAviso(null), 4000)
    return () => clearTimeout(t)
  }, [aviso])

  const consultar = (m: string) => {
    setEntrada(m)
    setConsulta(norm(m))
    setPin('')
  }

  const aoFoto = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) setFoto(URL.createObjectURL(f))
  }

  const registar = (tipo: string, matricula: string, detalhe: string) => {
    const item: Item = {
      id: `RF-${Date.now().toString().slice(-6)}`,
      hora: agora(),
      tipo,
      matricula,
      detalhe,
      estado: estaOnline ? 'sincronizado' : 'pendente',
    }
    setFila((f) => [item, ...f])
    setAviso(estaOnline ? 'Registo enviado ao servidor.' : 'Guardado no dispositivo. Será sincronizado quando houver ligação.')
    setPin('')
  }

  const viatura = consulta ? viaturas.find((v) => v.matricula === consulta) : undefined
  const op = consulta ? operacoes.find((o) => o.matricula === consulta && o.estado !== 'concluida') : undefined
  const disp = consulta ? dispositivoDe(consulta) : undefined
  const alertasV = consulta ? alertas.filter((a) => a.matricula === consulta) : []
  const decidir = (tipo: string) => consulta && registar(tipo + (estaOnline ? '' : ' (pendente de confirmação central)'), consulta, `${posto}`)

  const Registos = () => (
    <section className="mt-6">
      <h3 className="text-sm font-semibold mb-2">Registos recentes</h3>
      <ul className="space-y-2">
        {fila.length === 0 && <li className="text-[13px] text-muted">Ainda sem registos neste dispositivo.</li>}
        {fila.slice(0, 5).map((r) => (
          <li key={r.id} className="card p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="plate !text-[11px] !py-0">{r.matricula}</span>
              <Tag tom={r.estado === 'pendente' ? 'warn' : 'ok'}>{r.estado === 'pendente' ? 'Por sincronizar' : 'Sincronizado'}</Tag>
            </div>
            <div className="mt-1.5 text-[13px] font-medium">{r.tipo}</div>
            <div className="text-[11.5px] text-muted font-mono">{r.id} · {r.detalhe} · {r.hora}</div>
          </li>
        ))}
      </ul>
    </section>
  )

  return (
    <div className="min-h-screen bg-canvas">
      <div className="max-w-md mx-auto min-h-screen flex flex-col border-x border-line/60">
        <header className="sticky top-0 z-20 bg-canvas/95 backdrop-blur border-b border-line px-4 py-3">
          <div className="flex items-center gap-3">
            <Link to={inicio} className="text-muted hover:text-ink" aria-label="Sair da vista móvel"><ArrowLeft className="size-5" /></Link>
            <div className="leading-tight">
              <div className="font-bold text-[15px]">VICTORIA<span className="text-brand">360</span> Fiscal</div>
              <div className="text-[11px] text-muted">{user?.nome} · {user?.entidade}</div>
            </div>
            <button
              onClick={() => setForcarOffline((v) => !v)}
              className={clsx('ml-auto badge cursor-pointer', estaOnline ? 'badge-ok' : 'badge-warn')}
              title="Tocar para simular perda de ligação"
            >
              {estaOnline ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {estaOnline ? 'Online' : 'Offline'}
            </button>
          </div>
          {!estaOnline && (
            <div className="mt-3 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-xs text-warn">
              Sem ligação. As consultas usam dados da última sincronização ({ultimaSync}) e não são confirmação em tempo real. As autorizações ficam pendentes
              de confirmação central.{pendentes > 0 && ` ${pendentes} registo(s) por sincronizar.`}
            </div>
          )}
          {aviso && <div className="mt-3 rounded-lg border border-ok/40 bg-ok/10 px-3 py-2 text-xs text-ok">{aviso}</div>}
        </header>

        <main className="flex-1 px-4 py-5 pb-28">
          {aba === 'ler' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (entrada.trim()) consultar(entrada)
                }}
              >
                <label className="text-xs font-medium text-muted">Matrícula da viatura</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={entrada}
                    onChange={(e) => setEntrada(e.target.value)}
                    placeholder="LD-00-00-AA"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-3.5 py-3.5 font-mono text-lg tracking-widest uppercase outline-none focus:border-brand"
                  />
                  <button type="button" className="btn !px-3.5" onClick={() => inputFoto.current?.click()} aria-label="Fotografar">
                    <Camera className="size-5" />
                  </button>
                </div>
                <input ref={inputFoto} type="file" accept="image/*" capture="environment" className="hidden" onChange={aoFoto} />
                <button className="btn btn-primary w-full mt-3 !py-3.5 !text-[15px]" type="submit">Consultar</button>
              </form>

              <div className="mt-3 flex flex-wrap gap-2">
                {AMOSTRAS.map((m) => (
                  <button key={m} onClick={() => consultar(m)} className="btn !py-1.5 !px-2.5 font-mono text-xs">{m}</button>
                ))}
              </div>
              <p className="mt-2 text-[11.5px] text-muted">Nesta versão, a matrícula é introduzida manualmente. A fotografia fica como evidência.</p>

              {foto && (
                <div className="mt-4">
                  <div className="text-xs text-muted mb-1.5">Evidência fotográfica</div>
                  <img src={foto} alt="Evidência" className="w-full rounded-lg border border-line max-h-48 object-cover" />
                </div>
              )}

              {consulta && !viatura && (
                <section className="mt-5 card border-danger/50 p-4">
                  <div className="flex items-center gap-2 font-bold text-danger"><OctagonX className="size-5" /> VIATURA NÃO REGISTADA — TRANSPORTE NÃO CONFIRMADO.</div>
                  <div className="mt-1.5 text-sm font-semibold text-warn">EQUIPAMENTO DE MONITORIZAÇÃO NÃO IDENTIFICADO.</div>
                  <p className="mt-2 text-xs text-muted">Indicador de risco que justifica verificação. Não constitui, isoladamente, prova de contrabando.</p>
                  <button
                    className="btn btn-primary w-full mt-4"
                    onClick={() => registar('Ocorrência aberta — viatura não registada', consulta, `${posto}`)}
                  >
                    Abrir ocorrência
                  </button>
                </section>
              )}

              {consulta && viatura && !op && (
                <section className="mt-5 card border-warn/50 p-4">
                  <div className="flex items-center gap-2 font-bold text-warn"><TriangleAlert className="size-5" /> OPERAÇÃO NÃO CONFIRMADA</div>
                  <p className="mt-2 text-[13px] text-muted">
                    {viatura.marca} {viatura.modelo} · {viatura.transportadora}. Registada, mas sem operação válida associada à carga.
                  </p>
                  <button
                    className="btn btn-primary w-full mt-4"
                    onClick={() => registar('Ocorrência aberta — operação não confirmada', consulta, `${posto}`)}
                  >
                    Abrir ocorrência
                  </button>
                </section>
              )}

              {consulta && viatura && op && (
                <section className="mt-5 card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="plate">{op.matricula}</span>
                    <RiscoBadge risco={op.risco} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[13px]">
                    <span className="text-muted">Estado</span><EstadoBadge estado={op.estado} />
                  </div>
                  {[
                    ['Transportadora', op.transportadora],
                    ['Motorista', op.motorista],
                    ['Carga', `${op.combustivel} · ${litros(op.litros)}`],
                    ['Equipamento', disp ? `${disp.id} · ${ago(disp.ultimaComunicacaoMin)}` : '—'],
                    ['Postos validados', `${op.postosValidados} de ${op.postosTotal}`],
                  ].map(([l, v]) => (
                    <div key={l} className="mt-2.5 flex items-start justify-between gap-4 text-[13px]">
                      <span className="text-muted shrink-0">{l}</span>
                      <span className="font-medium text-right">{v}</span>
                    </div>
                  ))}
                  {alertasV.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-line space-y-2">
                      {alertasV.map((a) => (
                        <div key={a.id} className="text-xs flex items-center justify-between gap-3">
                          <span>{a.titulo}</span><RiscoBadge risco={a.risco} />
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-5 pt-4 border-t border-line">
                    <label className="text-xs text-muted">Posto</label>
                    <select
                      value={posto}
                      onChange={(e) => setPosto(e.target.value)}
                      className="mt-1 mb-3 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand"
                    >
                      {postos.filter((p) => p.estado === 'ativo').map((p) => (
                        <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>
                      ))}
                    </select>
                    <label className="text-xs text-muted">PIN do fiscal</label>
                    <input
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      type="password"
                      inputMode="numeric"
                      placeholder="••••"
                      className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-3 text-center font-mono text-lg tracking-[0.5em] outline-none focus:border-brand"
                    />
                    <div className="mt-3 grid gap-2">
                      <button className="btn btn-primary !py-3.5" disabled={pin.length !== 4} onClick={() => decidir('Continuação autorizada')}>
                        <ShieldCheck className="size-5" /> Autorizar continuação
                      </button>
                      <button className="btn !py-3.5" disabled={pin.length !== 4} onClick={() => decidir('Retida para inspecção')}>
                        <OctagonX className="size-5" /> Reter para inspecção
                      </button>
                    </div>
                  </div>
                </section>
              )}
              <Registos />
            </>
          )}

          {aba === 'carga' && (
            <>
              <h2 className="text-lg font-bold">Verificar carga</h2>
              {!consulta || !op ? (
                <p className="mt-3 text-[13px] text-muted">Leia primeiro uma matrícula com operação associada, no separador Ler matrícula.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="card p-4">
                    <div className="text-xs text-muted">Manifesto digital</div>
                    <div className="font-mono font-semibold">MAN-{op.id}</div>
                    <div className="mt-3 text-3xl font-bold tnum">{litros(op.litros)}</div>
                    <div className="text-[13px] text-muted">{op.combustivel}</div>
                  </div>
                  <div className="card p-4 text-[13px] space-y-2.5">
                    {[
                      ['Origem', op.origem],
                      ['Destino', op.destino],
                      ['Autorização', 'Válida'],
                      ['Capacidade do tanque', viatura ? litros(viatura.capacidade) : '—'],
                      ['Comunicação do equipamento', disp ? (disp.ultimaComunicacaoMin >= 15 ? 'Sem sinal' : 'Online') : '—'],
                      ['Integridade do equipamento', disp ? { integro: 'Íntegro', suspeito: 'Suspeito', violado: 'Possível manipulação' }[disp.integridade] : '—'],
                    ].map(([l, v]) => (
                      <div key={l} className="flex justify-between gap-4"><span className="text-muted">{l}</span><span className="font-medium text-right">{v}</span></div>
                    ))}
                  </div>
                  <p className="text-xs text-muted">O peso medido não equivale directamente ao volume em litros. A conciliação considera densidade, temperatura e calibração.</p>
                </div>
              )}
            </>
          )}

          {aba === 'postos' && (
            <>
              <h2 className="text-lg font-bold">Postos de controlo</h2>
              <ul className="mt-4 space-y-3">
                {postos.map((p) => (
                  <li key={p.codigo} className="card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold">{p.nome}</div>
                        <div className="text-[11.5px] text-muted font-mono">{p.codigo}</div>
                      </div>
                      <Tag tom={p.estado === 'ativo' ? 'ok' : 'danger'}>{p.estado === 'ativo' ? 'Activo' : 'Indisponível'}</Tag>
                    </div>
                    <div className="mt-3 flex justify-between text-[13px] text-muted">
                      <span>Fiscal: <span className="text-ink font-medium">{p.fiscalDeServico}</span></span>
                      <span className="tnum">{p.fiscalizacoesHoje} hoje</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {aba === 'ocorrencia' && (
            <>
              <h2 className="text-lg font-bold">Registar ocorrência</h2>
              <form
                className="mt-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!matOc.trim()) return
                  registar(`Ocorrência: ${tipoOc}`, norm(matOc), obsOc.trim() || 'Sem observações')
                  setMatOc('')
                  setObsOc('')
                }}
              >
                <label className="block">
                  <span className="text-xs text-muted">Tipo</span>
                  <select value={tipoOc} onChange={(e) => setTipoOc(e.target.value)} className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-3 text-[13px] outline-none focus:border-brand">
                    {['Passagem sem validação', 'Viatura não registada', 'Documentação irregular', 'Selo violado', 'Comportamento suspeito', 'Outra'].map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Matrícula</span>
                  <input value={matOc} onChange={(e) => setMatOc(e.target.value)} placeholder="LD-00-00-AA" className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-3 font-mono tracking-widest uppercase outline-none focus:border-brand" />
                </label>
                <label className="block">
                  <span className="text-xs text-muted">Observações</span>
                  <textarea value={obsOc} onChange={(e) => setObsOc(e.target.value)} rows={4} className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-3 text-[13px] outline-none focus:border-brand" />
                </label>
                <button type="button" className="btn w-full !py-3" onClick={() => inputFoto.current?.click()}>
                  <Camera className="size-4" /> {foto ? 'Fotografia anexada' : 'Anexar fotografia'}
                </button>
                <button type="submit" className="btn btn-primary w-full !py-3.5">Registar ocorrência</button>
              </form>
              <Registos />
            </>
          )}
        </main>

        <nav className="fixed bottom-0 inset-x-0 z-30">
          <div className="max-w-md mx-auto grid grid-cols-4 bg-surface border-t border-line">
            {ABAS.map((a) => (
              <button
                key={a.id}
                onClick={() => setAba(a.id)}
                className={clsx('flex flex-col items-center gap-1 py-3 text-[11px] font-semibold transition-colors', aba === a.id ? 'text-brand' : 'text-muted')}
              >
                <a.icon className="size-5" strokeWidth={1.8} />
                {a.label}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}