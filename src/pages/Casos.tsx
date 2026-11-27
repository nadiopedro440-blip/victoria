import { useState } from 'react'
import { ChevronLeft, ChevronRight, Siren, Timer } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Modal from '@/components/ui/Modal'
import Tag from '@/components/ui/Tag'
import { RiscoBadge } from '@/components/ui/Badges'
import { alertas } from '@/data/mock'
import { fiscais } from '@/data/cadastros'
import type { Alerta, Risco } from '@/types'

type Col = 'novo' | 'analise' | 'encaminhado' | 'resolvido'
interface Caso { id: string; alerta: Alerta; col: Col; resp: string; escalado: boolean; notas: string[] }

const SLA: Record<Risco, number> = { critico: 30, elevado: 120, moderado: 480, baixo: 1440 }
const COLS: { id: Col; label: string }[] = [
  { id: 'novo', label: 'Novos' },
  { id: 'analise', label: 'Em análise' },
  { id: 'encaminhado', label: 'Encaminhados' },
  { id: 'resolvido', label: 'Resolvidos' },
]
const ORDEM: Col[] = ['novo', 'analise', 'encaminhado', 'resolvido']
const RESPONSAVEIS = ['Central de monitorização', ...fiscais.map((f) => f.nome)]

const colInicial = (a: Alerta): Col => (a.estado === 'nova' ? 'novo' : a.estado === 'em_analise' ? 'analise' : 'encaminhado')
const dur = (m: number) => {
  const a = Math.abs(Math.round(m))
  return a >= 60 ? `${Math.floor(a / 60)} h ${String(a % 60).padStart(2, '0')} min` : `${a} min`
}

export default function Casos() {
  const [casos, setCasos] = useState<Caso[]>(() =>
    alertas.map((a) => ({ id: a.id, alerta: a, col: colInicial(a), resp: 'Central de monitorização', escalado: false, notas: [] })),
  )
  const [extra, setExtra] = useState(0)
  const [acelerar, setAcelerar] = useState(false)
  const [aberto, setAberto] = useState<string | null>(null)
  const [nota, setNota] = useState('')

  // acelerar o tempo: 1 segundo real = 1 minuto simulado
  useState(() => {
    return null
  })
  const [tick] = useState(() => ({ id: 0 as unknown as ReturnType<typeof setInterval> | 0 }))
  const ligar = (v: boolean) => {
    setAcelerar(v)
    if (tick.id) clearInterval(tick.id)
    tick.id = v ? setInterval(() => setExtra((e) => e + 1), 1000) : 0
  }

  const restante = (c: Caso) => SLA[c.alerta.risco] - (c.alerta.minutosAtras + extra)
  const vencido = (c: Caso) => c.col !== 'resolvido' && restante(c) < 0
  const escalado = (c: Caso) => c.col !== 'resolvido' && (c.escalado || vencido(c))

  const mover = (id: string, dir: 1 | -1) =>
    setCasos((l) =>
      l.map((c) => {
        if (c.id !== id) return c
        const i = ORDEM.indexOf(c.col) + dir
        return i < 0 || i >= ORDEM.length ? c : { ...c, col: ORDEM[i] }
      }),
    )
  const atualizar = (id: string, patch: Partial<Caso>) => setCasos((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)))

  const sel = casos.find((c) => c.id === aberto)
  const abertos = casos.filter((c) => c.col !== 'resolvido')

  return (
    <>
      <PageHeader
        title="Centro de casos"
        subtitle="Cada alerta tem prazo (SLA) conforme o risco. Quando o prazo vence, o caso é escalado automaticamente à chefia."
        actions={
          <button className={clsx('btn', acelerar && '!border-brand !text-brand')} onClick={() => ligar(!acelerar)}>
            <Timer className="size-4" /> {acelerar ? 'Tempo acelerado (1 s = 1 min)' : 'Acelerar tempo (demo)'}
          </button>
        }
      />

      <StatStrip
        items={[
          { label: 'Casos abertos', value: abertos.length, icon: Timer, tone: 'info' },
          { label: 'SLA vencido', value: casos.filter(vencido).length, icon: Siren, tone: 'danger' },
          { label: 'Escalados', value: casos.filter(escalado).length, icon: Siren, tone: 'warn' },
          { label: 'Resolvidos', value: casos.filter((c) => c.col === 'resolvido').length, icon: Timer, tone: 'ok' },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        {COLS.map((col) => {
          const lista = casos.filter((c) => c.col === col.id)
          return (
            <section key={col.id} className="card p-3 flex flex-col min-h-[260px]">
              <header className="flex items-center justify-between px-2 py-1.5">
                <h3 className="text-[13.5px] font-semibold">{col.label}</h3>
                <span className="text-xs text-muted tnum">{lista.length}</span>
              </header>
              <div className="mt-1 space-y-2.5">
                {lista.length === 0 && <div className="px-2 py-6 text-center text-[12.5px] text-muted">Sem casos.</div>}
                {lista.map((c) => {
                  const r = restante(c)
                  return (
                    <article key={c.id} className="rounded-lg border border-line bg-elevated/50 p-3">
                      <button className="w-full text-left" onClick={() => { setAberto(c.id); setNota('') }}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="plate !text-[11px] !py-0">{c.alerta.matricula}</span>
                          <RiscoBadge risco={c.alerta.risco} />
                        </div>
                        <div className="mt-2 text-[13px] font-semibold leading-snug">{c.alerta.titulo}</div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {c.col === 'resolvido' ? (
                            <Tag tom="ok">Resolvido</Tag>
                          ) : vencido(c) ? (
                            <Tag tom="danger">SLA vencido há {dur(r)}</Tag>
                          ) : (
                            <Tag tom={r < SLA[c.alerta.risco] * 0.25 ? 'warn' : 'ok'}>SLA: {dur(r)}</Tag>
                          )}
                          {escalado(c) && <Tag tom="danger">Escalado à chefia</Tag>}
                        </div>
                        <div className="mt-2 text-[11.5px] text-muted truncate">{c.resp}</div>
                      </button>
                      <div className="mt-2.5 flex justify-between">
                        <button className="btn !p-1.5" disabled={c.col === 'novo'} onClick={() => mover(c.id, -1)} aria-label="Mover para a esquerda"><ChevronLeft className="size-4" /></button>
                        <button className="btn !p-1.5" disabled={c.col === 'resolvido'} onClick={() => mover(c.id, 1)} aria-label="Mover para a direita"><ChevronRight className="size-4" /></button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>

      <Modal
        open={!!sel}
        onClose={() => setAberto(null)}
        title={sel ? `${sel.alerta.titulo} · ${sel.alerta.matricula}` : ''}
        footer={
          sel && (
            <>
              <button className="btn" disabled={escalado(sel) || sel.col === 'resolvido'} onClick={() => atualizar(sel.id, { escalado: true })}>
                <Siren className="size-4" /> Escalar à chefia
              </button>
              <button className="btn btn-primary" onClick={() => setAberto(null)}>Fechar</button>
            </>
          )
        }
      >
        {sel && (
          <div className="space-y-5">
            <p className="text-[13.5px] text-muted">{sel.alerta.detalhe}</p>
            <label className="block">
              <span className="text-xs text-muted">Responsável</span>
              <select
                value={sel.resp}
                onChange={(e) => atualizar(sel.id, { resp: e.target.value })}
                className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand"
              >
                {RESPONSAVEIS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <div>
              <div className="text-xs text-muted mb-2">Notas do caso</div>
              <ul className="space-y-2 mb-3">
                {sel.notas.length === 0 && <li className="text-[13px] text-muted">Sem notas.</li>}
                {sel.notas.map((n, i) => <li key={i} className="rounded-lg border border-line bg-elevated/50 px-3 py-2 text-[13px]">{n}</li>)}
              </ul>
              <div className="flex gap-2">
                <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Escrever nota…" className="flex-1 rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand" />
                <button
                  className="btn"
                  onClick={() => {
                    if (!nota.trim()) return
                    atualizar(sel.id, { notas: [...sel.notas, nota.trim()] })
                    setNota('')
                  }}
                >
                  Adicionar
                </button>
              </div>
            </div>
            <p className="text-[11.5px] text-muted">Prazo para o nível {sel.alerta.risco}: {dur(SLA[sel.alerta.risco])}. A qualificação do caso cabe à autoridade competente.</p>
          </div>
        )}
      </Modal>
    </>
  )
}