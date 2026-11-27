import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerUpRight, DoorClosed, DoorOpen, MapPinOff, Pause, Play, RotateCcw, Scale, WifiOff } from 'lucide-react'
import clsx from 'clsx'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Medidor from '@/components/ui/Medidor'
import OperationsMap from '@/components/map/OperationsMap'
import { RiscoBadge } from '@/components/ui/Badges'
import { operacoes, postos } from '@/data/mock'
import { rotas } from '@/data/geo'
import { dispositivoDe } from '@/data/cadastros'
import { avaliar, SINAIS_BASE, type Nivel, type Sinais } from '@/lib/risco'

interface Ponto { t: string; vel: number; peso: number }
interface Ev { id: number; hora: string; texto: string; tom: 'ok' | 'warn' | 'danger' | 'info' }

const candidatas = operacoes.filter((o) => rotas[o.id] && o.estado !== 'concluida')
const DOT = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', danger: 'bg-danger' }
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const tooltipStyle = {
  background: 'var(--color-elevated)',
  border: '1px solid var(--color-line)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-ink)',
}

export default function Telemetria() {
  const [opId, setOpId] = useState(candidatas[0].id)
  const op = candidatas.find((o) => o.id === opId) ?? candidatas[0]
  const [prog, setProg] = useState(op.progresso)
  const [rodar, setRodar] = useState(true)
  const [sinais, setSinais] = useState<Sinais>(SINAIS_BASE)
  const [serie, setSerie] = useState<Ponto[]>([])
  const [log, setLog] = useState<Ev[]>([])
  const [aberto, setAberto] = useState(false)
  const [semCom, setSemCom] = useState(false)
  const [desviando, setDesviando] = useState(false)
  const [pesoAlt, setPesoAlt] = useState(false)
  const idRef = useRef(0)
  const nivelAnt = useRef<Nivel>('baixo')

  const av = useMemo(() => avaliar(sinais), [sinais])
  const opVivo = useMemo(() => ({ ...op, risco: av.nivel }), [op, av.nivel])
  const disp = dispositivoDe(op.matricula)
  const ultimo = serie[serie.length - 1]

  const ev = (texto: string, tom: Ev['tom']) =>
    setLog((l) => [{ id: ++idRef.current, hora: agora(), texto, tom }, ...l].slice(0, 10))

  useEffect(() => {
    if (!rodar) return
    const t = setInterval(() => {
      setProg((p) => Math.min(p + 0.35, 99))
      setSinais((s) => ({
        ...s,
        semComunicacaoMin: semCom ? s.semComunicacaoMin + 2 : 0,
        desvioKm: desviando ? Math.min(s.desvioKm + 0.7, 6) : Math.max(s.desvioKm - 1.2, 0),
      }))
      if (!semCom) {
        setSerie((sr) => [
          ...sr.slice(-39),
          {
            t: agora(),
            vel: aberto ? 0 : Math.round(54 + Math.random() * 20),
            peso: Math.round((100 - (pesoAlt ? 3.2 : 0) + (Math.random() - 0.5) * 0.3) * 100) / 100,
          },
        ])
      }
    }, 1000)
    return () => clearInterval(t)
  }, [rodar, semCom, desviando, pesoAlt, aberto])

  useEffect(() => {
    if (nivelAnt.current !== av.nivel) {
      ev(`Nível de risco: ${nivelAnt.current} → ${av.nivel}.`, av.nivel === 'baixo' ? 'ok' : av.nivel === 'moderado' ? 'warn' : 'danger')
      nivelAnt.current = av.nivel
    }
  }, [av.nivel])

  const repor = (id: string = opId) => {
    const o = candidatas.find((x) => x.id === id) ?? candidatas[0]
    setOpId(o.id)
    setProg(o.progresso)
    setSinais(SINAIS_BASE)
    setSerie([])
    setLog([])
    setAberto(false)
    setSemCom(false)
    setDesviando(false)
    setPesoAlt(false)
    nivelAnt.current = 'baixo'
  }

  const alternarAbertura = () => {
    if (!aberto) {
      setAberto(true)
      setSinais((s) => ({ ...s, aberturas: s.aberturas + 1 }))
      ev('Sensor magnético: compartimento 2 aberto durante o trânsito.', 'danger')
    } else {
      setAberto(false)
      ev('Compartimento 2 fechado.', 'info')
    }
  }
  const alternarCom = () => {
    const n = !semCom
    setSemCom(n)
    ev(n ? 'Perda de comunicação do equipamento.' : 'Comunicação reposta.', n ? 'danger' : 'ok')
  }
  const alternarDesvio = () => {
    const n = !desviando
    setDesviando(n)
    ev(n ? 'Viatura a afastar-se do corredor autorizado.' : 'Viatura regressou ao corredor.', n ? 'warn' : 'ok')
  }
  const alternarPeso = () => {
    const n = !pesoAlt
    setPesoAlt(n)
    ev(n ? 'Sensor de carga: alteração de peso incompatível com o padrão.' : 'Peso estabilizado.', n ? 'warn' : 'ok')
  }
  const alternarPosto = () => {
    const n = !sinais.postoSemValidacao
    setSinais((s) => ({ ...s, postoSemValidacao: n }))
    ev(n ? 'Posto obrigatório ultrapassado sem validação.' : 'Passagem regularizada pelo fiscal.', n ? 'danger' : 'ok')
  }

  const tiles = [
    { l: 'Velocidade', v: semCom || !ultimo ? '—' : `${ultimo.vel} km/h`, c: '' },
    { l: 'Comunicação', v: semCom ? 'Sem sinal' : 'Online', c: semCom ? 'text-danger' : 'text-ok' },
    { l: 'Compartimento 2', v: aberto ? 'ABERTO' : 'Fechado', c: aberto ? 'text-danger' : 'text-ok' },
    { l: 'Peso (índice)', v: ultimo ? ultimo.peso.toFixed(1).replace('.', ',') : '—', c: pesoAlt ? 'text-warn' : '' },
  ]

  const controlos = [
    { on: aberto, f: alternarAbertura, i: aberto ? DoorClosed : DoorOpen, t: aberto ? 'Fechar compartimento' : 'Abrir compartimento' },
    { on: semCom, f: alternarCom, i: WifiOff, t: semCom ? 'Repor comunicação' : 'Cortar comunicação' },
    { on: desviando, f: alternarDesvio, i: CornerUpRight, t: desviando ? 'Regressar ao percurso' : 'Desviar do percurso' },
    { on: pesoAlt, f: alternarPeso, i: Scale, t: pesoAlt ? 'Estabilizar peso' : 'Alterar peso' },
    { on: sinais.postoSemValidacao, f: alternarPosto, i: MapPinOff, t: sinais.postoSemValidacao ? 'Regularizar posto' : 'Passar posto sem validação' },
  ]

  return (
    <>
      <PageHeader
        title="Telemetria ao vivo"
        subtitle="Gémeo digital do equipamento embarcado. Simula o que o ESP32 enviará e mostra como o motor de risco reage em tempo real."
        actions={
          <>
            <select
              value={opId}
              onChange={(e) => repor(e.target.value)}
              className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand"
            >
              {candidatas.map((o) => <option key={o.id} value={o.id}>{o.matricula} · {o.id}</option>)}
            </select>
            <button className="btn" onClick={() => setRodar((r) => !r)}>
              {rodar ? <Pause className="size-4" /> : <Play className="size-4" />} {rodar ? 'Pausar' : 'Retomar'}
            </button>
            <button className="btn" onClick={() => repor()}><RotateCcw className="size-4" /> Repor</button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            {tiles.map((t) => (
              <div key={t.l} className="card p-4">
                <div className="text-xs text-muted">{t.l}</div>
                <div className={clsx('mt-1.5 text-lg font-bold tnum', t.c)}>{t.v}</div>
              </div>
            ))}
          </div>

          <div className="card overflow-hidden h-[320px]">
            <OperationsMap key={op.id} items={[opVivo]} progresso={{ [op.id]: prog }} postos={postos} fit />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Section title="Velocidade" subtitle="km/h · últimos 40 s">
              <div className="h-[160px] -ml-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" hide />
                    <YAxis domain={[0, 90]} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={34} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="vel" name="km/h" stroke="var(--color-brand)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Section>
            <Section title="Sensor de carga" subtitle="Índice de peso · 100 = referência">
              <div className="h-[160px] -ml-3">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={serie} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" hide />
                    <YAxis domain={[94, 102]} tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={34} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Line type="monotone" dataKey="peso" name="Índice" stroke="var(--color-info)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Section>
          </div>
        </div>

        <div className="space-y-4">
          <Section title="Risco em tempo real" subtitle={disp ? `${disp.id} · firmware v${disp.firmware}` : op.matricula}>
            <Medidor score={av.score} nivel={av.nivel} />
            <div className="mt-2 flex justify-center"><RiscoBadge risco={av.nivel} /></div>
            <p className="mt-3 text-center text-[13px] text-muted">{av.acao}</p>
            <ul className="mt-4 space-y-2.5">
              {av.contribuicoes.filter((c) => c.pontos > 0).length === 0 && (
                <li className="text-[13px] text-muted text-center">Sem sinais de irregularidade.</li>
              )}
              {av.contribuicoes.filter((c) => c.pontos > 0).map((c) => (
                <li key={c.id}>
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium">{c.regra}</span>
                    <span className="font-mono tnum text-muted">+{c.pontos}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-line overflow-hidden">
                    <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(c.pontos / c.max) * 100}%` }} />
                  </div>
                  <div className="mt-1 text-[11.5px] text-muted">{c.explicacao}</div>
                </li>
              ))}
            </ul>
            <p className="mt-4 pt-3 border-t border-line text-[11.5px] text-muted">
              Indica risco e apoia a priorização. Não declara que alguém cometeu um crime. A decisão cabe ao fiscal ou à autoridade.
            </p>
          </Section>

          <Section title="Provocar anomalias" subtitle="Para demonstrar o motor de risco">
            <div className="grid gap-2">
              {controlos.map((c) => (
                <button key={c.t} className={clsx('btn !justify-start', c.on && '!border-brand !text-brand')} onClick={c.f}>
                  <c.i className="size-4" /> {c.t}
                </button>
              ))}
            </div>
          </Section>

          <Section title="Eventos do equipamento" bodyClassName="px-5 pb-4 pt-3">
            <ul className="space-y-2.5">
              {log.length === 0 && <li className="text-[13px] text-muted">Sem eventos. Provoque uma anomalia.</li>}
              {log.map((l) => (
                <li key={l.id} className="flex items-start gap-2.5 text-[12.5px]">
                  <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', DOT[l.tom])} />
                  <div>
                    <div className="font-mono text-[11px] text-muted">{l.hora}</div>
                    <div>{l.texto}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}