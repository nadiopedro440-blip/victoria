import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng, Snap } from '@/lib/simulacao/motor'

export type ModoClique = 'nenhum' | 'origem' | 'destino' | 'posto'

interface Props {
  rota: LatLng[] | null
  origem: LatLng | null
  destino: LatLng | null
  postos: { lat: number; lng: number }[]
  modo: ModoClique
  onClick: (lat: number, lng: number) => void
  snapRef: { current: Snap | null }
  posRef?: { current: LatLng | null }
  seguir: boolean
}

const COR = { critico: '#b91c1c', elevado: '#e8590c', moderado: '#b45309' }
const icone = (txt: string, cor: string) =>
  L.divIcon({
    className: '', iconSize: [26, 26], iconAnchor: [13, 13],
    html: `<div style="width:26px;height:26px;border-radius:50%;background:${cor};color:#fff;border:2px solid #fff;display:grid;place-items:center;font:700 11px Arial;box-shadow:0 1px 4px rgba(0,0,0,.4)">${txt}</div>`,
  })

export default function MapaSim({ rota, origem, destino, postos, modo, onClick, snapRef, posRef, seguir }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const estat = useRef<L.LayerGroup | null>(null)
  const alL = useRef<L.LayerGroup | null>(null)
  const linha = useRef<L.Polyline | null>(null)
  const camiao = useRef<L.CircleMarker | null>(null)
  const fant = useRef<L.CircleMarker | null>(null)
  const modoRef = useRef(modo)
  modoRef.current = modo
  const clickRef = useRef(onClick)
  clickRef.current = onClick
  const seguirRef = useRef(seguir)
  seguirRef.current = seguir
  const nAl = useRef(0)
  const chaveAj = useRef('')

  useEffect(() => {
    const host = el.current
    if (!host) return
    const m = L.map(host).setView([-9.0, 13.4], 9)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    estat.current = L.layerGroup().addTo(m)
    alL.current = L.layerGroup().addTo(m)
    linha.current = L.polyline([], { color: '#e8590c', weight: 5, opacity: 0.95 }).addTo(m)
    fant.current = L.circleMarker([0, 0], { radius: 8, color: '#64748b', weight: 2, fillOpacity: 0.15, opacity: 0.7, dashArray: '3 4' })
    camiao.current = L.circleMarker([0, 0], { radius: 9, color: '#fff', weight: 3, fillColor: '#e8590c', fillOpacity: 1 })
    m.on('click', (e: L.LeafletMouseEvent) => {
      if (modoRef.current !== 'nenhum') clickRef.current(e.latlng.lat, e.latlng.lng)
    })
    const ro = new ResizeObserver(() => m.invalidateSize())
    ro.observe(host)
    mapa.current = m
    chaveAj.current = ''
    return () => { ro.disconnect(); m.remove(); mapa.current = null }
  }, [])

  useEffect(() => {
    if (el.current) el.current.style.cursor = modo === 'nenhum' ? '' : 'crosshair'
  }, [modo])

  useEffect(() => {
    const m = mapa.current, g = estat.current
    if (!m || !g) return
    g.clearLayers()
    const pts: LatLng[] = []
    if (rota && rota.length > 1) {
      L.polyline(rota, { color: '#0f1720', weight: 9, opacity: 0.35 }).addTo(g)
      L.polyline(rota, { color: '#94a3b8', weight: 5 }).addTo(g)
      pts.push(rota[0]!, rota[rota.length - 1]!)
    }
    if (origem) { L.marker(origem, { icon: icone('O', '#15803d') }).bindTooltip('Origem').addTo(g); pts.push(origem) }
    if (destino) { L.marker(destino, { icon: icone('D', '#0f1720') }).bindTooltip('Destino').addTo(g); pts.push(destino) }
    postos.forEach((p, i) => {
      L.marker([p.lat, p.lng], { icon: icone(`P${i + 1}`, '#e8590c') }).bindTooltip(`Posto de controlo ${i + 1}`).addTo(g)
    })
    const chave = (origem ? origem.join(',') : '') + '|' + (destino ? destino.join(',') : '')
    if (pts.length > 0 && chave !== chaveAj.current) {
      m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 })
      chaveAj.current = chave
    }
  }, [rota, origem, destino, postos])

  useEffect(() => {
    let raf = 0
    let tLento = 0, tPan = 0, nTrilho = -1
    const passo = (agora: number) => {
      raf = requestAnimationFrame(passo)
      const m = mapa.current, a = alL.current, c = camiao.current, f = fant.current, ln = linha.current
      const s = snapRef.current
      if (!m || !a || !c || !f || !ln) return
      if (!s || s.fase === 'pronto') {
        if (m.hasLayer(c)) { c.remove(); f.remove(); ln.setLatLngs([]); a.clearLayers() }
        nAl.current = 0
        nTrilho = -1
        return
      }
      if (!m.hasLayer(c)) c.addTo(m)
      const p = posRef?.current ?? s.pos
      c.setLatLng(p)
      if (agora - tLento > 400) {
        tLento = agora
        if (s.trilhoRep.length !== nTrilho) { ln.setLatLngs(s.trilhoRep); nTrilho = s.trilhoRep.length }
        const dif = Math.abs(s.pos[0] - s.rep[0]) + Math.abs(s.pos[1] - s.rep[1]) > 0.0003
        if (dif) { f.setLatLng(s.rep); if (!m.hasLayer(f)) f.addTo(m) }
        else if (m.hasLayer(f)) f.remove()
        if (s.alertas.length < nAl.current) { a.clearLayers(); nAl.current = 0 }
        for (let i = nAl.current; i < s.alertas.length; i++) {
          const al = s.alertas[i]!
          L.circleMarker([al.lat, al.lng], { radius: 7, color: '#fff', weight: 2, fillColor: COR[al.nivel], fillOpacity: 1 })
            .bindTooltip(al.titulo).addTo(a)
        }
        nAl.current = s.alertas.length
      }
      if (seguirRef.current && agora - tPan > 350) {
        const pt = m.latLngToContainerPoint(p)
        const sz = m.getSize()
        if (Math.hypot(pt.x - sz.x / 2, pt.y - sz.y / 2) > 6) {
          tPan = agora
          m.panTo(p, { animate: true, duration: 0.35, easeLinearity: 1, noMoveStart: true })
        }
      }
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [snapRef, posRef])

  return <div ref={el} className="h-full w-full" />
}