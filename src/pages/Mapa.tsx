import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Play, RotateCcw, Square } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes, postos } from '@/data/mock'

interface FeedItem {
  id: number
  hora: string
  texto: string
  tom: 'ok' | 'warn' | 'danger'
}

const MOVEM = new Set(['em_transito', 'com_anomalia', 'autorizada'])
const inicial = (): Record<string, number> => Object.fromEntries(operacoes.map((o) => [o.id, o.progresso]))
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const TOM = { ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' }

const LEGENDA = [
  { cor: '#16a34a', nome: 'Risco baixo' },
  { cor: '#d97706', nome: 'Moderado' },
  { cor: '#ea580c', nome: 'Elevado' },
  { cor: '#dc2626', nome: 'Crítico' },
]

export default function Mapa() {
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [simular, setSimular] = useState(false)
  const [mostrarPostos, setMostrarPostos] = useState(true)
  const [progresso, setProgresso] = useState<Record<string, number>>(inicial)
  const [feed, setFeed] = useState<FeedItem[]>([])
  const progRef = useRef<Record<string, number>>(inicial())
  const idRef = useRef(0)

  useEffect(() => {
    if (!simular) return
    const t = setInterval(() => {
      const atual = progRef.current
      const next = { ...atual }
      const novos: FeedItem[] = []
      for (const o of operacoes) {
        if (!MOVEM.has(o.estado)) continue
        const antes = atual[o.id]
        const depois = Math.min(antes + 0.7, 99)
        next[o.id] = depois
        if (Math.floor(depois / 25) > Math.floor(antes / 25) && depois < 99) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: `${o.matricula} passou num ponto de controlo e foi validada.`, tom: 'ok' })
        }
        if (o.id === 'OP-2026-0413' && antes < 75 && depois >= 75) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: 'Abertura não prevista do compartimento 2 em LD-18-90-FD.', tom: 'danger' })
        }
        if (o.id === 'OP-2026-0418' && antes < 40 && depois >= 40) {
          novos.push({ id: ++idRef.current, hora: agora(), texto: 'Desvio de 2,8 km do corredor autorizado em LD-52-48-JB.', tom: 'warn' })
        }
      }
      progRef.current = next
      setProgresso(next)
      if (novos.length) setFeed((f) => [...novos, ...f].slice(0, 8))
    }, 1000)
    return () => clearInterval(t)
  }, [simular])

  const repor = () => {
    setSimular(false)
    progRef.current = inicial()
    setProgresso(inicial())
    setFeed([])
  }

  return (
    <>
      <PageHeader
        title="Mapa operacional"
        subtitle="Viaturas em circulação, percursos autorizados e postos de controlo."
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="card overflow-hidden relative h-[calc(100vh-230px)] min-h-[560px]">
          <OperationsMap
            items={operacoes}
            progresso={progresso}
            selectedId={selecionado}
            onSelect={setSelecionado}
            postos={mostrarPostos ? postos : []}
          />

          <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center gap-2 pointer-events-none">
            <button className={clsx('btn pointer-events-auto', simular && '!border-brand !text-brand')} onClick={() => setSimular((s) => !s)}>
              {simular ? <Square className="size-4" /> : <Play className="size-4" />}
              {simular ? 'Parar simulação' : 'Iniciar simulação'}
            </button>
            <button className="btn pointer-events-auto" onClick={repor}>
              <RotateCcw className="size-4" /> Repor
            </button>
            <button className="btn pointer-events-auto" onClick={() => setMostrarPostos((v) => !v)}>
              {mostrarPostos ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              Postos
            </button>
          </div>

          <div className="absolute bottom-3 left-3 z-10 card !rounded-lg px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
            {LEGENDA.map((l) => (
              <span key={l.nome} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full" style={{ background: l.cor }} /> {l.nome}
              </span>
            ))}
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-muted" /> Percurso autorizado
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4 xl:h-[calc(100vh-230px)] xl:min-h-[560px]">
          <section className="card flex-1 min-h-0 flex flex-col overflow-hidden">
            <header className="px-5 pt-5 pb-3">
              <h3 className="text-[15px] font-semibold">Viaturas ({operacoes.length})</h3>
              <p className="text-xs text-muted mt-0.5">Seleccione para localizar no mapa</p>
            </header>
            <ul className="flex-1 overflow-y-auto">
              {operacoes.map((o) => (
                <li key={o.id}>
                  <button
                    onClick={() => setSelecionado(o.id)}
                    className={clsx(
                      'w-full text-left px-5 py-3 border-t border-line/70 transition-colors',
                      selecionado === o.id ? 'bg-ink/[0.06]' : 'hover:bg-ink/[0.03]',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="plate text-xs">{o.matricula}</span>
                      <RiscoBadge risco={o.risco} />
                    </div>
                    <div className="mt-2 text-[12.5px] text-muted truncate">
                      {o.origem.replace('Terminal ', '')} → {o.destino.replace('Depósito ', '')}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-line overflow-hidden">
                        <div className="h-full rounded-full bg-brand" style={{ width: `${progresso[o.id] ?? o.progresso}%` }} />
                      </div>
                      <EstadoBadge estado={o.estado} />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="card h-[230px] flex flex-col overflow-hidden">
            <header className="px-5 pt-4 pb-2 flex items-center justify-between">
              <h3 className="text-[15px] font-semibold">Eventos em directo</h3>
              {simular && <span className="badge badge-ok">A simular</span>}
            </header>
            <ul className="flex-1 overflow-y-auto px-5 pb-3 space-y-2.5">
              {feed.length === 0 && (
                <li className="text-[12.5px] text-muted pt-2">Inicie a simulação para ver passagens por postos e anomalias a acontecer.</li>
              )}
              {feed.map((f) => (
                <li key={f.id} className="flex items-start gap-2.5 text-[12.5px]">
                  <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', TOM[f.tom])} />
                  <div>
                    <div className="text-muted font-mono text-[11px]">{f.hora}</div>
                    <div>{f.texto}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  )
}