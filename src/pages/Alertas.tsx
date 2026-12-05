import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import {
  BellRing, CornerUpRight, Cpu, Fuel, LockOpen, MapPinOff, OctagonX, Scale, Send, TriangleAlert, WifiOff,
  type LucideIcon,
} from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import KpiCard from '@/components/ui/KpiCard'
import { RiscoBadge } from '@/components/ui/Badges'
import { alertas } from '@/data/mock'
import { ago } from '@/lib/format'
import { carregarDados, useDados } from '@/lib/dados'
import { alertaAcao } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

const ICONES: Record<string, LucideIcon> = {
  desvio_percurso: CornerUpRight,
  abertura_nao_autorizada: LockOpen,
  alteracao_peso: Scale,
  perda_comunicacao: WifiOff,
  posto_sem_validacao: MapPinOff,
  hardware_inconsistente: Cpu,
  viatura_nao_registada: TriangleAlert,
  diferenca_entrega: Fuel,
}

const ESTADO: Record<string, { label: string; cls: string }> = {
  nova: { label: 'Nova', cls: 'badge-info' },
  em_analise: { label: 'Em análise', cls: 'badge-warn' },
  encaminhada: { label: 'Encaminhada', cls: 'badge-neutral' },
  fechada: { label: 'Fechada', cls: 'badge-ok' },
}
const DESTINOS: Record<string, string> = { central: 'Central de operações', policia: 'Polícia Nacional', transportadora: 'Transportadora' }
const CONCLUSOES: Record<string, string> = { confirmado: 'Irregularidade confirmada', falso_alarme: 'Falso alarme', sem_irregularidade: 'Verificado, sem irregularidade' }
const ROTULO_ACAO: Record<string, string> = { assumir: 'Assumiu', encaminhar: 'Encaminhou', fechar: 'Fechou' }

interface Extra { assumido_por: string | null; assumido_nome: string | null }
interface Hist { id: number; alerta_id: string; acao: string; detalhe: string | null; nota: string | null; por_nome: string | null; criado_em: string }
type Aberto = { id: string; modo: 'encaminhar' | 'fechar' } | null

const campo = 'rounded-lg border border-line bg-elevated px-3 py-2 text-[13px]'
const quando = (s: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

export default function Alertas() {
  const versao = useDados()
  const { user } = useAuth()
  const fiscal = user?.perfil === 'fiscal'
  const lista = alertas
  const [erro, setErro] = useState('')
  const [filtro, setFiltro] = useState('todos')
  const [eu, setEu] = useState('')
  const [extra, setExtra] = useState<Record<string, Extra>>({})
  const [hist, setHist] = useState<Record<string, Hist[]>>({})
  const [verHist, setVerHist] = useState<string | null>(null)
  const [aberto, setAberto] = useState<Aberto>(null)
  const [det, setDet] = useState('')
  const [nota, setNota] = useState('')
  const [a, setA] = useState(false)
  const [n, setN] = useState(0)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setEu(data.session?.user.id ?? ''))
  }, [])

  useEffect(() => {
    let vivo = true
    void supabase.from('alertas').select('id, assumido_por, assumido_nome').then(({ data }) => {
      if (!vivo) return
      const m: Record<string, Extra> = {}
      for (const r of (data ?? []) as (Extra & { id: string })[]) m[r.id] = { assumido_por: r.assumido_por, assumido_nome: r.assumido_nome }
      setExtra(m)
    })
    void supabase.from('alerta_historico').select('id, alerta_id, acao, detalhe, nota, por_nome, criado_em').order('criado_em').then(({ data }) => {
      if (!vivo) return
      const m: Record<string, Hist[]> = {}
      for (const h of (data ?? []) as Hist[]) (m[h.alerta_id] ??= []).push(h)
      setHist(m)
    })
    return () => { vivo = false }
  }, [versao, n])

  const executar = async (id: string, acao: 'assumir' | 'encaminhar' | 'fechar', detalhe = '', texto = '') => {
    setErro('')
    setA(true)
    const r = await alertaAcao(id, acao, detalhe, texto)
    setA(false)
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível actualizar o alerta.'); return }
    setAberto(null); setDet(''); setNota('')
    setN((x) => x + 1)
    await carregarDados(true)
  }

  const abrir = (id: string, modo: 'encaminhar' | 'fechar') => { setAberto({ id, modo }); setDet(''); setNota(''); setErro('') }

  const FILTROS = [
    { id: 'todos', label: 'Todos' },
    { id: 'critico', label: 'Crítico' },
    { id: 'elevado', label: 'Elevado' },
    { id: 'moderado', label: 'Moderado' },
    ...(fiscal ? [{ id: 'por_assumir', label: 'Por assumir' }, { id: 'meus', label: 'Os meus' }] : []),
  ]

  const visiveis = lista.filter((x) => {
    if (filtro === 'todos') return true
    if (filtro === 'por_assumir') return x.estado === 'nova'
    if (filtro === 'meus') return extra[x.id]?.assumido_por === eu && eu !== ''
    return x.risco === filtro
  })

  return (
    <>
      <PageHeader
        title="Alertas e ocorrências"
        subtitle="Anomalias detectadas pelo motor de conciliação. O sistema identifica irregularidades. A verificação e a decisão cabem ao fiscal e às autoridades."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-4">
        <KpiCard label="Total de alertas" value={lista.length} icon={BellRing} tone="info" />
        <KpiCard label="Críticos" value={lista.filter((x) => x.risco === 'critico').length} icon={OctagonX} tone="danger" />
        <KpiCard label="Em análise" value={lista.filter((x) => x.estado === 'em_analise').length} icon={TriangleAlert} tone="warn" />
        <KpiCard label="Encaminhados" value={lista.filter((x) => x.estado === 'encaminhada').length} icon={Send} tone="ok" />
      </div>

      <div className="flex flex-wrap gap-1.5 mb-4">
        {FILTROS.map((x) => (
          <button
            key={x.id}
            onClick={() => setFiltro(x.id)}
            className={clsx(
              'rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors',
              filtro === x.id ? 'bg-brand/15 border-brand/40 text-brand' : 'border-line text-muted hover:text-ink hover:bg-ink/[0.04]',
            )}
          >
            {x.label}
          </button>
        ))}
      </div>

      {erro && <div className="mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
      <div className="space-y-3">
        {visiveis.map((al) => {
          const Icon = ICONES[al.tipo] ?? BellRing
          const e = ESTADO[al.estado] ?? { label: al.estado, cls: 'badge-neutral' }
          const x = extra[al.id]
          const meu = fiscal && x?.assumido_por === eu && eu !== ''
          const h = hist[al.id] ?? []
          const form = aberto?.id === al.id ? aberto.modo : null
          return (
            <article key={al.id} className="card card-hover p-5">
              <div className="flex flex-col gap-4 md:flex-row md:items-center">
                <div className="size-11 shrink-0 rounded-xl bg-elevated border border-line grid place-items-center text-brand">
                  <Icon className="size-5" strokeWidth={1.8} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14.5px] font-semibold">{al.titulo}</h3>
                    <RiscoBadge risco={al.risco} />
                    <span className={`badge ${e.cls}`}>{e.label}</span>
                  </div>
                  <p className="mt-1 text-[13px] text-muted">{al.detalhe}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted">
                    <span className="plate !text-[11px] !py-0">{al.matricula}</span>
                    <span>{ago(al.minutosAtras)}</span>
                    <span className="font-mono">{al.id}</span>
                    {al.operacaoId && <Link to={`/operacoes/${al.operacaoId}`} className="text-brand font-semibold hover:underline">Ver operação</Link>}
                    {x?.assumido_nome && <span>Em análise por <span className="text-ink font-medium">{x.assumido_nome}</span></span>}
                    {h.length > 0 && (
                      <button className="text-brand font-semibold hover:underline" onClick={() => setVerHist(verHist === al.id ? null : al.id)}>
                        {verHist === al.id ? 'Esconder histórico' : `Histórico (${h.length})`}
                      </button>
                    )}
                  </div>
                </div>
                {fiscal && (
                  <div className="flex gap-2 md:shrink-0">
                    {al.estado === 'nova' && <button className="btn btn-primary" disabled={a} onClick={() => void executar(al.id, 'assumir')}>Assumir análise</button>}
                    {al.estado === 'em_analise' && meu && (
                      <>
                        <button className="btn" onClick={() => abrir(al.id, 'fechar')}>Fechar</button>
                        <button className="btn btn-primary" onClick={() => abrir(al.id, 'encaminhar')}><Send className="size-4" /> Encaminhar</button>
                      </>
                    )}
                  </div>
                )}
              </div>

              {form && (
                <div className="mt-4 pt-4 border-t border-line grid gap-3 sm:grid-cols-[220px_1fr_auto] items-end">
                  <label className="block">
                    <span className="text-xs text-muted">{form === 'encaminhar' ? 'Encaminhar para *' : 'Conclusão *'}</span>
                    <select className={campo + ' mt-1 w-full'} value={det} onChange={(ev) => setDet(ev.target.value)}>
                      <option value="">Seleccionar…</option>
                      {Object.entries(form === 'encaminhar' ? DESTINOS : CONCLUSOES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs text-muted">Nota obrigatória *</span>
                    <input className={campo + ' mt-1 w-full'} value={nota} onChange={(ev) => setNota(ev.target.value)} placeholder="O que verificou e porquê" />
                  </label>
                  <div className="flex gap-2">
                    <button className="btn btn-primary" disabled={a || !det || !nota.trim()} onClick={() => void executar(al.id, form, det, nota)}>Confirmar</button>
                    <button className="btn" onClick={() => setAberto(null)}>Cancelar</button>
                  </div>
                </div>
              )}

              {verHist === al.id && (
                <ul className="mt-4 pt-4 border-t border-line space-y-2 text-[12.5px]">
                  {h.map((r) => (
                    <li key={r.id}>
                      <span className="text-muted">{quando(r.criado_em)} · </span>
                      <span className="font-medium">{r.por_nome ?? '—'}</span> {ROTULO_ACAO[r.acao] ?? r.acao}
                      {r.detalhe ? ` (${DESTINOS[r.detalhe] ?? CONCLUSOES[r.detalhe] ?? r.detalhe})` : ''}
                      {r.nota ? <span className="text-muted"> — {r.nota}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
        {visiveis.length === 0 && <div className="card p-10 text-center text-muted">Sem alertas para este filtro. O fiscal só vê os alertas do posto em que registou entrada.</div>}
      </div>
    </>
  )
}