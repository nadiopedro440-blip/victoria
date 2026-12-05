import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { supabase } from '@/lib/supabase'
import { registarEntrada } from '@/lib/acoes'

interface Esc { id: number; posto_codigo: string; data: string; turno: string }
const TURNOS: Record<string, string> = { manha: 'Manhã (06–14h)', tarde: 'Tarde (14–22h)', noite: 'Noite (22–06h)' }
const fmtData = (d: string) => new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(d + 'T12:00:00'))
const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))
const relogio = (d: Date) => new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(d)

export default function Turno() {
  const [agora, setAgora] = useState(() => new Date())
  const [escalas, setEscalas] = useState<Esc[]>([])
  const [entradas, setEntradas] = useState<Record<number, string>>({})
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [n, setN] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => setAgora(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    let vivo = true
    void (async () => {
      const ontem = new Date(Date.now() - 86400000)
      const de = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(ontem)
      const r = await supabase.from('escalas').select('id, posto_codigo, data, turno').gte('data', de).order('data').limit(60)
      const lista = (r.data ?? []) as Esc[]
      const ent: Record<number, string> = {}
      if (lista.length > 0) {
        const p = await supabase.from('presencas').select('escala_id, entrada_em').in('escala_id', lista.map((x) => x.id))
        for (const x of (p.data ?? []) as { escala_id: number; entrada_em: string }[]) ent[x.escala_id] = x.entrada_em
      }
      if (vivo) { setEscalas(lista); setEntradas(ent) }
    })()
    return () => { vivo = false }
  }, [n])

  const entrar = async () => {
    setA(true)
    setMsg(null)
    const r = await registarEntrada()
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar a entrada.' }); return }
    const d = r.dados
    setMsg({ ok: true, t: d ? `Entrada registada às ${hora(d.entrada_em)} no posto ${d.posto} (${TURNOS[d.turno] ?? d.turno})${d.atraso_min > 0 ? `, ${d.atraso_min} min após o início` : ''}.` : 'Entrada registada.' })
    setN((x) => x + 1)
  }

  return (
    <>
      <PageHeader title="O meu turno" subtitle="A sua escala e o registo de entrada. A data e a hora são as do servidor e têm de coincidir com o turno que a Fiscalização central lhe atribuiu." />
      <Section className="mb-4" title="Registar entrada" subtitle="Abre 30 minutos antes do início do turno">
        <div className="text-[15px] font-semibold capitalize tnum">{relogio(agora)}</div>
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
        <div className="mt-4"><button className="btn btn-primary !py-3" disabled={a} onClick={() => void entrar()}>Registar entrada agora</button></div>
      </Section>
      <Section title="A minha escala" subtitle="Ontem e os próximos dias" bodyClassName="p-0">
        {escalas.length === 0 && <EstadoVazio titulo="Sem turnos escalados" texto="A Fiscalização central ainda não lhe atribuiu turnos." />}
        <ul>
          {escalas.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0">
              <div>
                <div className="text-[13.5px] font-semibold capitalize">{fmtData(e.data)}</div>
                <div className="text-xs text-muted">{e.posto_codigo} · {TURNOS[e.turno] ?? e.turno}</div>
              </div>
              <Tag tom={entradas[e.id] ? 'ok' : 'neutral'}>{entradas[e.id] ? `Entrada às ${hora(entradas[e.id]!)}` : 'Sem entrada'}</Tag>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}