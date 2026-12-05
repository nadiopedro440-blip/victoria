import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { supabase } from '@/lib/supabase'

interface Viat { matricula: string; aprovacao: string; dispositivo_id: string | null }
interface Disp { id: string; ultima_comunicacao: string | null }
interface Fisc { id: string; nome: string; posto_codigo: string | null; estado: string }
interface Alt { id: number | string; risco: string; estado: string }
interface Aud { ator: string | null; acao: string; detalhe: string | null; criado_em: string }
interface Conta { email: string; perfil: string | null }

const quando = (s: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

export default function PainelGestao() {
  const [v, setV] = useState<Viat[]>([])
  const [d, setD] = useState<Disp[]>([])
  const [f, setF] = useState<Fisc[]>([])
  const [al, setAl] = useState<Alt[]>([])
  const [au, setAu] = useState<Aud[]>([])
  const [ct, setCt] = useState<Conta[]>([])
  const [mp, setMp] = useState(0)
  const [pronto, setPronto] = useState(false)

  useEffect(() => {
    let vivo = true
    const ler = async () => {
      const [a, b, c, e, g, h, i] = await Promise.all([
        supabase.from('viaturas').select('matricula, aprovacao, dispositivo_id'),
        supabase.from('dispositivos').select('id, ultima_comunicacao'),
        supabase.from('fiscais').select('id, nome, posto_codigo, estado'),
        supabase.from('alertas').select('id, risco, estado'),
        supabase.from('auditoria').select('ator, acao, detalhe, criado_em').order('criado_em', { ascending: false }).limit(8),
        supabase.rpc('listar_utilizadores'),
        supabase.from('motoristas').select('id').eq('aprovacao', 'pendente'),
      ])
      if (!vivo) return
      setV((a.data ?? []) as Viat[]); setD((b.data ?? []) as Disp[]); setF((c.data ?? []) as Fisc[])
      setAl((e.data ?? []) as Alt[]); setAu((g.data ?? []) as Aud[]); setCt(((h.data ?? []) as Conta[]))
      setMp((i.data ?? []).length); setPronto(true)
    }
    void ler()
    const t = window.setInterval(() => void ler(), 30000)
    return () => { vivo = false; window.clearInterval(t) }
  }, [])

  const porAprovar = v.filter((x) => x.aprovacao === 'pendente' || x.aprovacao === 'ligada').length + mp
  const sem = v.filter((x) => {
    if (x.aprovacao !== 'ativa') return false
    const u = d.find((y) => y.id === x.dispositivo_id)?.ultima_comunicacao
    return !u || Date.now() - Date.parse(u) > 15 * 60 * 1000
  })
  const semPosto = f.filter((x) => x.estado === 'ativo' && !x.posto_codigo)
  const semPerfil = ct.filter((x) => !x.perfil)
  const abertos = al.filter((x) => ['nova', 'em_analise', 'encaminhada'].includes(x.estado))
  const criticos = abertos.filter((x) => x.risco === 'critico').length

  const tarefas = [
    { n: porAprovar, texto: 'viaturas e motoristas por aprovar', to: '/aprovacoes' },
    { n: sem.length, texto: `viaturas ativas sem sinal do hardware${sem.length ? ` (${sem.slice(0, 4).map((x) => x.matricula).join(', ')}${sem.length > 4 ? '…' : ''})` : ''}`, to: '/viaturas' },
    { n: semPosto.length, texto: 'fiscais ativos sem posto atribuído', to: '/fiscais' },
    { n: semPerfil.length, texto: 'contas sem perfil', to: '/utilizadores' },
    { n: criticos, texto: 'alertas críticos abertos', to: '/alertas' },
  ].filter((x) => x.n > 0)

  return (
    <>
      <PageHeader title="Painel do administrador" subtitle="O que exige a sua ação e o estado da plataforma." />
      <StatStrip items={[
        { label: 'Por aprovar', value: porAprovar, tone: 'warn', hint: 'Viaturas e motoristas' },
        { label: 'Hardware sem sinal', value: sem.length, tone: 'warn', hint: 'Viaturas ativas' },
        { label: 'Alertas abertos', value: abertos.length, tone: 'danger', hint: criticos ? `${criticos} crítico(s)` : undefined },
        { label: 'Contas', value: ct.length, hint: semPerfil.length ? `${semPerfil.length} sem perfil` : undefined },
      ]} />
      <div className="grid gap-4 xl:grid-cols-2">
        <Section title="Exige a sua ação" bodyClassName="p-0">
          {pronto && tarefas.length === 0 && <EstadoVazio titulo="Nada pendente" texto="Aprovações, hardware, fiscais e contas estão em ordem." />}
          <ul>
            {tarefas.map((t) => (
              <li key={t.texto} className="border-t border-line/70 first:border-0">
                <Link to={t.to} className="flex items-center gap-3 px-5 py-3 hover:bg-ink/[0.04]">
                  <span className="min-w-8 text-center text-[15px] font-semibold tnum">{t.n}</span>
                  <span className="text-[13px]">{t.texto}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Últimas ações" right={<Link to="/auditoria" className="text-xs font-semibold text-brand hover:underline">Ver auditoria</Link>} bodyClassName="p-0">
          {pronto && au.length === 0 && <EstadoVazio titulo="Sem ações registadas" />}
          <ul>
            {au.map((x, i) => (
              <li key={i} className="border-t border-line/70 px-5 py-3 first:border-0">
                <div className="text-[13px] font-semibold">{x.acao}</div>
                <div className="text-xs text-muted">{x.detalhe}</div>
                <div className="mt-1 text-[11.5px] text-muted">{x.ator ?? '—'} · {quando(x.criado_em)}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}
