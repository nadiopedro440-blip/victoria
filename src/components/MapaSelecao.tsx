import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Ponto = [number, number]
export interface Marca { nome: string; lat: number; lng: number }

interface Props {
  modo: 'ponto' | 'linha'
  valor: Ponto[]
  onChange: (v: Ponto[]) => void
  origem?: Marca | null
  destino?: Marca | null
  altura?: string
}

export default function MapaSelecao({ modo, valor, onChange, origem = null, destino = null, altura = 'h-[360px]' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const camada = useRef<L.LayerGroup | null>(null)
  const estado = useRef({ modo, valor, onChange })
  estado.current = { modo, valor, onChange }
  const chaveMarcas = useRef('')
  const chaveValor = useRef('')
  const [pronto, setPronto] = [useRef(0), (n: number) => { pronto.current = n }]
  void setPronto

  useEffect(() => {
    if (!ref.current) return
    const m = L.map(ref.current).setView([-12.5, 17.5], 6)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    camada.current = L.layerGroup().addTo(m)
    m.on('click', (e: L.LeafletMouseEvent) => {
      const p: Ponto = [Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]
      const { modo: md, valor: v, onChange: oc } = estado.current
      oc(md === 'ponto' ? [p] : [...v, p])
    })
    mapa.current = m
    chaveMarcas.current = ''
    chaveValor.current = ''
    return () => { m.remove(); mapa.current = null; camada.current = null }
  }, [])

  useEffect(() => {
    const m = mapa.current
    const c = camada.current
    if (!m || !c) return
    c.clearLayers()
    const extremos: Ponto[] = []
    const marcar = (x: Marca | null, cor: string) => {
      if (!x) return
      L.circleMarker([x.lat, x.lng], { radius: 9, color: '#fff', weight: 2, fillColor: cor, fillOpacity: 1 }).bindTooltip(x.nome).addTo(c)
      extremos.push([x.lat, x.lng])
    }
    marcar(origem, '#15803d')
    marcar(destino, '#0f1720')
    if (modo === 'linha') {
      const linha: Ponto[] = []
      if (origem) linha.push([origem.lat, origem.lng])
      for (const p of valor) linha.push(p)
      if (destino) linha.push([destino.lat, destino.lng])
      if (linha.length > 1) L.polyline(linha, { color: '#e8590c', weight: 4 }).addTo(c)
      for (const p of valor) L.circleMarker(p, { radius: 5, color: '#fff', weight: 1.5, fillColor: '#e8590c', fillOpacity: 1 }).addTo(c)
      const chave = extremos.map((p) => p.join(',')).join('|')
      if (extremos.length > 0 && chave !== chaveMarcas.current) {
        m.fitBounds(L.latLngBounds(extremos), { padding: [30, 30], maxZoom: 13 })
        chaveMarcas.current = chave
      }
    } else {
      for (const p of valor) L.circleMarker(p, { radius: 9, color: '#fff', weight: 2, fillColor: '#e8590c', fillOpacity: 1 }).addTo(c)
      const chave = valor.map((p) => p.join(',')).join('|')
      if (valor[0] && chave !== chaveValor.current) {
        m.setView(valor[0], Math.max(m.getZoom(), 12))
        chaveValor.current = chave
      }
    }
  }, [modo, valor, origem, destino])

  return <div ref={ref} className={`${altura} w-full rounded-lg overflow-hidden border border-line`} />
}