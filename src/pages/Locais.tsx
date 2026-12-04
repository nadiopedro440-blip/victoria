import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import DataTable, { type Column } from '@/components/ui/DataTable'
import MapaSelecao, { type Ponto } from '@/components/MapaSelecao'
import { transportadoras } from '@/data/cadastros'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { decidirLocal, registarLocal } from '@/lib/acoes'

interface Local { id: string; nome: string; tipo: string; lat: number; lng: number; morada: string | null; transportadora_id: string | null; aprovacao: string; telefone?: string | null; contacto_nome?: string | null }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const TIPOS: Record<string, string> = { terminal: 'Terminal de abastecimento', cliente_final: 'Cliente final' }
const num = (s: string) => Number(s.replace(',', '.'))

export default function Locais() {
  const { user } = useAuth()
  const admin = user?.perfil === 'admin'
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState('cliente_final')
  const [morada, setMorada] = useState('')
  const [contacto, setContacto] = useState('')
  const [telefone, setTelefone] = useState('')
  const [nif, setNif] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [lista, setLista] = useState<Local[]>([])
  const [k, setK] = useState(0)

  useEffect(() => {
    let vivo = true
    void supabase.from('locais').select('*').order('id').then(({ data }) => {
      if (!vivo) return
      const l = (data ?? []) as Local[]
      l.sort((x, y) => (x.aprovacao === 'pendente' ? 0 : 1) - (y.aprovacao === 'pendente' ? 0 : 1))
      setLista(l)
    })
    return () => { vivo = false }
  }, [k])

  const valido = lat !== '' && lng !== '' && !Number.isNaN(num(lat)) && !Number.isNaN(num(lng))
  const ponto: Ponto[] = valido ? [[num(lat), num(lng)]] : []

  const usarMinha = () => {
    if (!navigator.geolocation) { setMsg({ ok: false, t: 'Este dispositivo não dá a localização. Clique no mapa.' }); return }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLat(p.coords.latitude.toFixed(6)); setLng(p.coords.longitude.toFixed(6)) },
      () => setMsg({ ok: false, t: 'Não foi possível obter a localização. Clique no mapa.' }),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  const registar = async () => {
    if (!nome.trim()) { setMsg({ ok: false, t: 'Indique o nome do local.' }); return }
    if (!valido) { setMsg({ ok: false, t: 'Clique no mapa para marcar a localização exacta.' }); return }
    if (tipo === 'cliente_final' && (!contacto.trim() || !telefone.trim())) { setMsg({ ok: false, t: 'Indique a pessoa de contacto e o telefone do recetor.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarLocal({ nome, tipo, lat: num(lat), lng: num(lng), morada, contacto, telefone, nif })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar.' }); return }
    setMsg({ ok: true, t: admin ? `Local ${String(r.dados)} registado e aprovado.` : `Local ${String(r.dados)} registado. Já pode usá-lo nas operações.` })
    setNome(''); setMorada(''); setLat(''); setLng(''); setContacto(''); setTelefone(''); setNif('')
    setK((x) => x + 1)
  }

  const decidir = async (id: string, d: string) => {
    setA(true)
    const r = await decidirLocal(id, d)
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Local ${id} ${d === 'aprovar' ? 'aprovado' : 'rejeitado'}.` } : { ok: false, t: r.erro ?? 'Não foi possível concluir.' })
    setK((x) => x + 1)
  }

  const colunas: Column<Local>[] = [
    { header: 'Local', cell: (l) => <div><div className="font-semibold">{l.nome}</div><div className="text-[11.5px] text-muted font-mono">{l.id}</div></div> },
    { header: 'Tipo', cell: (l) => TIPOS[l.tipo] ?? l.tipo },
    { header: 'Coordenadas', cell: (l) => <span className="font-mono text-[12px] text-muted">{l.lat.toFixed(5)}, {l.lng.toFixed(5)}</span> },
    { header: 'Contacto', cell: (l) => (l.telefone ? <div><div>{l.contacto_nome ?? '—'}</div><div className="text-[11.5px] text-muted font-mono">{l.telefone}</div></div> : <span className="text-muted">—</span>) },
    { header: 'Pertence a', cell: (l) => (l.transportadora_id ? transportadoras.find((t) => t.id === l.transportadora_id)?.nome ?? l.transportadora_id : 'Institucional') },
    { header: 'Estado', cell: (l) => <Tag tom={l.aprovacao === 'aprovado' ? 'ok' : l.aprovacao === 'pendente' ? 'warn' : 'danger'}>{l.aprovacao === 'aprovado' ? 'Aprovado' : l.aprovacao === 'pendente' ? 'Por aprovar' : 'Rejeitado'}</Tag> },
    ...(admin
      ? [{
          header: 'Acções',
          cell: (l: Local) => l.aprovacao === 'pendente' ? (
            <div className="flex gap-2">
              <button className="btn btn-primary !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(l.id, 'aprovar')}>Aprovar</button>
              <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(l.id, 'rejeitar')}>Rejeitar</button>
            </div>
          ) : null,
        } as Column<Local>]
      : []),
  ]

  return (
    <>
      <PageHeader title="Locais" subtitle="Origens e destinos com localização exacta no mapa. Cada transportadora cria e aprova os seus locais." />
      <Section className="mb-4" title="Novo local" subtitle="Clique no mapa no ponto exacto da entrada da instalação">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <label className="block">
            <span className="text-xs text-muted">Tipo *</span>
            <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {Object.entries(TIPOS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="block sm:col-span-2"><span className="text-xs text-muted">Morada ou referência</span><input className={campo} value={morada} onChange={(e) => setMorada(e.target.value)} /></label>
          {tipo === 'cliente_final' && (
            <>
              <label className="block"><span className="text-xs text-muted">Pessoa de contacto *</span><input className={campo} value={contacto} onChange={(e) => setContacto(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">Telefone do recetor * (recebe o código de entrega)</span><input className={campo} inputMode="tel" placeholder="9xx xxx xxx" value={telefone} onChange={(e) => setTelefone(e.target.value)} /></label>
              <label className="block"><span className="text-xs text-muted">NIF</span><input className={campo} value={nif} onChange={(e) => setNif(e.target.value)} /></label>
            </>
          )}
          <label className="block"><span className="text-xs text-muted">Latitude *</span><input className={campo} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Longitude *</span><input className={campo} inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
        </div>
        <div className="mt-4"><MapaSelecao modo="ponto" valor={ponto} onChange={(v) => { const p = v[0]; if (p) { setLat(String(p[0])); setLng(String(p[1])) } }} /></div>
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={a} onClick={() => void registar()}>Registar local</button>
          <button className="btn" onClick={usarMinha}>Usar a minha localização</button>
        </div>
      </Section>
      <DataTable rows={lista} columns={colunas} getKey={(l) => l.id} searchText={(l) => `${l.nome} ${l.id} ${l.morada ?? ''}`} searchPlaceholder="Pesquisar local…" empty="Ainda não há locais registados" />
    </>
  )
}