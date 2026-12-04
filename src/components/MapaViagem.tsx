import { useEffect, useRef, useState } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { supabase } from '@/lib/supabase'

type Par = [number, number]
interface Marca { nome: string; lat: number; lng: number }
interface Dados { trajeto: Par[] | null; origem: Marca | null; destino: Marca | null }
interface Pos { lat: number; lng: number; velocidade_kmh: number | null; simulado: boolean; criado_em: string }

const segundos = (ts: string) => Math.max(0, Math.round((Date.now() - Date.parse(ts)) / 1000))
const ha = (s: number) => (s < 60 ? `${s} s` : `${Math.round(s / 60)} min`)

export default function MapaViagem({ id, titulo = 'Trajeto em tempo real' }: { id: string; titulo?: string }) {
  const [dados, setDados] = useState<Dados | null | undefined>(undefined)
  const [pos, setPos] = useState<Pos[]>([])
  const [pronto, setPronto] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)
  const ajustado = useRef(false)

  useEffect(() => {
    let vivo = true
    setDados(undefined)
    setPos([])
    void (async () => {
      const { data: op } = await supabase.from('operacoes').select('trajeto, origem_id, destino_id').eq('id', id).maybeSingle()
      if (!vivo) return
      if (!op) { setDados(null); return }
      const ids = [op.origem_id, op.destino_id].filter(Boolean) as string[]
      let locais: { id: string; nome: string; lat: number; lng: number }[] = []
      if (ids.length) {
        const r = await supabase.from('locais').select('id, nome, lat, lng').in('id', ids)
        locais = (r.data ?? []) as typeof locais
      }
      const achar = (x: string | null): Marca | null => {
        const l = locais.find((y) => y.id === x)
        return l ? { nome: l.nome, lat: l.lat, lng: l.lng } : null
      }
      if (vivo) setDados({ trajeto: (op.trajeto as Par[] | null) ?? null, origem: achar(op.origem_id), destino: achar(op.destino_id) })
    })()
    return () => { vivo = false }
  }, [id])

  useEffect(() => {
    let vivo = true
    const carregar = async () => {
      const { data } = await supabase.from('posicoes').select('lat, lng, velocidade_kmh, simulado, criado_em')
        .eq('operacao_id', id).order('criado_em', { ascending: false }).limit(300)
      if (vivo) setPos(((data ?? []) as Pos[]).reverse())
    }
    void carregar()
    const t = window.setInterval(() => void carregar(), 5000)
    return () => { vivo = false; window.clearInterval(t) }
  }, [id])

  const temMapa = Boolean(dados && (dados.origem || dados.destino || dados.trajeto))

  useEffect(() => {
    if (!temMapa || !ref.current) return
    const m = L.map(ref.current).setView([-12.5, 17.5], 6)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    camada.current = L.layerGroup().addTo(m)
    mapa.current = m
    ajustado.current = false
    setPronto((x) => x + 1)
    return () => { m.remove(); mapa.current = null; camada.current = null }
  }, [temMapa, id])

  useEffect(() => {
    const m = mapa.current
    const c = camada.current
    if (!m || !c || !dados) return
    c.clearLayers()
    const todos: Par[] = []
    if (dados.trajeto && dados.trajeto.length > 1) {
      L.polyline(dados.trajeto, { color: '#64748b', weight: 4, dashArray: '8 8' }).addTo(c)
      todos.push(...dados.trajeto)
    }
    const marcar = (x: Marca | null, cor: string, rotulo: string) => {
      if (!x) return
      L.circleMarker([x.lat, x.lng], { radius: 9, color: '#fff', weight: 2, fillColor: cor, fillOpacity: 1 }).bindTooltip(`${rotulo} · ${x.nome}`).addTo(c)
      todos.push([x.lat, x.lng])
    }
    marcar(dados.origem, '#15803d', 'Origem')
    marcar(dados.destino, '#0f1720', 'Destino')
    if (pos.length > 1) L.polyline(pos.map((p): Par => [p.lat, p.lng]), { color: '#e8590c', weight: 4 }).addTo(c)
    const ult = pos[pos.length - 1]
    if (ult) {
      L.circleMarker([ult.lat, ult.lng], { radius: 11, color: '#fff', weight: 3, fillColor: '#e8590c', fillOpacity: 1 })
        .bindTooltip(`Camião${ult.velocidade_kmh != null ? ` · ${Math.round(ult.velocidade_kmh)} km/h` : ''}`).addTo(c)
      todos.push([ult.lat, ult.lng])
    }
    if (!ajustado.current && todos.length > 0) {
      m.fitBounds(L.latLngBounds(todos), { padding: [30, 30], maxZoom: 14 })
      ajustado.current = true
    }
  }, [dados, pos, pronto])

  const ultima = pos[pos.length - 1]
  const idade = ultima ? segundos(ultima.criado_em) : null

  return (
    <Section title={titulo} subtitle="Rota autorizada a tracejado e percurso feito a laranja" bodyClassName="p-4">
      {dados === undefined && <div className="py-8 text-center text-sm text-muted">A carregar…</div>}
      {dados === null && <EstadoVazio titulo="Operação não encontrada" />}
      {dados && !temMapa && <EstadoVazio titulo="Sem localização no mapa" texto="Esta operação não tem origem, destino nem trajeto com coordenadas." />}
      {temMapa && (
        <>
          <div ref={ref} className="h-[380px] w-full rounded-lg overflow-hidden border border-line" />
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
            {ultima && idade != null ? (
              <>
                <span className={idade >= 300 ? 'text-warn font-medium' : ''}>{idade >= 300 ? `Sem sinal há ${ha(idade)}` : `Última posição há ${ha(idade)}`}</span>
                {ultima.velocidade_kmh != null && <span>{Math.round(ultima.velocidade_kmh)} km/h</span>}
                <span className={`badge ${ultima.simulado ? 'badge-warn' : 'badge-ok'}`}>{ultima.simulado ? 'simulado' : 'medido'}</span>
              </>
            ) : (
              <span>Ainda sem posição recebida do dispositivo.</span>
            )}
          </div>
        </>
      )}
    </Section>
  )
}