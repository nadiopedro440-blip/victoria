import { useEffect, useMemo, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import MapaSelecao, { type Ponto } from '@/components/MapaSelecao'
import { supabase } from '@/lib/supabase'
import { registarTrajeto } from '@/lib/acoes'

interface Local { id: string; nome: string; lat: number; lng: number }
interface Rota { id: string; nome: string; origem_id: string | null; destino_id: string | null; trajeto: Ponto[] | null }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function Trajetos() {
  const [locais, setLocais] = useState<Local[]>([])
  const [rotas, setRotas] = useState<Rota[]>([])
  const [nome, setNome] = useState('')
  const [origem, setOrigem] = useState('')
  const [destino, setDestino] = useState('')
  const [pontos, setPontos] = useState<Ponto[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [k, setK] = useState(0)

  useEffect(() => {
    let vivo = true
    void supabase.from('locais').select('id, nome, lat, lng').eq('aprovacao', 'aprovado').order('id').then(({ data }) => { if (vivo) setLocais((data ?? []) as Local[]) })
    void supabase.from('rota_modelos').select('id, nome, origem_id, destino_id, trajeto').not('trajeto', 'is', null).order('id').then(({ data }) => { if (vivo) setRotas((data ?? []) as Rota[]) })
    return () => { vivo = false }
  }, [k])

  const lo = locais.find((l) => l.id === origem)
  const ld = locais.find((l) => l.id === destino)
  const marcaO = useMemo(() => (lo ? { nome: `Origem · ${lo.nome}`, lat: lo.lat, lng: lo.lng } : null), [lo])
  const marcaD = useMemo(() => (ld ? { nome: `Destino · ${ld.nome}`, lat: ld.lat, lng: ld.lng } : null), [ld])
  const nomeLocal = (id: string | null) => locais.find((l) => l.id === id)?.nome ?? id ?? '—'

  const guardar = async () => {
    if (!nome.trim() || !origem || !destino) { setMsg({ ok: false, t: 'Indique o nome, a origem e o destino.' }); return }
    if (pontos.length < 2) { setMsg({ ok: false, t: 'Clique no mapa ao longo da estrada (pelo menos 2 pontos entre a origem e o destino).' }); return }
    setA(true)
    setMsg(null)
    const r = await registarTrajeto({ nome, origem, destino, pontos })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar o trajeto.' }); return }
    setMsg({ ok: true, t: `Trajeto ${String(r.dados)} registado.` })
    setNome(''); setPontos([])
    setK((x) => x + 1)
  }

  const colunas: Column<Rota>[] = [
    { header: 'Trajeto', cell: (r) => <div><div className="font-semibold">{r.nome}</div><div className="text-[11.5px] text-muted font-mono">{r.id}</div></div> },
    { header: 'Percurso', cell: (r) => `${nomeLocal(r.origem_id)} → ${nomeLocal(r.destino_id)}` },
    { header: 'Pontos', className: 'text-right', cell: (r) => <span className="tnum">{r.trajeto?.length ?? 0}</span> },
  ]

  return (
    <>
      <PageHeader title="Trajetos" subtitle="Rotas autorizadas entre dois locais. O desvio é medido pelo GPS contra este desenho." />
      <Section className="mb-4" title="Novo trajeto" subtitle="Clique ao longo da estrada, de curva em curva. Quantos mais pontos, mais fiel é o trajeto.">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Luanda → Catete (EN100)" /></label>
          <label className="block">
            <span className="text-xs text-muted">Origem *</span>
            <select className={campo} value={origem} onChange={(e) => { setOrigem(e.target.value); setPontos([]) }}>
              <option value="">Seleccionar…</option>
              {locais.map((l) => <option key={l.id} value={l.id}>{l.id} · {l.nome}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-muted">Destino *</span>
            <select className={campo} value={destino} onChange={(e) => { setDestino(e.target.value); setPontos([]) }}>
              <option value="">Seleccionar…</option>
              {locais.filter((l) => l.id !== origem).map((l) => <option key={l.id} value={l.id}>{l.id} · {l.nome}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-4"><MapaSelecao modo="linha" valor={pontos} onChange={setPontos} origem={marcaO} destino={marcaD} altura="h-[420px]" /></div>
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button className="btn btn-primary" disabled={a} onClick={() => void guardar()}>Guardar trajeto</button>
          <button className="btn" disabled={pontos.length === 0} onClick={() => setPontos((p) => p.slice(0, -1))}>Desfazer último ponto</button>
          <button className="btn" disabled={pontos.length === 0} onClick={() => setPontos([])}>Limpar</button>
          <span className="text-xs text-muted tnum">{pontos.length} ponto(s)</span>
        </div>
      </Section>
      <DataTable rows={rotas} columns={colunas} getKey={(r) => r.id} empty="Ainda não há trajetos desenhados" />
    </>
  )
}