import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pause, Play, RotateCcw } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes, postos } from '@/data/mock'
import { rotas } from '@/data/geo'
import { timelineDe } from '@/data/timeline'

const lista = operacoes.filter((o) => rotas[o.id] && o.progresso > 0)
const DOT = { ok: 'bg-ok', info: 'bg-info', warn: 'bg-warn', danger: 'bg-danger' }

export default function Replay() {
  const [sp, setSp] = useSearchParams()
  const op = lista.find((o) => o.id === sp.get('op')) ?? lista[0]
  const max = op.progresso
  const marcos = useMemo(() => {
    const ev = timelineDe(op)
    return ev.map((e, i) => ({ ...e, pos: ev.length > 1 ? (i / (ev.length - 1)) * max : 0 }))
  }, [op, max])

  const [t, setT] = useState(0)
  const [play, setPlay] = useState(false)
  const [vel, setVel] = useState(1)

  useEffect(() => {
    setT(0)
    setPlay(false)
  }, [op.id])

  useEffect(() => {
    if (!play) return
    const id = setInterval(() => setT((x) => Math.min(x + (max / 300) * vel, max)), 100)
    return () => clearInterval(id)
  }, [play, vel, max])

  useEffect(() => {
    if (t >= max) setPlay(false)
  }, [t, max])

  const alcancados = marcos.filter((m) => m.pos <= t + 0.0001)
  const atual = alcancados[alcancados.length - 1]

  return (
    <>
      <PageHeader
        title="Replay de viagem"
        subtitle="Reconstituição forense da operação: o que aconteceu, onde e em que ordem."
        actions={
          <select
            value={op.id}
            onChange={(e) => setSp({ op: e.target.value })}
            className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand"
          >
            {lista.map((o) => <option key={o.id} value={o.id}>{o.matricula} · {o.id}</option>)}
          </select>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <div className="card overflow-hidden h-[440px]">
            <OperationsMap key={op.id} items={[op]} progresso={{ [op.id]: t }} postos={postos} fit />
          </div>

          <div className="card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (t >= max) setT(0)
                  setPlay((p) => !p)
                }}
              >
                {play ? <Pause className="size-4" /> : <Play className="size-4" />} {play ? 'Pausar' : 'Reproduzir'}
              </button>
              <button className="btn" onClick={() => { setT(0); setPlay(false) }}><RotateCcw className="size-4" /> Reiniciar</button>
              <div className="flex gap-1.5">
                {[1, 2, 4].map((v) => (
                  <button key={v} onClick={() => setVel(v)} className={clsx('btn !px-3', vel === v && '!border-brand !text-brand')}>{v}x</button>
                ))}
              </div>
              <div className="ml-auto text-right leading-tight">
                <div className="font-mono text-[15px] font-semibold tnum">{atual?.hora ?? '--:--'}</div>
                <div className="text-[11px] text-muted tnum">{Math.round(t)}% do percurso</div>
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={max}
              step={0.1}
              value={t}
              onChange={(e) => { setPlay(false); setT(Number(e.target.value)) }}
              className="mt-4 w-full accent-brand"
            />
          </div>
        </div>

        <div className="space-y-4">
          <Section title={op.matricula} subtitle={`${op.id} · ${op.transportadora}`} right={<RiscoBadge risco={op.risco} />}>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-muted">Estado actual</span>
              <EstadoBadge estado={op.estado} />
            </div>
            <div className="mt-2 text-[13px] text-muted">{op.origem.replace('Terminal ', '')} → {op.destino.replace('Depósito ', '')}</div>
          </Section>

          <Section title="Eventos" subtitle="Acendem à medida que o replay avança">
            <ol className="relative mt-1 ml-1.5 border-l border-line pl-6 space-y-5">
              {marcos.map((m, i) => {
                const feito = m.pos <= t + 0.0001
                const ultimo = feito && i === alcancados.length - 1
                return (
                  <li key={i} className={clsx('relative transition-opacity', feito ? 'opacity-100' : 'opacity-35')}>
                    <span className={clsx('absolute -left-[31px] top-1 size-2.5 rounded-full ring-4 ring-surface', DOT[m.tom], ultimo && 'scale-125')} />
                    <div className="text-[11px] font-mono text-muted">{m.hora}</div>
                    <div className="text-[13.5px] font-semibold">{m.titulo}</div>
                    <div className="text-xs text-muted mt-0.5">{m.detalhe}</div>
                  </li>
                )
              })}
            </ol>
            <p className="mt-5 pt-3 border-t border-line text-[11.5px] text-muted">
              Demonstração: a posição de cada evento está distribuída ao longo do percurso. No sistema real vem da telemetria, com carimbo de hora e coordenadas.
            </p>
          </Section>
        </div>
      </div>
    </>
  )
}