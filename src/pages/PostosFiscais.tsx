import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import MapaSelecao, { type Ponto } from '@/components/MapaSelecao'
import PesquisaLocal from '@/components/PesquisaLocal'
import { supabase } from '@/lib/supabase'
import { criarContaAcesso, registarFiscal, registarPosto } from '@/lib/acoes'
import { gerarSenha } from '@/lib/senha'

interface Posto { codigo: string; nome: string; lat: number; lng: number; estado: string; fiscalizacoes_hoje: number }
interface Fiscal { id: string; nome: string; funcional: string | null; instituicao: string | null; posto_codigo: string | null; turno: string | null; estado: string; user_id: string | null }

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const num = (s: string) => Number(s.replace(',', '.'))
type Msg = { ok: boolean; t: string } | null
const caixa = (m: NonNullable<Msg>) => 'mt-4 break-all rounded-lg border px-3.5 py-2.5 text-sm ' + (m.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')

export default function PostosFiscais() {
  const [aba, setAba] = useState<'postos' | 'fiscais'>('postos')
  const [postos, setPostos] = useState<Posto[]>([])
  const [fiscais, setFiscais] = useState<Fiscal[]>([])
  const [k, setK] = useState(0)
  const [a, setA] = useState(false)

  const [pNome, setPNome] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [pMsg, setPMsg] = useState<Msg>(null)

  const [fNome, setFNome] = useState('')
  const [func, setFunc] = useState('')
  const [inst, setInst] = useState('IRDP')
  const [fPosto, setFPosto] = useState('')
  const [turno, setTurno] = useState('')
  const [email, setEmail] = useState('')
  const [criarConta, setCriarConta] = useState(true)
  const [fMsg, setFMsg] = useState<Msg>(null)

  useEffect(() => {
    let vivo = true
    void supabase.from('postos').select('codigo, nome, lat, lng, estado, fiscalizacoes_hoje').order('codigo').then(({ data }) => { if (vivo) setPostos((data ?? []) as Posto[]) })
    void supabase.from('fiscais').select('id, nome, funcional, instituicao, posto_codigo, turno, estado, user_id').order('id').then(({ data }) => { if (vivo) setFiscais((data ?? []) as Fiscal[]) })
    return () => { vivo = false }
  }, [k])

  const valido = lat !== '' && lng !== '' && !Number.isNaN(num(lat)) && !Number.isNaN(num(lng))
  const ponto: Ponto[] = valido ? [[num(lat), num(lng)]] : []

  const usarMinha = () => {
    if (!navigator.geolocation) { setPMsg({ ok: false, t: 'Este dispositivo não dá a localização. Pesquise ou clique no mapa.' }); return }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLat(p.coords.latitude.toFixed(6)); setLng(p.coords.longitude.toFixed(6)) },
      () => setPMsg({ ok: false, t: 'Não foi possível obter a localização.' }),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  const guardarPosto = async () => {
    if (!pNome.trim()) { setPMsg({ ok: false, t: 'Indique o nome do posto.' }); return }
    if (!valido) { setPMsg({ ok: false, t: 'Pesquise ou clique no mapa para marcar o local exacto.' }); return }
    setA(true); setPMsg(null)
    const r = await registarPosto({ nome: pNome, lat: num(lat), lng: num(lng) })
    setA(false)
    if (!r.ok) { setPMsg({ ok: false, t: r.erro ?? 'Não foi possível registar o posto.' }); return }
    setPMsg({ ok: true, t: `Posto ${String(r.dados)} registado.` })
    setPNome(''); setLat(''); setLng(''); setK((x) => x + 1)
  }

  const guardarFiscal = async () => {
    if (!fNome.trim() || !func.trim()) { setFMsg({ ok: false, t: 'Indique o nome e o número funcional.' }); return }
    if (criarConta && !email.trim()) { setFMsg({ ok: false, t: 'Indique o email da conta, ou desmarque a criação da conta.' }); return }
    setA(true); setFMsg(null)
    let nota = ''
    if (email.trim() && criarConta) {
      const senha = gerarSenha()
      const c = await criarContaAcesso({ email, nome: fNome, perfil: 'fiscal', senha, transportadora: '' })
      if (!c.ok) { setA(false); setFMsg({ ok: false, t: c.erro ?? 'Não foi possível criar a conta.' }); return }
      nota = ` Conta criada: ${email.trim().toLowerCase()} · palavra-passe: ${senha} (copie agora; não volta a ser mostrada).`
    }
    const r = await registarFiscal({ nome: fNome, funcional: func, instituicao: inst, posto: fPosto, turno, email })
    setA(false)
    if (!r.ok) { setFMsg({ ok: false, t: (r.erro ?? 'Não foi possível registar o fiscal.') + nota }); return }
    setFMsg({ ok: true, t: `Fiscal ${String(r.dados)} registado.${nota}` })
    setFNome(''); setFunc(''); setTurno(''); setEmail(''); setK((x) => x + 1)
  }

  const colP: Column<Posto>[] = [
    { header: 'Posto', cell: (p) => <div><div className="font-semibold">{p.nome}</div><div className="font-mono text-[11.5px] text-muted">{p.codigo}</div></div> },
    { header: 'Coordenadas', cell: (p) => <span className="font-mono text-[12px] text-muted">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span> },
    { header: 'Fiscais', className: 'text-right', cell: (p) => <span className="tnum">{fiscais.filter((f) => f.posto_codigo === p.codigo).length}</span> },
    { header: 'Fiscalizações hoje', className: 'text-right', cell: (p) => <span className="tnum">{p.fiscalizacoes_hoje}</span> },
    { header: 'Estado', cell: (p) => <Tag tom={p.estado === 'ativo' ? 'ok' : 'warn'}>{p.estado === 'ativo' ? 'Ativo' : 'Indisponível'}</Tag> },
  ]
  const colF: Column<Fiscal>[] = [
    { header: 'Fiscal', cell: (f) => <div><div className="font-semibold">{f.nome}</div><div className="font-mono text-[11.5px] text-muted">{f.id}</div></div> },
    { header: 'Nº funcional', cell: (f) => <span className="font-mono text-[12.5px]">{f.funcional ?? '—'}</span> },
    { header: 'Instituição', cell: (f) => f.instituicao ?? '—' },
    { header: 'Posto', cell: (f) => f.posto_codigo ?? <span className="text-muted">Sem posto</span> },
    { header: 'Turno', cell: (f) => f.turno ?? '—' },
    { header: 'Conta', cell: (f) => <Tag tom={f.user_id ? 'ok' : 'neutral'}>{f.user_id ? 'Com acesso' : 'Sem conta'}</Tag> },
    { header: 'Estado', cell: (f) => <Tag tom={f.estado === 'ativo' ? 'ok' : 'danger'}>{f.estado === 'ativo' ? 'Ativo' : 'Suspenso'}</Tag> },
  ]

  return (
    <>
      <PageHeader title="Postos e fiscais" subtitle="Os postos de controlo e os fiscais que neles trabalham, do IRDP e da Polícia Nacional. O fiscal entra com o seu perfil e actua só no posto da sua ficha." />
      <div className="mb-4 flex gap-2">
        <button className={aba === 'postos' ? 'btn btn-primary' : 'btn'} onClick={() => setAba('postos')}>Postos de controlo ({postos.length})</button>
        <button className={aba === 'fiscais' ? 'btn btn-primary' : 'btn'} onClick={() => setAba('fiscais')}>Fiscais ({fiscais.length})</button>
      </div>

      {aba === 'postos' && (
        <>
          <Section className="mb-4" title="Novo posto" subtitle="Pesquise o local e confirme o ponto exacto no mapa">
            <label className="mb-3 block max-w-md"><span className="text-xs text-muted">Nome *</span><input className={campo} value={pNome} onChange={(e) => setPNome(e.target.value)} /></label>
            <PesquisaLocal onEscolher={(la, ln, n) => { setLat(la.toFixed(6)); setLng(ln.toFixed(6)); if (!pNome.trim()) setPNome(`Posto de ${n}`) }} />
            <MapaSelecao modo="ponto" valor={ponto} onChange={(v) => { const p = v[0]; if (p) { setLat(String(p[0])); setLng(String(p[1])) } }} altura="h-[360px]" />
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="text-xs text-muted">Latitude *</span><input className={campo} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Longitude *</span><input className={campo} inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
            </div>
            {pMsg && <div className={caixa(pMsg)}>{pMsg.t}</div>}
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={a} onClick={() => void guardarPosto()}>Registar posto</button>
              <button className="btn" onClick={usarMinha}>Usar a minha localização</button>
            </div>
          </Section>
          <DataTable rows={postos} columns={colP} getKey={(p) => p.codigo} searchText={(p) => `${p.nome} ${p.codigo}`} searchPlaceholder="Pesquisar posto…" empty="Ainda não há postos registados" />
        </>
      )}

      {aba === 'fiscais' && (
        <>
          <Section className="mb-4" title="Novo fiscal" subtitle="Cria a ficha e, se quiser, a conta de acesso com perfil Fiscal">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={fNome} onChange={(e) => setFNome(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Nº funcional *</span><input className={campo} value={func} onChange={(e) => setFunc(e.target.value)} /></label>
              <label className="block">
                <span className="text-xs text-muted">Instituição *</span>
                <select className={campo} value={inst} onChange={(e) => setInst(e.target.value)}><option>IRDP</option><option>Polícia Nacional</option></select>
              </label>
              <label className="block">
                <span className="text-xs text-muted">Posto</span>
                <select className={campo} value={fPosto} onChange={(e) => setFPosto(e.target.value)}>
                  <option value="">Sem posto por agora</option>
                  {postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
                </select>
              </label>
              <label className="block"><span className="text-xs text-muted">Turno</span><input className={campo} value={turno} onChange={(e) => setTurno(e.target.value)} placeholder="Ex.: 06h–14h" /></label>
              <label className="block"><span className="text-xs text-muted">Email da conta</span><input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            </div>
            <label className="mt-3 flex items-center gap-2 text-[13px]">
              <input type="checkbox" className="size-4" checked={criarConta} onChange={(e) => setCriarConta(e.target.checked)} />
              Criar a conta de acesso agora (palavra-passe gerada e mostrada uma vez). Desmarque se a conta já existe.
            </label>
            {fMsg && <div className={caixa(fMsg)}>{fMsg.t}</div>}
            <div className="mt-4"><button className="btn btn-primary" disabled={a} onClick={() => void guardarFiscal()}>Registar fiscal</button></div>
          </Section>
          <DataTable rows={fiscais} columns={colF} getKey={(f) => f.id} searchText={(f) => `${f.nome} ${f.id} ${f.funcional ?? ''} ${f.posto_codigo ?? ''}`} searchPlaceholder="Pesquisar fiscal…" empty="Ainda não há fiscais registados" />
        </>
      )}
    </>
  )
}