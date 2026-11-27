import { useEffect, useMemo, useRef, useState } from 'react'
import { Circle, CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMapEvents } from 'react-leaflet'
import { MousePointerClick, Play, RotateCcw, Square, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { operacoes } from '@/data/mock'
import { pointAt, rotas, type LatLng } from '@/data/geo'
import { haversine } from '@/lib/calc'

type Tipo = 'risco' | 'exclusao'
interface Zona { id: number; nome: string; centro: LatLng; raioKm: number; tipo: Tipo }
interface Ev { id: number; hora: string; texto: string; tom: 'ok' | 'warn' | 'danger' }

const COR_ZONA: Record<Tipo, string> = { risco: '#ffd24a', exclusao: '#ff6b81' }
const COR_RISCO = { baixo: '#4ade80', moderado: '#ffd24a', elevado: '#ff7a1a', critico: '#ff6b81' }
const MOVEM = new Set(['em_transito', 'com_anomalia', 'autorizada'])
const TOM = { ok: 'bg-ok', warn: 'bg-warn', danger: 'bg-danger' }
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())
const inicial = () => Object.fromEntries(operacoes.map((o) => [o.id, o.progresso])) as Record<string, number>

const ZONAS_INICIAIS: Zona[] = [
  { id: 1, nome: 'Troço de risco do Sumbe', centro: [-11.2, 13.84], raioKm: 28, tipo: 'risco' },
  { id: 2, nome: 'Perímetro urbano de Benguela', centro: [-12.58, 13.41], raioKm: 14, tipo: 'exclusao' },
  { id: 3, nome: 'Cruzamento da Caála', centro: [-12.85, 15.56], raioKm: 18, tipo: 'risco' },
]

function Cliques({ ativo, onClick }: { ativo: boolean; onClick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      if (ativo) onClick([e.latlng.lat, e.latlng.lng])
    },
  })
  return null
}

export default function Zonas() {
  const [zonas, setZonas] = useState<Zona[]>(ZONAS_INICIAIS)
  const [adicionar, setAdicionar] = useState(false)
  const [tipo, setTipo] = useState<Tipo>('risco')
  const [raio, setRaio] = useState(15)
  const [simular, setSimular] = useState(false)
  const [prog, setProg] = useState(inicial)
  const [feed, setFeed] = useState<Ev[]>([])
  const progRef = useRef(inicial())
  const zonasRef = useRef(zonas)
  zonasRef.current = zonas
  const dentroRef = useRef<Set<string>>(new Set())
  const idRef = useRef(0)
  const zonaId = useRef(10)

  useEffect(() => {
    if (!simular) return
    const t = setInterval(() => {
      const atual = progRef.current
      const next = { ...atual }
      const novos: Ev[] = []
      const agoraDentro = new Set<string>()
      for (const o of operacoes) {
        const r = rotas[o.id]
        if (!r) continue
        if (MOVEM.has(o.estado)) next[o.id] = Math.min((atual[o.id] ?? o.progresso) + 0.9, 99)
        const pos = pointAt(r, next[o.id] ?? o.progresso)
        for (const z of zonasRef.current) {
          if (haversine(pos, z.centro) <= z.raioKm) {
            const k = `${o.id}|${z.id}`
            agoraDentro.add(k)
            if (!dentroRef.current.has(k)) {
              novos.push({
                id: ++idRef.current, hora: agora(),
                texto: `${o.matricula} entrou em "${z.nome}"${z.tipo === 'exclusao' ? ' (zona de exclusão)' : ''}.`,
                tom: z.tipo === 'exclusao' ? 'danger' : 'warn',
              })
            }
          }
        }
      }
      dentroRef.current.forEach((k) => {
        if (!agoraDentro.has(k)) {
          const [opId, zId] = k.split('|')
          const o = operacoes.find((x) => x.id === opId)
          const z = zonasRef.current.find((x) => String(x.id) === zId)
          if (o && z) novos.push({ id: ++idRef.current, hora: agora(), texto: `${o.matricula} saiu de "${z.nome}".`, tom: 'ok' })
        }
      })
      dentroRef.current = agoraDentro
      progRef.current = next
      setProg(next)
      if (novos.length) setFeed((f) => [...novos, ...f].slice(0, 10))
    }, 1000)
    return () => clearInterval(t)
  }, [simular])

  const posicoes = useMemo(
    () => operacoes.filter((o) => rotas[o.id]).map((o) => ({ o, pos: pointAt(rotas[o.id], prog[o.id] ?? o.progresso) })),
    [prog],
  )
  const dentro = useMemo(
    () => posicoes.flatMap(({ o, pos }) => zonas.filter((z) => haversine(pos, z.centro) <= z.raioKm).map((z) => ({ o, z }))),
    [posicoes, zonas],
  )

  const criar = (c: LatLng) => {
    const id = ++zonaId.current
    setZonas((z) => [...z, { id, nome: `Zona ${z.length + 1}`, centro: c, raioKm: raio, tipo }])
  }

  const repor = () => {
    setSimular(false)
    progRef.current = inicial()
    dentroRef.current = new Set()
    setProg(inicial())
    setFeed([])
  }

  return (
    <>
      <PageHeader
        title="Zonas de risco"
        subtitle="Cercos geográficos definidos pela entidade competente. O sistema alerta quando uma viatura entra ou sai de uma zona."
        actions={
          <>
            <button className={clsx('btn', adicionar && '!border-brand !text-brand')} onClick={() => setAdicionar((v) => !v)}>
              <MousePointerClick className="size-4" /> {adicionar ? 'A desenhar: clique no mapa' : 'Desenhar zona'}
            </button>
            <button className="btn" onClick={() => setSimular((s) => !s)}>
              {simular ? <Square className="size-4" /> : <Play className="size-4" />} {simular ? 'Parar' : 'Simular'}
            </button>
            <button className="btn" onClick={repor}><RotateCcw className="size-4" /> Repor</button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className={clsx('card overflow-hidden h-[600px]', adicionar && '[&_.leaflet-container]:cursor-crosshair')}>
          <MapContainer center={[-11.2, 14.4]} zoom={6} className="h-full w-full" scrollWheelZoom>
            <TileLayer
              attribution="&copy; OpenStreetMap &copy; CARTO"
              url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              subdomains="abcd"
              maxZoom={19}
            />
            <Cliques ativo={adicionar} onClick={criar} />
            {zonas.map((z) => (
              <Circle
                key={z.id}
                center={z.centro}
                radius={z.raioKm * 1000}
                pathOptions={{ color: COR_ZONA[z.tipo], weight: 2, fillColor: COR_ZONA[z.tipo], fillOpacity: 0.14, dashArray: z.tipo === 'exclusao' ? undefined : '6 6' }}
              >
                <Tooltip sticky>{z.nome}</Tooltip>
              </Circle>
            ))}
            {operacoes.filter((o) => rotas[o.id]).map((o) => (
              <Polyline key={o.id} positions={rotas[o.id]} pathOptions={{ color: '#9fb8b4', weight: 2, opacity: 0.35, dashArray: '6 8' }} />
            ))}
            {posicoes.map(({ o, pos }) => (
              <CircleMarker key={o.id} center={pos} radius={7} pathOptions={{ color: '#ffffff', weight: 2, fillColor: COR_RISCO[o.risco], fillOpacity: 1 }}>
                <Tooltip direction="top">{o.matricula}</Tooltip>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>

        <div className="space-y-4">
          <Section title="Nova zona" subtitle="Defina o tipo e o raio, depois clique no mapa">
            <div className="flex gap-2">
              {(['risco', 'exclusao'] as Tipo[]).map((t) => (
                <button key={t} onClick={() => setTipo(t)} className={clsx('btn flex-1 justify-center', tipo === t && '!border-brand !text-brand')}>
                  {t === 'risco' ? 'Zona de risco' : 'Zona de exclusão'}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-[13px]">
              <span className="font-semibold">Raio</span>
              <span className="font-mono tnum text-brand">{raio} km</span>
            </div>
            <input type="range" min={3} max={60} step={1} value={raio} onChange={(e) => setRaio(Number(e.target.value))} className="mt-2 w-full accent-brand" />
            <p className="mt-3 text-[11.5px] text-muted">Zona de risco gera aviso. Zona de exclusão gera alerta crítico, por exemplo um perímetro onde a paragem não é permitida.</p>
          </Section>

          <Section title={`Zonas (${zonas.length})`} bodyClassName="px-5 pb-3 pt-3">
            <ul>
              {zonas.map((z) => (
                <li key={z.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-line/70 last:border-0">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold truncate">{z.nome}</div>
                    <div className="text-[11.5px] text-muted">raio {z.raioKm} km</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Tag tom={z.tipo === 'exclusao' ? 'danger' : 'warn'}>{z.tipo === 'exclusao' ? 'Exclusão' : 'Risco'}</Tag>
                    <button className="text-muted hover:text-danger" aria-label="Remover zona" onClick={() => setZonas((l) => l.filter((x) => x.id !== z.id))}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
              {zonas.length === 0 && <li className="text-[13px] text-muted py-2">Sem zonas definidas.</li>}
            </ul>
          </Section>

          <Section title="Viaturas dentro de zonas agora" bodyClassName="px-5 pb-4 pt-3">
            <ul className="space-y-2">
              {dentro.length === 0 && <li className="text-[13px] text-muted">Nenhuma viatura dentro de uma zona.</li>}
              {dentro.map(({ o, z }) => (
                <li key={`${o.id}-${z.id}`} className="flex items-center justify-between gap-3 text-[12.5px]">
                  <span className="plate !text-[11px] !py-0">{o.matricula}</span>
                  <span className="text-muted truncate">{z.nome}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Eventos" bodyClassName="px-5 pb-4 pt-3">
            <ul className="space-y-2.5 max-h-[200px] overflow-y-auto">
              {feed.length === 0 && <li className="text-[13px] text-muted">Inicie a simulação para ver entradas e saídas.</li>}
              {feed.map((f) => (
                <li key={f.id} className="flex items-start gap-2.5 text-[12.5px]">
                  <span className={clsx('mt-1.5 size-2 rounded-full shrink-0', TOM[f.tom])} />
                  <div>
                    <div className="font-mono text-[11px] text-muted">{f.hora}</div>
                    <div>{f.texto}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}