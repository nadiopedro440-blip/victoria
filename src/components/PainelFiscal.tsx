import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, CalendarClock, ChevronRight, MapPin, Scale, ScanLine, type LucideIcon } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { alertas, operacoes } from '@/data/mock'
import { useAuth } from '@/lib/auth'
import { useDados } from '@/lib/dados'
import { ago } from '@/lib/format'
import { supabase } from '@/lib/supabase'

interface Esc { id: number; posto_codigo: string; data: string; turno: string }
interface Estado {
  turno: Esc | null
  posto: string
  entrada: string | null
  meusAlertas: number
  fiscalizacoesHoje: number
}

const TURNOS: Record<string, string> = { manha: 'Manhã (06–14h)', tarde: 'Tarde (14–22h)', noite: 'Noite (22–06h)' }
const luanda = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(d)
const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))
const diaExtenso = (d: string) => new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date(d + 'T12:00:00'))
const ORDEM: Record<string, number> = { critico: 0, elevado: 1, moderado: 2, baixo: 3 }

function Atalho({ to, icon: Icon, titulo, texto, destaque = false }: { to: string; icon: LucideIcon; titulo: string; texto: string; destaque?: boolean }) {
  return (
    <Link to={to} className={clsx('card card-hover group flex items-center gap-4 p-4', destaque && 'border-brand/40')}>
      <span className={clsx('grid size-11 shrink-0 place-items-center rounded-xl border', destaque ? 'border-brand bg-brand text-white' : 'border-line bg-elevated text-brand')}>
        <Icon className="size-5" strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">{titulo}</span>
        <span className="block truncate text-xs text-muted">{texto}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted group-hover:text-ink" />
    </Link>
  )
}

export function PainelFiscal(_props: Record<string, unknown>) {
  void _props
  const versao = useDados()
  const { user } = useAuth()
  const [e, setE] = useState<Estado>({ turno: null, posto: '', entrada: null, meusAlertas: 0, fiscalizacoesHoje: 0 })

  useEffect(() => {
    let vivo = true
    void (async () => {
      const { data: s } = await supabase.auth.getSession()
      const uid = s.session?.user.id ?? ''
      const hoje = luanda(new Date())
      const ontem = luanda(new Date(Date.now() - 86400000))
      const [esc, pts, al, fi] = await Promise.all([
        supabase.from('escalas').select('id, posto_codigo, data, turno').gte('data', ontem).order('data').limit(10),
        supabase.from('postos').select('codigo, nome'),
        supabase.from('alertas').select('id, assumido_por, estado'),
        supabase.from('fiscais').select('id').eq('user_id', uid).maybeSingle(),
      ])
      const lista = (esc.data ?? []) as Esc[]
      const turno = lista.find((x) => x.data === hoje) ?? lista.find((x) => x.data > hoje) ?? null
      let entrada: string | null = null
      if (turno) {
        const p = await supabase.from('presencas').select('entrada_em').eq('escala_id', turno.id).maybeSingle()
        entrada = (p.data as { entrada_em: string } | null)?.entrada_em ?? null
      }
      let feitas = 0
      const fid = (fi.data as { id: string } | null)?.id
      if (fid) {
        const c = await supabase.from('fiscalizacoes').select('id', { count: 'exact', head: true }).eq('fiscal_id', fid).gte('criado_em', `${hoje}T00:00:00+01:00`)
        feitas = c.count ?? 0
      }
      const nome = ((pts.data ?? []) as { codigo: string; nome: string }[]).find((x) => x.codigo === turno?.posto_codigo)?.nome ?? ''
      const meus = ((al.data ?? []) as { assumido_por: string | null; estado: string }[]).filter((x) => x.assumido_por === uid && x.estado === 'em_analise').length
      if (vivo) setE({ turno, posto: nome, entrada, meusAlertas: meus, fiscalizacoesHoje: feitas })
    })()
    return () => { vivo = false }
  }, [versao])

  const hoje = luanda(new Date())
  const primeiro = user?.nome.split(' ')[0] ?? ''
  const emControlo = operacoes.filter((o) => ['em_fiscalizacao', 'com_anomalia', 'retida'].includes(o.estado))
  const aCaminho = operacoes.filter((o) => o.estado === 'em_transito')
  const porAssumir = alertas.filter((a) => a.estado === 'nova').sort((a, b) => (ORDEM[a.risco] ?? 9) - (ORDEM[b.risco] ?? 9))
  const t = e.turno
  const hojeTurno = t?.data === hoje

  return (
    <>
      <PageHeader title={primeiro ? `Bom trabalho, ${primeiro}` : 'Painel do fiscal'} subtitle="O seu turno, os veículos a controlar e os alertas do seu posto." />

      <section className="card mb-4 flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-4">
          <span className="grid size-12 place-items-center rounded-xl border border-line bg-elevated text-brand"><CalendarClock className="size-6" strokeWidth={1.7} /></span>
          <div>
            <div className="text-xs text-muted">{hojeTurno ? 'O seu turno de hoje' : t ? 'O seu próximo turno' : 'Turno'}</div>
            {t ? (
              <>
                <div className="text-[15px] font-semibold">{TURNOS[t.turno] ?? t.turno} · {e.posto || t.posto_codigo}</div>
                <div className="text-xs capitalize text-muted">{diaExtenso(t.data)} · posto {t.posto_codigo}</div>
              </>
            ) : (
              <div className="text-[15px] font-semibold">Sem turno escalado</div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {t && hojeTurno && (e.entrada ? <Tag tom="ok">Entrada às {hora(e.entrada)}</Tag> : <Tag tom="warn">Entrada por registar</Tag>)}
          {(!t || (hojeTurno && !e.entrada)) && <Link to="/turno" className="btn btn-primary">{t ? 'Registar entrada' : 'Ver escala'}</Link>}
          {t && (!hojeTurno || e.entrada) && <Link to="/turno" className="btn">A minha escala</Link>}
        </div>
      </section>

      <StatStrip
        items={[
          { label: 'Veículos em controlo', value: emControlo.length, tone: emControlo.length ? 'warn' : undefined, hint: 'No posto, com anomalia ou retidos' },
          { label: 'Alertas por assumir', value: porAssumir.length, tone: porAssumir.length ? 'danger' : undefined },
          { label: 'Os meus alertas', value: e.meusAlertas, hint: 'Em análise por si' },
          { label: 'Fiscalizações hoje', value: e.fiscalizacoesHoje },
        ]}
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Atalho to="/scanner" icon={ScanLine} titulo="Scanner" texto="QR da operação, selo ou matrícula" destaque />
        <Atalho to="/pesagens" icon={Scale} titulo="Pesagens" texto="Pesagem de posto" />
        <Atalho to="/alertas" icon={BellRing} titulo="Alertas" texto="Assumir, encaminhar e fechar" />
        <Atalho to="/pontos-pista" icon={MapPin} titulo="Pontos da pista" texto="Etiquetas dos seus postos" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Section className="xl:col-span-2" title="A aguardar controlo" subtitle="Veículos que exigem a sua atenção" right={<Link to="/scanner" className="text-xs font-semibold text-brand hover:underline">Abrir scanner</Link>} bodyClassName="p-0">
          {emControlo.length === 0 && <EstadoVazio titulo="Nenhum veículo a aguardar" texto="Quando um veículo chegar ao posto ou tiver uma anomalia, aparece aqui." />}
          <ul>
            {emControlo.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2"><span className="plate text-xs">{o.matricula}</span><span className="font-mono text-[11.5px] text-muted">{o.id}</span></div>
                  <div className="mt-1 truncate text-[12.5px] text-muted">{o.origem} → {o.destino} · {o.motorista}</div>
                </div>
                <div className="flex items-center gap-2"><EstadoBadge estado={o.estado} /><RiscoBadge risco={o.risco} /></div>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Alertas por assumir" right={<Link to="/alertas" className="text-xs font-semibold text-brand hover:underline">Ver todos</Link>} bodyClassName="p-0">
          {porAssumir.length === 0 && <EstadoVazio titulo="Sem alertas novos no seu posto" texto="Os alertas aparecem depois de registar a entrada no seu turno." />}
          <ul>
            {porAssumir.slice(0, 5).map((a) => (
              <li key={a.id} className="border-t border-line/70 px-5 py-3 first:border-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold">{a.titulo}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-muted">{a.detalhe}</div>
                  </div>
                  <RiscoBadge risco={a.risco} />
                </div>
                <div className="mt-1.5 text-[11.5px] text-muted">{a.matricula} · {ago(a.minutosAtras)}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section className="mt-4" title="A caminho" subtitle="Veículos em trânsito" bodyClassName="p-0">
        {aCaminho.length === 0 && <EstadoVazio titulo="Nenhum veículo em trânsito" />}
        <ul>
          {aCaminho.slice(0, 6).map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-4 border-t border-line/70 px-5 py-3 first:border-0">
              <span className="plate text-xs">{o.matricula}</span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">{o.origem} → {o.destino}</span>
              <div className="flex w-40 items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${o.progresso}%` }} /></div>
                <span className="w-9 text-right text-[11.5px] text-muted tnum">{o.progresso}%</span>
              </div>
              <span className={clsx('w-24 text-right text-[11.5px]', o.ultimaComunicacaoMin >= 15 ? 'font-medium text-warn' : 'text-muted')}>{ago(o.ultimaComunicacaoMin)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}

export default PainelFiscal