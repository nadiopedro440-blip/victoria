import { useEffect, useRef, useState } from 'react'
import { Maximize2, Minimize2, Pause, Play, Repeat } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import OperationsMap from '@/components/map/OperationsMap'
import { RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes, postos } from '@/data/mock'
import { COR_NIVEL } from '@/lib/risco'
import { ago } from '@/lib/format'

interface Ev { id: number; hora: string; texto: string; tom: 'ok' | 'warn' | 'danger' }

const MOVEM = new Set(['em_transito', 'com_anomalia', 'autorizada'])
const inicial = () => Object.fromEntries(operacoes.map((o) => [o.id, o.progresso])) as Record<string, number>
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const TOM = { ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' }
const NIVEIS = ['baixo', 'moderado', 'elevado', 'critico'] as const

function Tile({ label, valor, cls = '' }: { label: string; valor: number | string; cls?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className={clsx('mt-1 text-[34px] leading-none font-bold tnum', cls)} style={{ fontFamily: 'var(--font-display)' }}>{valor}</div>
    </div>
  )
}

export default function Sala() {
  const ref = useRef<HTMLDivElement>(null)
  const [fs, setFs] = useState(false)
  const [rodar, setRodar] = useState(true)
  const [rotar, setRotar] = useState(true)
  const [prog, setProg] = useState(inicial)
  const [sel, setSel] = useState<string | null>(null)
  const [feed, setFeed] = useState<Ev[]>([])
  const [hora, setHora] = useState(agora)
  const progRef = useRef(inicial())
  const idRef = useRef(0)

  useEffect(() => {
    const t = setInterval(() => setHora(agora()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const h = () => setFs(document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  useEffect(() => {
    if (!rodar) return
    const t = setInterval(() => {
      const atual = progRef.current
      const next = { ...atual }
      const novos: Ev[] = []
      for (const o of operacoes) {
        if (!MOVEM.has(o.estado)) continue
        const antes = atual[o.id]
        const depois = Math.min(antes + 0.6, 99)
        next[o.id] = depois
        if (Math.floor(depois / 25) > Math.floor(antes / 25) && depois < 99) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: `${o.matricula} passou num ponto de controlo e foi validada.`, tom: 'ok' })
        }
        if (o.id === 'OP-2026-0413' && antes < 75 && depois >= 75) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: 'Abertura não prevista do compartimento 2 em LD-18-90-FD.', tom: 'danger' })
        }
        if (o.id === 'OP-2026-0418' && antes < 40 && depois >= 40) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: 'Desvio do corredor autorizado em LD-52-48-JB.', tom: 'warn' })
        }
      }
      progRef.current = next
      setProg(next)
      if (novos.length) setFeed((f) => [...novos, ...f].slice(0, 12))
    }, 1000)
    return () => clearInterval(t)
  }, [rodar])

  useEffect(() => {
    if (!rotar) return
    const prioritarias = operacoes.filter((o) => o.risco === 'elevado' || o.risco === 'critico')
    const lista = prioritarias.length ? prioritarias : operacoes
    let i = 0
    setSel(lista[0]?.id ?? null)
    const t = setInterval(() => {
      i += 1
      setSel(lista[i % lista.length].id)
    }, 8000)
    return () => clearInterval(t)
  }, [rotar])

  const alternarFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void ref.current?.requestFullscreen()
  }

  const cont = (r: string) => operacoes.filter((o) => o.risco === r).length
  const total = operacoes.length || 1
  const emCurso = operacoes.filter((o) => o.estado !== 'concluida').length
  const semCom = operacoes.filter((o) => o.ultimaComunicacaoMin >= 15).length
  const prioritarios = alertas.filter((a) => a.risco === 'critico' || a.risco === 'elevado').slice(0, 4)
  const selOp = operacoes.find((o) => o.id === sel)

  return (
    <div ref={ref} className={clsx(fs && 'bg-canvas p-6 overflow-auto h-screen')}>
      <PageHeader
        title="Sala de situação"
        subtitle="Visão de comando para a central de monitorização. A rotação automática foca as viaturas de maior risco."
        actions={
          <>
            <div className="font-mono tnum text-[15px] font-semibold px-2">{hora}</div>
            <button className={clsx('btn', rotar && '!border-brand !text-brand')} onClick={() => setRotar((v) => !v)}>
              <Repeat className="size-4" /> Rotação
            </button>
            <button className="btn" onClick={() => setRodar((v) => !v)}>
              {rodar ? <Pause className="size-4" /> : <Play className="size-4" />} {rodar ? 'Pausar' : 'Retomar'}
            </button>
            <button className="btn btn-primary" onClick={alternarFs}>
              {fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />} {fs ? 'Sair' : 'Ecrã inteiro'}
            </button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          <div className={clsx('card overflow-hidden relative', fs ? 'h-[calc(100vh-200px)]' : 'h-[560px]')}>
            <OperationsMap items={operacoes} progresso={prog} selectedId={sel} onSelect={(id) => { setRotar(false); setSel(id) }} postos={postos} />
          </div>
          {selOp && (
            <div className="card p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              <span className="plate">{selOp.matricula}</span>
              <RiscoBadge risco={selOp.risco} />
              <span className="text-[13px] text-muted">{selOp.transportadora} · {selOp.motorista}</span>
              <span className="text-[13px] text-muted">{selOp.origem.replace('Terminal ', '')} → {selOp.destino.replace('Depósito ', '')}</span>
              <span className="ml-auto text-[13px] font-semibold tnum">{Math.round(prog[selOp.id] ?? selOp.progresso)}%</span>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Tile label="Operações em curso" valor={emCurso} />
            <Tile label="Sem comunicação" valor={semCom} cls={semCom > 0 ? 'text-warn' : ''} />
            <Tile label="Risco elevado / crítico" valor={cont('elevado') + cont('critico')} cls="text-danger" />
            <Tile label="Alertas abertos" valor={alertas.length} />
          </div>

          <div className="card p-4">
            <div className="text-xs text-muted mb-2">Distribuição do risco</div>
            <div className="flex h-3 rounded-full overflow-hidden bg-line">
              {NIVEIS.map((r) => (
                <div key={r} style={{ width: `${(cont(r) / total) * 100}%`, background: COR_NIVEL[r] }} />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-muted">
              {NIVEIS.map((r) => (
                <span key={r} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: COR_NIVEL[r] }} /> {r} <span className="tnum font-semibold text-ink">{cont(r)}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="card p-4">
            <div className="text-sm font-semibold mb-2">Atenção prioritária</div>
            <ul className="space-y-2.5">
              {prioritarios.length === 0 && <li className="text-[13px] text-muted">Sem alertas prioritários.</li>}
              {prioritarios.map((a) => (
                <li key={a.id} className="text-[12.5px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{a.titulo}</span>
                    <RiscoBadge risco={a.risco} />
                  </div>
                  <div className="mt-0.5 text-muted"><span className="font-mono">{a.matricula}</span> · {ago(a.minutosAtras)}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="card p-4">
            <div className="text-sm font-semibold mb-2">Eventos em directo</div>
            <ul className="space-y-2.5 max-h-[220px] overflow-y-auto">
              {feed.length === 0 && <li className="text-[13px] text-muted">A aguardar eventos da simulação.</li>}
              {feed.map((f) => (
                <li key={f.id} className="flex items-start gap-2.5 text-[12.5px]">
                  <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', TOM[f.tom])} />
                  <div>
                    <div className="font-mono text-[11px] text-muted">{f.hora}</div>
                    <div>{f.texto}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}