import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import clsx from 'clsx'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { escalarFiscais, removerEscala } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

interface Fisc { id: string; nome: string; estado: string }
interface Posto { codigo: string; nome: string }
interface Esc { id: number; fiscal_id: string; posto_codigo: string; data: string; turno: string }

const TURNOS: Record<string, string> = { manha: 'Manhã (06–14h)', tarde: 'Tarde (14–22h)', noite: 'Noite (22–06h)' }
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const iso = (a: number, m: number, d: number) => `${a}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const hojeLuanda = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda' }).format(new Date())
const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

export default function EscalaCentral() {
  const { user } = useAuth()
  const hoje = hojeLuanda()
  const [mes, setMes] = useState(() => { const [a, m] = hoje.split('-'); return { a: Number(a), m: Number(m) - 1 } })
  const [fiscais, setFiscais] = useState<Fisc[]>([])
  const [postos, setPostos] = useState<Posto[]>([])
  const [escalas, setEscalas] = useState<Esc[]>([])
  const [entradas, setEntradas] = useState<Record<number, string>>({})
  const [sel, setSel] = useState<string[]>([])
  const [foco, setFoco] = useState<string | null>(null)
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [posto, setPosto] = useState('')
  const [turno, setTurno] = useState('manha')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [n, setN] = useState(0)
  const central = user?.perfil === 'fiscalizacao'

  const dias = new Date(mes.a, mes.m + 1, 0).getDate()
  const offset = (new Date(mes.a, mes.m, 1).getDay() + 6) % 7

  useEffect(() => {
    if (!central) return
    let vivo = true
    void supabase.from('fiscais').select('id, nome, estado').order('nome').then(({ data }) => { if (vivo) setFiscais((data ?? []) as Fisc[]) })
    void supabase.from('postos').select('codigo, nome').order('codigo').then(({ data }) => { if (vivo) setPostos((data ?? []) as Posto[]) })
    return () => { vivo = false }
  }, [central])

  useEffect(() => {
    if (!central) return
    let vivo = true
    void (async () => {
      const r = await supabase.from('escalas').select('id, fiscal_id, posto_codigo, data, turno').gte('data', iso(mes.a, mes.m, 1)).lte('data', iso(mes.a, mes.m, dias))
      const lista = (r.data ?? []) as Esc[]
      const ent: Record<number, string> = {}
      if (lista.length > 0) {
        const p = await supabase.from('presencas').select('escala_id, entrada_em').in('escala_id', lista.map((x) => x.id))
        for (const x of (p.data ?? []) as { escala_id: number; entrada_em: string }[]) ent[x.escala_id] = x.entrada_em
      }
      if (vivo) { setEscalas(lista); setEntradas(ent) }
    })()
    return () => { vivo = false }
  }, [central, mes, dias, n])

  const porDia = useMemo(() => {
    const m: Record<string, Esc[]> = {}
    for (const e of escalas) (m[e.data] ??= []).push(e)
    return m
  }, [escalas])
  const nome = (id: string) => fiscais.find((f) => f.id === id)?.nome ?? id

  if (!central) return null

  const mudarMes = (d: number) => setMes((x) => { const t = x.m + d; return { a: x.a + Math.floor(t / 12), m: ((t % 12) + 12) % 12 } })
  const clicar = (dia: string) => {
    setFoco(dia)
    if (dia >= hoje) setSel((s) => (s.includes(dia) ? s.filter((x) => x !== dia) : [...s, dia]))
  }
  const alternar = (id: string) => setEscolhidos((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]))
  const ativos = fiscais.filter((f) => f.estado === 'ativo')

  const escalar = async () => {
    if (escolhidos.length === 0) { setMsg({ ok: false, t: 'Escolha pelo menos um fiscal.' }); return }
    if (!posto) { setMsg({ ok: false, t: 'Escolha o posto.' }); return }
    if (sel.length === 0) { setMsg({ ok: false, t: 'Clique nos dias do calendário (de hoje em diante).' }); return }
    setA(true)
    setMsg(null)
    const r = await escalarFiscais({ fiscais: escolhidos, posto, datas: [...sel].sort(), turno })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível escalar.' }); return }
    setMsg({ ok: true, t: `${String(r.dados ?? 0)} escala(s) registada(s) ou alterada(s).` })
    setSel([])
    setN((x) => x + 1)
  }

  const remover = async (id: number) => {
    setA(true)
    const r = await removerEscala(id)
    setA(false)
    setMsg(r.ok ? { ok: true, t: 'Escala removida.' } : { ok: false, t: r.erro ?? 'Não foi possível remover.' })
    setN((x) => x + 1)
  }

  return (
    <Section className="mb-4" title="Escala dos fiscais" subtitle="Clique nos dias, escolha os fiscais, o posto e o turno. Escalar de novo no mesmo dia altera o turno.">
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <button className="btn !py-1.5 !px-2.5" onClick={() => mudarMes(-1)} aria-label="Mês anterior"><ChevronLeft className="size-4" /></button>
            <div className="text-[14px] font-semibold">{MESES[mes.m]} {mes.a}</div>
            <button className="btn !py-1.5 !px-2.5" onClick={() => mudarMes(1)} aria-label="Mês seguinte"><ChevronRight className="size-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-muted">{SEMANA.map((s) => <div key={s}>{s}</div>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: offset }, (_, i) => <div key={'v' + i} />)}
            {Array.from({ length: dias }, (_, i) => {
              const d = iso(mes.a, mes.m, i + 1)
              const nn = porDia[d]?.length ?? 0
              return (
                <button key={d} onClick={() => clicar(d)}
                  className={clsx('min-h-[52px] rounded-lg border px-1.5 py-1 text-left text-[12.5px] transition-colors',
                    sel.includes(d) ? 'border-brand bg-brand/15' : foco === d ? 'border-ink/40' : 'border-line hover:bg-ink/[0.04]',
                    d < hoje && 'opacity-50', d === hoje && 'ring-1 ring-brand/50')}>
                  <div className="font-medium">{i + 1}</div>
                  {nn > 0 && <div className="mt-0.5 text-[10.5px] text-muted tnum">{nn} escalado(s)</div>}
                </button>
              )
            })}
          </div>

          {foco && (
            <div className="mt-4 border-t border-line pt-4">
              <div className="mb-2 text-[13px] font-semibold">Dia {foco.split('-').reverse().join('/')}</div>
              {(porDia[foco] ?? []).length === 0 && <div className="text-[12.5px] text-muted">Ninguém escalado neste dia.</div>}
              <ul className="space-y-2">
                {(porDia[foco] ?? []).map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 text-[12.5px]">
                    <span>
                      <span className="font-medium">{nome(e.fiscal_id)}</span> · {e.posto_codigo} · {TURNOS[e.turno] ?? e.turno}
                      <span className={entradas[e.id] ? 'text-ok' : 'text-muted'}> · {entradas[e.id] ? `entrada às ${hora(entradas[e.id]!)}` : 'sem entrada'}</span>
                    </span>
                    {foco >= hoje && !entradas[e.id] && <button className="btn !py-1 !px-2 text-xs" disabled={a} onClick={() => void remover(e.id)}>Remover</button>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted">Fiscais ({escolhidos.length} escolhidos)</span>
              <button className="text-xs font-semibold text-brand hover:underline" onClick={() => setEscolhidos(escolhidos.length === ativos.length ? [] : ativos.map((f) => f.id))}>
                {escolhidos.length === ativos.length && ativos.length > 0 ? 'Limpar' : 'Todos'}
              </button>
            </div>
            <div className="mt-1 max-h-[200px] overflow-y-auto rounded-lg border border-line">
              {ativos.length === 0 && <div className="p-3 text-[12.5px] text-muted">Sem fiscais ativos.</div>}
              {ativos.map((f) => (
                <label key={f.id} className="flex items-center gap-2 border-t border-line/70 px-3 py-2 text-[13px] first:border-0">
                  <input type="checkbox" checked={escolhidos.includes(f.id)} onChange={() => alternar(f.id)} />
                  <span>{f.nome}</span><span className="font-mono text-[11px] text-muted">{f.id}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="text-xs text-muted">Posto *</span>
            <select className={campo} value={posto} onChange={(e) => setPosto(e.target.value)}>
              <option value="">Seleccionar…</option>
              {postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-muted">Turno *</span>
            <select className={campo} value={turno} onChange={(e) => setTurno(e.target.value)}>
              {Object.entries(TURNOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <div className="text-xs text-muted">{sel.length} dia(s) escolhido(s)</div>
          {msg && <div className={'rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
          <button className="btn btn-primary w-full" disabled={a} onClick={() => void escalar()}>Escalar</button>
        </div>
      </div>
    </Section>
  )
}