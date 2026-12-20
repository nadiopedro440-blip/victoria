import { useState } from 'react'

export interface Ponto { nome: string; lat: number; lng: number }
export interface LocalReg { id: string; nome: string; lat: number; lng: number }

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[13px]'

function valida(a: number, b: number): { lat: number; lng: number } | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null
  if (a >= 11.6 && a <= 24.2 && b >= -18.1 && b <= -4.3) return { lat: b, lng: a }
  if (Math.abs(a) <= 90 && Math.abs(b) <= 180) return { lat: a, lng: b }
  return null
}

export function lerCoordenadas(txt: string): { lat: number; lng: number } | null {
  let t = txt.trim()
  try { t = decodeURIComponent(t) } catch { /* mantém o texto */ }
  const padroes = [
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|ll|query|destination)=(-?\d+(?:\.\d+)?)[,+ ]\s*(-?\d+(?:\.\d+)?)/,
    /(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)/,
  ]
  for (const p of padroes) {
    const m = t.match(p)
    if (m) { const r = valida(Number(m[1]), Number(m[2])); if (r) return r }
  }
  const m2 = t.match(/(-?\d+,\d+)\s*[;\s]\s*(-?\d+,\d+)/)
  if (m2) return valida(Number(m2[1]!.replace(',', '.')), Number(m2[2]!.replace(',', '.')))
  return null
}

interface Props {
  titulo: string
  ponto: Ponto | null
  onChange: (p: Ponto | null) => void
  marcando: boolean
  onMarcar: () => void
  locais: LocalReg[]
  desativado: boolean
}

export default function EscolhaPonto({ titulo, ponto, onChange, marcando, onMarcar, locais, desativado }: Props) {
  const [colar, setColar] = useState('')
  const [q, setQ] = useState('')
  const [res, setRes] = useState<{ display_name: string; lat: string; lon: string }[]>([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const aplicarColado = () => {
    const c = lerCoordenadas(colar)
    if (!c) { setMsg('Não encontrei coordenadas. Cole "-8.8383, 13.2344" ou um link do Google Maps completo (links curtos não funcionam).'); return }
    setMsg('')
    onChange({ nome: 'Coordenadas coladas', lat: c.lat, lng: c.lng })
    setColar('')
  }

  const buscar = async () => {
    if (!q.trim()) return
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=6&countrycodes=ao&accept-language=pt&q=${encodeURIComponent(q)}`)
      const j = (await r.json()) as { display_name: string; lat: string; lon: string }[]
      setRes(j)
      if (j.length === 0) setMsg('Sem resultados em Angola.')
    } catch {
      setMsg('Não foi possível pesquisar (sem rede ou serviço indisponível).')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold">{titulo}</span>
        {ponto && !desativado && <button type="button" className="text-xs text-muted hover:underline" onClick={() => onChange(null)}>Limpar</button>}
      </div>
      {ponto ? (
        <div className="mt-1 text-[12.5px]">
          <div className="font-medium">{ponto.nome}</div>
          <div className="font-mono text-muted">{ponto.lat.toFixed(5)}, {ponto.lng.toFixed(5)}</div>
        </div>
      ) : <div className="mt-1 text-xs text-muted">Por definir</div>}

      {!desativado && (
        <div className="mt-2 space-y-2">
          <select className={campo} value="" onChange={(e) => { const l = locais.find((x) => x.id === e.target.value); if (l) onChange({ nome: l.nome, lat: l.lat, lng: l.lng }) }}>
            <option value="">Local registado na plataforma…</option>
            {locais.map((l) => <option key={l.id} value={l.id}>{l.id} · {l.nome}</option>)}
          </select>
          <div className="flex gap-2">
            <input className={campo + ' !mt-0'} placeholder="Colar coordenadas ou link do Google Maps" value={colar} onChange={(e) => setColar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') aplicarColado() }} />
            <button type="button" className="btn !py-1.5 !px-3 text-xs" onClick={aplicarColado}>Aplicar</button>
          </div>
          <div className="flex gap-2">
            <input className={campo + ' !mt-0'} placeholder="Pesquisar por nome (ex.: Catete)" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void buscar() }} />
            <button type="button" className="btn !py-1.5 !px-3 text-xs" disabled={busy} onClick={() => void buscar()}>Pesquisar</button>
          </div>
          {res.length > 0 && (
            <ul className="max-h-36 divide-y divide-line/70 overflow-auto rounded-lg border border-line text-[12px]">
              {res.map((r, i) => (
                <li key={i}>
                  <button type="button" className="w-full px-2.5 py-1.5 text-left hover:bg-ink/[0.04]" onClick={() => { onChange({ nome: r.display_name.split(',').slice(0, 2).join(','), lat: Number(r.lat), lng: Number(r.lon) }); setRes([]); setQ('') }}>
                    {r.display_name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={marcando ? 'btn btn-primary w-full text-xs' : 'btn w-full text-xs'} onClick={onMarcar}>
            {marcando ? 'A marcar: clique no mapa' : 'Marcar no mapa'}
          </button>
          {msg && <div className="text-xs text-danger">{msg}</div>}
        </div>
      )}
    </div>
  )
}