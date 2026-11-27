import { Fragment, useEffect, useMemo, useRef } from 'react'
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import type { Operacao, Posto, Risco } from '@/types'
import { pointAt, rotas, trecho, type LatLng } from '@/data/geo'

const COR: Record<Risco, string> = {
  baixo: '#16a34a',
  moderado: '#d97706',
  elevado: '#ea580c',
  critico: '#dc2626',
}

function veiculoIcon(o: Operacao, selecionado: boolean) {
  return L.divIcon({
    className: 'v360-marker',
    iconSize: [0, 0],
    html: `<div class="v360-pin${selecionado ? ' sel' : ''}" style="--c:${COR[o.risco]}"><span class="dot"></span><span class="lbl">${o.matricula}</span></div>`,
  })
}

function postoIcon(estado: Posto['estado']) {
  const c = estado === 'ativo' ? '#16a34a' : '#dc2626'
  return L.divIcon({
    className: 'v360-marker',
    iconSize: [0, 0],
    html: `<div class="v360-posto" style="--c:${c}">PC</div>`,
  })
}

function Focus({ id, getPos }: { id?: string | null; getPos: (id: string) => LatLng | null }) {
  const map = useMap()
  const ref = useRef(getPos)
  ref.current = getPos
  useEffect(() => {
    if (!id) return
    const p = ref.current(id)
    if (p) map.flyTo(p, Math.max(map.getZoom(), 8), { duration: 0.8 })
  }, [id, map])
  return null
}

interface Props {
  items: Operacao[]
  progresso?: Record<string, number>
  selectedId?: string | null
  onSelect?: (id: string) => void
  postos?: Posto[]
  fit?: boolean
  interactive?: boolean
  className?: string
}

export default function OperationsMap({
  items,
  progresso = {},
  selectedId = null,
  onSelect,
  postos = [],
  fit = false,
  interactive = true,
  className = 'h-full w-full',
}: Props) {
  const prog = (o: Operacao) => progresso[o.id] ?? o.progresso

  const bounds = useMemo(() => {
    if (!fit) return undefined
    const pts = items.flatMap((i) => rotas[i.id] ?? [])
    return pts.length > 1 ? L.latLngBounds(pts) : undefined
  }, [fit, items])

  const getPos = (id: string): LatLng | null => {
    const o = items.find((i) => i.id === id)
    const r = o ? rotas[o.id] : undefined
    return o && r ? pointAt(r, prog(o)) : null
  }

  const view = bounds
    ? { bounds, boundsOptions: { padding: [36, 36] as [number, number] } }
    : { center: [-11.2, 14.4] as LatLng, zoom: 6 }

  return (
    <MapContainer
      {...view}
      scrollWheelZoom={interactive && !fit}
      dragging={interactive}
      zoomControl={interactive}
      className={className}
    >
      <TileLayer
        attribution='&copy; OpenStreetMap &copy; CARTO'
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        subdomains="abcd"
        maxZoom={19}
      />

      {items.map((o) => {
        const r = rotas[o.id]
        if (!r) return null
        const sel = o.id === selectedId
        return (
          <Fragment key={o.id}>
            <Polyline
              positions={r}
              pathOptions={{ color: '#7d8f8b', weight: sel ? 3 : 2, opacity: sel ? 0.85 : 0.4, dashArray: '6 8' }}
            />
            <Polyline
              positions={trecho(r, prog(o))}
              pathOptions={{ color: COR[o.risco], weight: sel ? 5 : 3.5, opacity: 0.95 }}
            />
          </Fragment>
        )
      })}

      {postos.map((p) => (
        <Marker key={p.codigo} position={[p.lat, p.lng]} icon={postoIcon(p.estado)}>
          <Tooltip direction="top" offset={[0, -14]}>{p.nome}</Tooltip>
        </Marker>
      ))}

      {items.map((o) => {
        const r = rotas[o.id]
        if (!r) return null
        return (
          <Marker
            key={o.id}
            position={pointAt(r, prog(o))}
            icon={veiculoIcon(o, o.id === selectedId)}
            eventHandlers={{ click: () => onSelect?.(o.id) }}
          />
        )
      })}

      <Focus id={selectedId} getPos={getPos} />
    </MapContainer>
  )
}