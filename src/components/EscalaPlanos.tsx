import { useEffect, useMemo, useState } from 'react'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import CalendarioMes, { hojeLuanda, isoDia } from '@/components/CalendarioMes'
import { supabase } from '@/lib/supabase'
import { apagarEscala, atribuirEscala, criarEscala, removerEscala, retirarFiscalEscala } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

interface Fisc { id: string; nome: string; estado: string }
interface Posto { codigo: string; nome: string }
interface Plano { id: number; nome: string; posto_codigo: string; turno: string; datas: string[] }
interface Lig { modelo_id: number | null; fiscal_id: string }
interface EscF { id: number; posto_codigo: string; data: string; turno: string; modelo_id: number | null }
type Msg = { ok: boolean; t: string } | null

const TURNOS: Record<string, string> = { manha: 'Manhã (06–14h)', tarde: 'Tarde (14–22h)', noite: 'Noite (22–06h)' }
const INICIAL: Record<string, string> = { manha: 'M', tarde: 'T', noite: 'N' }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

function useMes() {
  const [a, m] = hojeLuanda().split('-')
  const [mes, setMes] = useState({ a: Number(a), m: Number(m) - 1 })
  const mudar = (d: number) => setMes((x) => { const t = x.m + d; return { a: x.a + Math.floor(t / 12), m: ((t % 12) + 12) % 12 } })
  return [mes, mudar] as const
}

export default function EscalaPlanos() {
  const { user } = useAuth()
  const central = user?.perfil === 'fiscalizacao'
  const hoje = hojeLuanda()
  const [fiscais, setFiscais] = useState<Fisc[]>([])
  const [postos, setPostos] = useState<Posto[]>([])
  const [planos, setPlanos] = useState<Plano[]>([])
  const [ligs, setLigs] = useState<Lig[]>([])
  const [n, setN] = useState(0)

  // criar escala
  const [mesC, mudarC] = useMes()
  const [nome, setNome] = useState('')
  const [posto, setPosto] = useState('')
  const [inicio, setInicio] = useState('')
  const [fim, setFim] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [msgC, setMsgC] = useState<Msg>(null)

  // atribuir
  const [planoSel, setPlanoSel] = useState<number | null>(null)
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [msgA, setMsgA] = useState<Msg>(null)

  // calendario por agente
  const [mesF, mudarF] = useMes()
  const [fiscalVer, setFiscalVer] = useState('')
  const [escF, setEscF] = useState<EscF[]>([])
  const [entradas, setEntradas] = useState<Record<number, string>>({})
  const [foco, setFoco] = useState<string | null>(null)
  const [msgF, setMsgF] = useState<Msg>(null)
  const [a, setA] = useState(false)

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
    void supabase.from('escala_modelos').select('id, nome, posto_codigo, turno, datas').order('id', { ascending: false }).then(({ data }) => { if (vivo) setPlanos((data ?? []) as Plano[]) })
    void supabase.from('escalas').select('modelo_id, fiscal_id').not('modelo_id', 'is', null).limit(5000).then(({ data }) => { if (vivo) setLigs((data ?? []) as Lig[]) })
    return () => { vivo = false }
  }, [central, n])

  useEffect(() => {
    if (!central || !fiscalVer) { setEscF([]); return }
    let vivo = true
    const dias = new Date(mesF.a, mesF.m + 1, 0).getDate()
    void (async () => {
      const r = await supabase.from('escalas').select('id, posto_codigo, data, turno, modelo_id').eq('fiscal_id', fiscalVer)
        .gte('data', isoDia(mesF.a, mesF.m, 1)).lte('data', isoDia(mesF.a, mesF.m, dias))
      const lista = (r.data ?? []) as EscF[]
      const ent: Record<number, string> = {}
      if (lista.length > 0) {
        const p = await supabase.from('presencas').select('escala_id, entrada_em').in('escala_id', lista.map((x) => x.id))
        for (const x of (p.data ?? []) as { escala_id: number; entrada_em: string }[]) ent[x.escala_id] = x.entrada_em
      }
      if (vivo) { setEscF(lista); setEntradas(ent) }
    })()
    return () => { vivo = false }
  }, [central, fiscalVer, mesF, n])

  const ativos = fiscais.filter((f) => f.estado === 'ativo')
  const nomeF = (id: string) => fiscais.find((f) => f.id === id)?.nome ?? id
  const atribuidosDe = useMemo(() => {
    const m: Record<number, string[]> = {}
    for (const l of ligs) if (l.modelo_id != null && !(m[l.modelo_id] ??= []).includes(l.fiscal_id)) m[l.modelo_id]!.push(l.fiscal_id)
    return m
  }, [ligs])
  const porDia = useMemo(() => Object.fromEntries(escF.map((e) => [e.data, e])) as Record<string, EscF>, [escF])

  if (!central) return null

  const clicarDia = (d: string) => { if (d >= hoje) setSel((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d])) }

  const criar = async () => {
    if (!nome.trim()) { setMsgC({ ok: false, t: 'Indique o nome da escala.' }); return }
    if (!posto) { setMsgC({ ok: false, t: 'Escolha o posto.' }); return }
    if (!inicio || !fim) { setMsgC({ ok: false, t: 'Indique a hora de início e de fim do turno.' }); return }
    if (sel.length === 0) { setMsgC({ ok: false, t: 'Clique nos dias do calendário (de hoje em diante).' }); return }
    setA(true); setMsgC(null)
    const r = await criarEscala({ nome, posto, inicio, fim, datas: [...sel].sort() })
    setA(false)
    if (!r.ok) { setMsgC({ ok: false, t: r.erro ?? 'Não foi possível criar a escala.' }); return }
    setMsgC({ ok: true, t: `Escala criada (${sel.length} dia(s)). Atribua-lhe agora os fiscais.` })
    setNome(''); setSel([]); setPlanoSel(typeof r.dados === 'number' ? r.dados : null); setEscolhidos([])
    setN((x) => x + 1)
  }

  const atribuir = async () => {
    if (planoSel == null || escolhidos.length === 0) { setMsgA({ ok: false, t: 'Escolha a escala e pelo menos um fiscal.' }); return }
    setA(true); setMsgA(null)
    const r = await atribuirEscala(planoSel, escolhidos)
    setA(false)
    if (!r.ok) { setMsgA({ ok: false, t: r.erro ?? 'Não foi possível atribuir.' }); return }
    const d = r.dados
    const conf = d && d.conflitos.length > 0 ? ` Conflitos (já têm turno nesse dia): ${d.conflitos.join('; ')}. Remova esse dia no calendário do agente.` : ''
    setMsgA({ ok: !d || d.conflitos.length === 0, t: `${d?.atribuidas ?? 0} dia(s) atribuído(s)${d && d.ja > 0 ? `, ${d.ja} já estavam atribuídos` : ''}.${conf}` })
    setEscolhidos([])
    setN((x) => x + 1)
  }

  const retirar = async (plano: number, fiscal: string) => {
    setA(true)
    const r = await retirarFiscalEscala(plano, fiscal)
    setA(false)
    setMsgA(r.ok ? { ok: true, t: `${nomeF(fiscal)} retirado da escala (${String(r.dados ?? 0)} dia(s) futuros).` } : { ok: false, t: r.erro ?? 'Não foi possível retirar.' })
    setN((x) => x + 1)
  }

  const apagar = async (id: number) => {
    setA(true)
    const r = await apagarEscala(id)
    setA(false)
    setMsgA(r.ok ? { ok: true, t: 'Escala apagada. Os turnos futuros sem entrada foram retirados.' } : { ok: false, t: r.erro ?? 'Não foi possível apagar.' })
    if (planoSel === id) setPlanoSel(null)
    setN((x) => x + 1)
  }

  const removerDia = async (id: number) => {
    setA(true)
    const r = await removerEscala(id)
    setA(false)
    setMsgF(r.ok ? { ok: true, t: 'Dia removido da escala do fiscal.' } : { ok: false, t: r.erro ?? 'Não foi possível remover.' })
    setN((x) => x + 1)
  }

  const plano = planos.find((p) => p.id === planoSel) ?? null
  const jaNoPlano = plano ? atribuidosDe[plano.id] ?? [] : []
  const ver = foco ? porDia[foco] : undefined
  const caixa = (m: Msg) => m && <div className={'rounded-lg border px-3.5 py-2.5 text-sm ' + (m.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{m.t}</div>

  return (
    <>
      <Section className="mb-4" title="1. Criar uma escala" subtitle="Defina o posto, o horário do turno e os dias. Os fiscais atribuem-se a seguir.">
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <CalendarioMes ano={mesC.a} mes={mesC.m} onMes={mudarC} selecionados={sel} onDia={clicarDia} />
          <div className="space-y-4">
            <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Posto Catete — manhãs de Dezembro" /></label>
            <label className="block">
              <span className="text-xs text-muted">Posto *</span>
              <select className={campo} value={posto} onChange={(e) => setPosto(e.target.value)}>
                <option value="">Seleccionar…</option>
                {postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="text-xs text-muted">Início do turno *</span><input type="time" className={campo} value={inicio} onChange={(e) => setInicio(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Fim do turno *</span><input type="time" className={campo} value={fim} onChange={(e) => setFim(e.target.value)} /></label>
            </div>
            <div className="-mt-2 text-[11.5px] text-muted">Se o fim for antes do início, o turno passa para o dia seguinte (por exemplo 22:00 às 06:00).</div>
            <div className="text-xs text-muted">{sel.length} dia(s) escolhido(s)</div>
            {caixa(msgC)}
            <button className="btn btn-primary w-full" disabled={a} onClick={() => void criar()}>Criar escala</button>
          </div>
        </div>
      </Section>

      <Section className="mb-4" title="2. Atribuir fiscais" subtitle="Escolha uma escala e os fiscais que a cumprem." bodyClassName="p-0">
        {planos.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Ainda não há escalas criadas.</div>}
        <ul>
          {planos.map((p) => (
            <li key={p.id} className={'flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0 ' + (planoSel === p.id ? 'bg-ink/[0.05]' : '')}>
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold">{p.nome}</div>
                <div className="text-xs text-muted">{p.posto_codigo} · {TURNOS[p.turno] ?? p.turno} · {p.datas.length} dia(s) ({dm(p.datas[0]!)} a {dm(p.datas[p.datas.length - 1]!)}) · {(atribuidosDe[p.id] ?? []).length} fiscal(is)</div>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-primary !py-1.5 !px-2.5 text-xs" onClick={() => { setPlanoSel(planoSel === p.id ? null : p.id); setEscolhidos([]); setMsgA(null) }}>{planoSel === p.id ? 'Fechar' : 'Atribuir fiscais'}</button>
                <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void apagar(p.id)}>Apagar</button>
              </div>
            </li>
          ))}
        </ul>
        {plano && (
          <div className="border-t border-line p-5">
            <div className="mb-3 text-[13px] font-semibold">{plano.nome}</div>
            {jaNoPlano.length > 0 && (
              <div className="mb-4">
                <div className="mb-1 text-xs text-muted">Já atribuídos</div>
                <ul className="space-y-1.5">
                  {jaNoPlano.map((id) => (
                    <li key={id} className="flex items-center justify-between gap-3 text-[13px]">
                      <span>{nomeF(id)} <span className="font-mono text-[11px] text-muted">{id}</span></span>
                      <button className="btn !py-1 !px-2 text-xs" disabled={a} onClick={() => void retirar(plano.id, id)}>Retirar</button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs text-muted">Fiscais a atribuir ({escolhidos.length})</span>
            </div>
            <div className="max-h-[220px] overflow-y-auto rounded-lg border border-line">
              {ativos.filter((f) => !jaNoPlano.includes(f.id)).length === 0 && <div className="p-3 text-[12.5px] text-muted">Sem fiscais ativos por atribuir.</div>}
              {ativos.filter((f) => !jaNoPlano.includes(f.id)).map((f) => (
                <label key={f.id} className="flex items-center gap-2 border-t border-line/70 px-3 py-2 text-[13px] first:border-0">
                  <input type="checkbox" checked={escolhidos.includes(f.id)} onChange={() => setEscolhidos((e) => (e.includes(f.id) ? e.filter((x) => x !== f.id) : [...e, f.id]))} />
                  <span>{f.nome}</span><span className="font-mono text-[11px] text-muted">{f.id}</span>
                </label>
              ))}
            </div>
            <div className="mt-4 space-y-3">
              {caixa(msgA)}
              <button className="btn btn-primary" disabled={a} onClick={() => void atribuir()}>Atribuir à escala</button>
            </div>
          </div>
        )}
        {!plano && msgA && <div className="p-5">{caixa(msgA)}</div>}
      </Section>

      <Section className="mb-4" title="3. Calendário por agente" subtitle="O mês de cada fiscal: posto e turno de cada dia (M manhã, T tarde, N noite).">
        <label className="mb-4 block max-w-sm">
          <span className="text-xs text-muted">Fiscal</span>
          <select className={campo} value={fiscalVer} onChange={(e) => { setFiscalVer(e.target.value); setFoco(null); setMsgF(null) }}>
            <option value="">Seleccionar…</option>
            {fiscais.map((f) => <option key={f.id} value={f.id}>{f.nome} ({f.id})</option>)}
          </select>
        </label>
        {fiscalVer ? (
          <>
            <CalendarioMes ano={mesF.a} mes={mesF.m} onMes={mudarF} foco={foco} onDia={setFoco}
              nota={(d) => { const e = porDia[d]; return e ? <div className="mt-0.5 text-[10.5px] text-muted tnum">{INICIAL[e.turno] ?? e.turno.slice(0, 5)} · {e.posto_codigo}{entradas[e.id] ? ' ✓' : ''}</div> : null }} />
            {foco && (
              <div className="mt-4 border-t border-line pt-4 text-[13px]">
                <div className="mb-2 font-semibold">Dia {foco.split('-').reverse().join('/')}</div>
                {!ver && <div className="text-muted">Sem turno neste dia.</div>}
                {ver && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span>{ver.posto_codigo} · {TURNOS[ver.turno] ?? ver.turno}{ver.modelo_id ? ` · escala ${ver.modelo_id}` : ' · escalado diretamente'}</span>
                    <span className="flex items-center gap-2">
                      <Tag tom={entradas[ver.id] ? 'ok' : 'neutral'}>{entradas[ver.id] ? `Entrada às ${hora(entradas[ver.id]!)}` : 'Sem entrada'}</Tag>
                      {foco >= hoje && !entradas[ver.id] && <button className="btn !py-1 !px-2 text-xs" disabled={a} onClick={() => void removerDia(ver.id)}>Remover dia</button>}
                    </span>
                  </div>
                )}
              </div>
            )}
            {msgF && <div className="mt-3">{caixa(msgF)}</div>}
          </>
        ) : (
          <div className="text-[13px] text-muted">Escolha um fiscal para ver o seu calendário.</div>
        )}
      </Section>
    </>
  )
}
