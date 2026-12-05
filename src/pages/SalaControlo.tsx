import { useCallback, useEffect, useState } from 'react'
import { Lock, LogOut, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import MapaViagem from '@/components/MapaViagem'
import RelatorioViagem from '@/components/RelatorioViagem'
import { supabase } from '@/lib/supabase'
import type { EstadoOperacao, Risco } from '@/types'

interface Op {
  id: string; matricula: string; transportadora: string | null; motorista: string | null
  origem: string; destino: string; estado: string; risco: string; progresso: number
  hw_segundos: number | null; pos: { lat: number; lng: number; vel: number | null; simulado: boolean; em: string } | null
}
interface Al { id: string; titulo: string; detalhe: string | null; matricula: string | null; operacao_id: string | null; risco: string; criado_em: string }
interface Ev { operacao_id: string | null; tipo: string; detalhe: string | null; simulado: boolean; criado_em: string }
interface Dados { operacoes: Op[]; alertas: Al[]; eventos: Ev[] }

const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))
const hw = (s: number | null) => (s === null ? 'nunca comunicou' : s >= 900 ? `sem sinal há ${Math.round(s / 60)} min` : 'online')

export default function SalaControlo() {
  const [fase, setFase] = useState<'a_ver' | 'codigo' | 'aberta'>('a_ver')
  const [dados, setDados] = useState<Dados | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)

  useEffect(() => {
    let vivo = true
    void supabase.rpc('sala_estado').then(({ data }) => {
      if (vivo) setFase((data as { ativa?: boolean } | null)?.ativa ? 'aberta' : 'codigo')
    })
    return () => { vivo = false }
  }, [])

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('sala_dados')
    if (error) { setFase('codigo'); setDados(null); setErro('A sessão da sala terminou. Introduza o código outra vez.'); return }
    setDados(data as Dados)
  }, [])

  useEffect(() => {
    if (fase !== 'aberta') return
    void carregar()
    const t = window.setInterval(() => void carregar(), 5000)
    return () => window.clearInterval(t)
  }, [fase, carregar])

  const entrar = async () => {
    if (!codigo.trim()) { setErro('Introduza o código de acesso.'); return }
    setA(true); setErro('')
    const r = await supabase.rpc('sala_entrar', { p_codigo: codigo })
    setA(false)
    const d = r.data as { ok?: boolean; erro?: string } | null
    if (r.error || !d?.ok) { setErro(r.error?.message ?? d?.erro ?? 'Código incorreto.'); return }
    setCodigo(''); setFase('aberta')
  }

  const sair = async () => {
    await supabase.rpc('sala_sair')
    setFase('codigo'); setDados(null)
  }

  if (fase === 'a_ver') return <PageHeader title="Sala de controlo" />

  if (fase === 'codigo') {
    return (
      <>
        <PageHeader title="Sala de controlo" subtitle="Monitorização e rastreamento em tempo real. Acesso restrito, só de leitura." />
        <section className="card max-w-md p-7">
          <div className="flex items-center gap-3"><Lock className="size-5 text-brand" /><div className="text-[15px] font-semibold">Código de acesso</div></div>
          <p className="mt-2 text-[13px] text-muted">Esta área mostra posições e movimentos em tempo real. Cada entrada fica registada.</p>
          <input
            type="password" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void entrar() }}
            className="mt-5 block w-full rounded-lg border border-line bg-elevated px-3.5 py-3 text-center font-mono text-lg tracking-[0.25em] uppercase outline-none focus:border-brand"
          />
          {erro && <div className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
          <button className="btn btn-primary w-full mt-5 !py-3" disabled={a} onClick={() => void entrar()}>Entrar na sala</button>
        </section>
      </>
    )
  }

  const ops = dados?.operacoes ?? []
  const alertas = dados?.alertas ?? []
  const atual = sel && ops.some((o) => o.id === sel) ? sel : (ops[0]?.id ?? null)
  const eventos = (dados?.eventos ?? []).filter((e) => e.operacao_id === atual).slice(0, 12)
  const semSinal = ops.filter((o) => o.hw_segundos === null || o.hw_segundos >= 900).length
  const elevados = ops.filter((o) => o.risco === 'elevado' || o.risco === 'critico').length

  return (
    <>
      <PageHeader
        title="Sala de controlo"
        subtitle="Monitorização e rastreamento em tempo real. Só de leitura: não autoriza nem altera nada. Cada acesso fica registado."
        actions={<button className="btn" onClick={() => void sair()}><LogOut className="size-4" /> Terminar sessão da sala</button>}
      />
      <StatStrip items={[
        { label: 'Operações ativas', value: ops.length },
        { label: 'Alertas abertos', value: alertas.length, tone: 'danger' },
        { label: 'Risco elevado ou crítico', value: elevados, tone: 'danger' },
        { label: 'Hardware sem sinal', value: semSinal, tone: 'warn' },
      ]} />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {atual ? (
            <>
              <MapaViagem id={atual} titulo="Posição em tempo real" />
              <Section title="Últimos eventos" subtitle={atual} bodyClassName="p-0">
                {eventos.length === 0 && <div className="px-5 py-6 text-[13px] text-muted">Sem eventos registados.</div>}
                <ul>
                  {eventos.map((e, i) => (
                    <li key={i} className="px-5 py-2.5 border-t border-line/70 first:border-0 flex items-center justify-between gap-3 text-[13px]">
                      <span><span className="font-medium">{e.tipo}</span> <span className="text-muted">· {e.detalhe ?? ''}</span></span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className={clsx('badge', e.simulado ? 'badge-warn' : 'badge-ok')}>{e.simulado ? 'simulado' : 'medido'}</span>
                        <span className="font-mono text-[11.5px] text-muted">{hora(e.criado_em)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>
              <RelatorioViagem id={atual} />
            </>
          ) : (
            <section className="card"><EstadoVazio titulo="Sem operações ativas" texto="Quando houver operações em curso, aparecem aqui em tempo real." /></section>
          )}
        </div>

        <div className="space-y-4">
          <Section title={`Operações (${ops.length})`} subtitle="Seleccione para acompanhar" bodyClassName="p-0">
            <ul>
              {ops.map((o) => (
                <li key={o.id}>
                  <button onClick={() => setSel(o.id)} className={clsx('w-full text-left px-5 py-3 border-t border-line/70 first:border-0', atual === o.id ? 'bg-ink/[0.06]' : 'hover:bg-ink/[0.03]')}>
                    <div className="flex items-center justify-between gap-2"><span className="plate text-xs">{o.matricula}</span><RiscoBadge risco={o.risco as Risco} /></div>
                    <div className="mt-1.5 text-[12.5px] text-muted truncate">{o.transportadora ?? '—'} · {o.motorista ?? '—'}</div>
                    <div className="text-[12.5px] text-muted truncate">{o.origem} → {o.destino}</div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} /></div>
                      <EstadoBadge estado={o.estado as EstadoOperacao} />
                    </div>
                    <div className={clsx('mt-1.5 text-[11.5px]', o.hw_segundos === null || o.hw_segundos >= 900 ? 'text-warn' : 'text-muted')}>
                      Hardware: {hw(o.hw_segundos)}{o.pos?.vel != null ? ` · ${Math.round(o.pos.vel)} km/h` : ''}
                    </div>
                  </button>
                </li>
              ))}
              {ops.length === 0 && <li className="px-5 py-8 text-center text-[13px] text-muted">Sem operações ativas.</li>}
            </ul>
          </Section>
          <Section title={`Alertas abertos (${alertas.length})`} bodyClassName="p-0">
            <ul>
              {alertas.slice(0, 12).map((x) => (
                <li key={x.id} className="px-5 py-3 border-t border-line/70 first:border-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><div className="text-[13px] font-semibold">{x.titulo}</div><div className="mt-0.5 text-xs text-muted">{x.detalhe}</div></div>
                    <RiscoBadge risco={x.risco as Risco} />
                  </div>
                  <div className="mt-1 text-[11.5px] text-muted">{x.matricula ?? ''} · {hora(x.criado_em)}</div>
                </li>
              ))}
              {alertas.length === 0 && <li className="px-5 py-8 text-center text-[13px] text-muted">Sem alertas abertos.</li>}
            </ul>
          </Section>
          <p className="flex items-center gap-2 text-xs text-muted"><ShieldCheck className="size-4" /> Posições, eventos e pesagens são registos imutáveis.</p>
        </div>
      </div>
    </>
  )
}