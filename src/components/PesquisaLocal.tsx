import { useState } from 'react'
import { Search } from 'lucide-react'

interface Res { display_name: string; lat: string; lon: string }

export default function PesquisaLocal({ onEscolher }: { onEscolher: (lat: number, lng: number, nome: string) => void }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Res[]>([])
  const [a, setA] = useState(false)
  const [erro, setErro] = useState('')

  const procurar = async () => {
    if (q.trim().length < 3) { setErro('Escreva pelo menos 3 letras.'); return }
    setA(true); setErro(''); setRes([])
    try {
      const u = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&limit=6&accept-language=pt&q=${encodeURIComponent(q.trim())}`
      const r = (await (await fetch(u)).json()) as Res[]
      setRes(r)
      if (r.length === 0) setErro('Nada encontrado. Tente outro nome ou clique no mapa.')
    } catch {
      setErro('A pesquisa não está disponível. Clique no mapa para marcar o ponto.')
    }
    setA(false)
  }

  return (
    <div className="mb-3">
      <div className="flex gap-2">
        <div className="flex flex-1 items-center gap-2.5 rounded-lg border border-line bg-elevated px-3 py-2 focus-within:border-brand">
          <Search className="size-4 text-muted" />
          <input
            className="w-full bg-transparent text-[13px] outline-none !shadow-none" placeholder="Pesquisar no mapa (ex.: Catete, Porto de Luanda)…"
            value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void procurar() } }}
          />
        </div>
        <button type="button" className="btn" disabled={a} onClick={() => void procurar()}>Pesquisar</button>
      </div>
      {erro && <div className="mt-2 text-xs text-warn">{erro}</div>}
      {res.length > 0 && (
        <ul className="mt-2 max-h-56 overflow-auto rounded-lg border border-line bg-surface">
          {res.map((r, i) => (
            <li key={i}>
              <button type="button" className="w-full border-t border-line/70 px-3 py-2 text-left text-[13px] first:border-0 hover:bg-ink/[0.05]"
                onClick={() => { onEscolher(Number(r.lat), Number(r.lon), r.display_name.split(',')[0] ?? ''); setRes([]) }}>
                {r.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}