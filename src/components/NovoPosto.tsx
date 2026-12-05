import { useState } from 'react'
import Section from '@/components/ui/Section'
import MapaSelecao, { type Ponto } from '@/components/MapaSelecao'
import { registarPosto } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'
import { carregarDados } from '@/lib/dados'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const num = (s: string) => Number(s.replace(',', '.'))

export default function NovoPosto() {
  const { user } = useAuth()
  const [nome, setNome] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  if (user?.perfil !== 'fiscalizacao') return null

  const valido = lat !== '' && lng !== '' && !Number.isNaN(num(lat)) && !Number.isNaN(num(lng))
  const ponto: Ponto[] = valido ? [[num(lat), num(lng)]] : []

  const registar = async () => {
    if (!nome.trim()) { setMsg({ ok: false, t: 'Indique o nome do posto.' }); return }
    if (!valido) { setMsg({ ok: false, t: 'Clique no mapa para marcar a localização exacta.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarPosto({ nome, lat: num(lat), lng: num(lng) })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar o posto.' }); return }
    setMsg({ ok: true, t: `Posto ${String(r.dados)} registado.` })
    setNome(''); setLat(''); setLng('')
    await carregarDados(true)
  }

  return (
    <Section className="mb-4" title="Novo posto de controlo" subtitle="Clique no mapa no ponto exacto do posto">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <label className="block"><span className="text-xs text-muted">Latitude</span><input className={campo} inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} /></label>
        <label className="block"><span className="text-xs text-muted">Longitude</span><input className={campo} inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} /></label>
      </div>
      <div className="mt-4"><MapaSelecao modo="ponto" valor={ponto} onChange={(v) => { const p = v[0]; if (p) { setLat(String(p[0])); setLng(String(p[1])) } }} /></div>
      {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <div className="mt-5"><button className="btn btn-primary" disabled={a} onClick={() => void registar()}>Registar posto</button></div>
    </Section>
  )
}