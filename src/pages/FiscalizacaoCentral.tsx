import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import { supabase } from '@/lib/supabase'
import { gerarSenha } from '@/lib/senha'
import { useAuth } from '@/lib/auth'
import NovoPosto from '@/components/NovoPosto'
import EscalaCentral from '@/components/EscalaCentral'
import EscalaPlanos from '@/components/EscalaPlanos'
import NovoPontoPista from '@/components/NovoPontoPista'

interface Posto { codigo: string; nome: string; estado: string }
interface Fiscal { id: string; nome: string; nip: string | null; instituicao: string | null; posto_codigo: string | null; turno: string | null; estado: string; perfil_completo: boolean }
interface Atrib { id: number; posto_codigo: string; fiscal_id: string; turno: string; de_servico: boolean }
interface Mon { retidas: number; a_controlo: number; alertas: number; hoje: number; incompletos: number; postos: { codigo: string; nome: string; estado: string; hoje: number; agentes: number }[] }

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
type Msg = { ok: boolean; t: string } | null
const caixa = (m: NonNullable<Msg>) => 'mt-4 break-all rounded-lg border px-3.5 py-2.5 text-sm ' + (m.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')

export default function FiscalizacaoCentral() {
  const { user } = useAuth()
  const gere = user?.perfil === 'fiscalizacao'
  const [aba, setAba] = useState<'monitor' | 'fiscais' | 'postos'>('monitor')
  const [mon, setMon] = useState<Mon | null>(null)
  const [postos, setPostos] = useState<Posto[]>([])
  const [fiscais, setFiscais] = useState<Fiscal[]>([])
  const [atribs, setAtribs] = useState<Atrib[]>([])
  const [k, setK] = useState(0)
  const [a, setA] = useState(false)
  const [nome, setNome] = useState(''); const [inst, setInst] = useState('IRDP'); const [email, setEmail] = useState('')
  const [fPosto, setFPosto] = useState(''); const [turno, setTurno] = useState('')
  const [fMsg, setFMsg] = useState<Msg>(null)
  const [aPosto, setAPosto] = useState(''); const [aFiscal, setAFiscal] = useState(''); const [aTurno, setATurno] = useState(''); const [aServ, setAServ] = useState(false)
  const [aMsg, setAMsg] = useState<Msg>(null)

  useEffect(() => {
    let vivo = true
    const carregar = () => {
      void supabase.rpc('central_monitor').then(({ data }) => { if (vivo) setMon(data as Mon) })
      void supabase.from('postos').select('codigo, nome, estado').order('codigo').then(({ data }) => { if (vivo) setPostos((data ?? []) as Posto[]) })
      void supabase.from('fiscais').select('id, nome, nip, instituicao, posto_codigo, turno, estado, perfil_completo').order('id').then(({ data }) => { if (vivo) setFiscais((data ?? []) as Fiscal[]) })
      void supabase.from('posto_agentes').select('id, posto_codigo, fiscal_id, turno, de_servico').order('posto_codigo').then(({ data }) => { if (vivo) setAtribs((data ?? []) as Atrib[]) })
    }
    carregar()
    const t = window.setInterval(carregar, 10000)
    return () => { vivo = false; window.clearInterval(t) }
  }, [k])

  const criar = async () => {
    if (!nome.trim() || !email.trim()) { setFMsg({ ok: false, t: 'Indique o nome e o email.' }); return }
    setA(true); setFMsg(null)
    const senha = gerarSenha()
    const r = await supabase.rpc('central_criar_fiscal', { p_nome: nome, p_instituicao: inst, p_email: email, p_senha: senha, p_posto: fPosto, p_turno: turno })
    setA(false)
    if (r.error) { setFMsg({ ok: false, t: r.error.message }); return }
    setFMsg({ ok: true, t: `Fiscal ${String(r.data)} criado. Conta: ${email.trim().toLowerCase()} · palavra-passe: ${senha} (copie agora; não volta a ser mostrada). O agente completa o NIP e os restantes dados no primeiro acesso.` })
    setNome(''); setEmail(''); setTurno(''); setK((x) => x + 1)
  }

  const estado = async (f: Fiscal, ativo: boolean) => {
    setA(true)
    const r = await supabase.rpc('central_estado_fiscal', { p_id: f.id, p_ativo: ativo })
    setA(false)
    setFMsg(r.error ? { ok: false, t: r.error.message } : { ok: true, t: `${f.nome}: ${ativo ? 'reativado' : 'suspenso'}.` })
    setK((x) => x + 1)
  }

  const atribuir = async () => {
    if (!aPosto || !aFiscal) { setAMsg({ ok: false, t: 'Escolha o posto e o agente.' }); return }
    setA(true); setAMsg(null)
    const r = await supabase.rpc('central_atribuir', { p_posto: aPosto, p_fiscal: aFiscal, p_turno: aTurno, p_servico: aServ })
    setA(false)
    setAMsg(r.error ? { ok: false, t: r.error.message } : { ok: true, t: 'Agente atribuído.' })
    setK((x) => x + 1)
  }

  const remover = async (id: number) => {
    const r = await supabase.rpc('central_remover_atribuicao', { p_id: id })
    setAMsg(r.error ? { ok: false, t: r.error.message } : { ok: true, t: 'Atribuição removida.' })
    setK((x) => x + 1)
  }

  const nomeF = (id: string) => fiscais.find((f) => f.id === id)?.nome ?? id
  const nomeP = (c: string) => postos.find((p) => p.codigo === c)?.nome ?? c

  const colF: Column<Fiscal>[] = [
    { header: 'Fiscal', cell: (f) => <div><div className="font-semibold">{f.nome}</div><div className="font-mono text-[11.5px] text-muted">{f.id}</div></div> },
    { header: 'NIP', cell: (f) => <span className="font-mono text-[12.5px]">{f.nip ?? '—'}</span> },
    { header: 'Instituição', cell: (f) => f.instituicao ?? '—' },
    { header: 'Posto / turno', cell: (f) => (f.posto_codigo ? `${f.posto_codigo}${f.turno ? ' · ' + f.turno : ''}` : <span className="text-muted">Sem posto</span>) },
    { header: 'Perfil', cell: (f) => <Tag tom={f.perfil_completo ? 'ok' : 'warn'}>{f.perfil_completo ? 'Completo' : 'Por completar'}</Tag> },
    { header: 'Estado', cell: (f) => <Tag tom={f.estado === 'ativo' ? 'ok' : 'danger'}>{f.estado === 'ativo' ? 'Ativo' : 'Suspenso'}</Tag> },
    { header: 'Acções', cell: (f) => !gere ? '—' : f.estado === 'ativo'
      ? <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void estado(f, false)}>Suspender</button>
      : <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void estado(f, true)}>Reativar</button> },
  ]

  return (
    <>
      <PageHeader title="Fiscalização" subtitle="Central de comando: cadastra os fiscais, indica o agente de cada posto e acompanha as fiscalizações em tempo real." />
      <div className="mb-4 flex flex-wrap gap-2">
        {([['monitor', 'Monitorização'], ['fiscais', `Fiscais (${fiscais.length})`], ['postos', 'Agentes por posto']] as const).map(([id, l]) => (
          <button key={id} className={aba === id ? 'btn btn-primary' : 'btn'} onClick={() => setAba(id)}>{l}</button>
        ))}
      </div>

      {aba === 'monitor' && (
        <>
          <StatStrip items={[
            { label: 'A aguardar controlo', value: mon?.a_controlo ?? 0, tone: 'warn' },
            { label: 'Retidas', value: mon?.retidas ?? 0, tone: 'danger' },
            { label: 'Fiscalizações hoje', value: mon?.hoje ?? 0 },
            { label: 'Agentes por completar', value: mon?.incompletos ?? 0, tone: 'warn', hint: `${mon?.alertas ?? 0} alertas abertos` },
          ]} />
          <NovoPosto />
      <EscalaPlanos />
      <EscalaCentral />
      <NovoPontoPista />
      <Section title="Postos" subtitle="Actualizado de 10 em 10 segundos" bodyClassName="p-0">
            {(mon?.postos.length ?? 0) === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Ainda não há postos. O administrador regista-os.</div>}
            <ul>
              {mon?.postos.map((p) => (
                <li key={p.codigo} className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0 text-[13px]">
                  <span><span className="font-semibold">{p.nome}</span> <span className="font-mono text-[11.5px] text-muted">{p.codigo}</span></span>
                  <span className="flex items-center gap-3 text-xs text-muted"><span>{p.agentes} agente(s)</span><span>{p.hoje} hoje</span><Tag tom={p.estado === 'ativo' ? 'ok' : 'warn'}>{p.estado === 'ativo' ? 'Ativo' : 'Indisponível'}</Tag></span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      {aba === 'fiscais' && (
        <>
          <Section className={gere ? 'mb-4' : 'hidden'} title="Novo fiscal" subtitle="Cria a ficha-base e a conta. O NIP e os restantes dados são preenchidos pelo próprio agente.">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Email da conta *</span><input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Instituição *</span><select className={campo} value={inst} onChange={(e) => setInst(e.target.value)}><option>IRDP</option><option>Polícia Nacional</option></select></label>
              <label className="block"><span className="text-xs text-muted">Posto</span>
                <select className={campo} value={fPosto} onChange={(e) => setFPosto(e.target.value)}><option value="">Atribuir mais tarde</option>{postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}</select></label>
              <label className="block"><span className="text-xs text-muted">Turno</span><input className={campo} value={turno} onChange={(e) => setTurno(e.target.value)} placeholder="Ex.: 06h–14h" /></label>
            </div>
            {fMsg && <div className={caixa(fMsg)}>{fMsg.t}</div>}
            <div className="mt-4"><button className="btn btn-primary" disabled={a} onClick={() => void criar()}>Criar fiscal</button></div>
          </Section>
          <DataTable rows={fiscais} columns={colF} getKey={(f) => f.id} searchText={(f) => `${f.nome} ${f.id} ${f.nip ?? ''}`} searchPlaceholder="Pesquisar fiscal…" empty="Ainda não há fiscais" />
        </>
      )}

      {aba === 'postos' && (
        <>
          <Section className={gere ? 'mb-4' : 'hidden'} title="Atribuir agente a um posto" subtitle="Vários agentes por posto, cada um com o seu turno. Marque o agente de serviço do turno.">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block"><span className="text-xs text-muted">Posto *</span><select className={campo} value={aPosto} onChange={(e) => setAPosto(e.target.value)}><option value="">Seleccionar…</option>{postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}</select></label>
              <label className="block"><span className="text-xs text-muted">Agente *</span><select className={campo} value={aFiscal} onChange={(e) => setAFiscal(e.target.value)}><option value="">Seleccionar…</option>{fiscais.filter((f) => f.estado === 'ativo').map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select></label>
              <label className="block"><span className="text-xs text-muted">Turno</span><input className={campo} value={aTurno} onChange={(e) => setATurno(e.target.value)} placeholder="Ex.: 14h–22h" /></label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" className="size-4" checked={aServ} onChange={(e) => setAServ(e.target.checked)} /> Agente de serviço neste turno</label>
            {aMsg && <div className={caixa(aMsg)}>{aMsg.t}</div>}
            <div className="mt-4"><button className="btn btn-primary" disabled={a} onClick={() => void atribuir()}>Atribuir</button></div>
          </Section>
          <Section title="Atribuições actuais" bodyClassName="p-0">
            {atribs.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Ainda não há atribuições.</div>}
            <ul>
              {atribs.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-3 border-t border-line/70 px-5 py-3 first:border-0 text-[13px]">
                  <span><span className="font-semibold">{nomeP(x.posto_codigo)}</span> · {nomeF(x.fiscal_id)} · {x.turno}{x.de_servico && <span className="badge badge-ok ml-2">de serviço</span>}</span>
                  {gere && <button className="btn !py-1.5 !px-2.5 text-xs" onClick={() => void remover(x.id)}>Remover</button>}
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}
    </>
  )
}