import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BellRing, Crosshair } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes, postos } from '@/data/mock'
import { rotas } from '@/data/geo'
import { amostrar, analisar } from '@/lib/calc'
import { litros } from '@/lib/format'

const ORDEM: Record<string, number> = { critico: 0, elevado: 1, moderado: 2, baixo: 3 }
const lista = operacoes.filter((o) => rotas[o.id] && o.estado !== 'concluida').sort((a, b) => ORDEM[a.risco] - ORDEM[b.risco])
const agora = () =>
  new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date())

const SIT = {
  frente: { tom: 'ok', label: 'À frente no percurso', rank: 0 },
  fora: { tom: 'neutral', label: 'Fora do percurso', rank: 1 },
  ultrapassado: { tom: 'warn', label: 'Já ultrapassado', rank: 2 },
} as const

export default function Interceptacao() {
  const [sp, setSp] = useSearchParams()
  const op = lista.find((o) => o.id === sp.get('op')) ?? lista[0]
  const [kmh, setKmh] = useState(60)
  const [enviados, setEnviados] = useState<Record<string, string>>({})

  useEffect(() => setEnviados({}), [op.id])

  const am = useMemo(() => amostrar(rotas[op.id]), [op.id])
  const iV = Math.round(op.progresso * 4)

  const linhas = useMemo(
    () =>
      postos
        .map((p) => {
          const a = analisar(am, iV, [p.lat, p.lng])
          const sit: keyof typeof SIT = a.foraKm > 15 ? 'fora' : a.aFrenteKm > 0.5 ? 'frente' : 'ultrapassado'
          const distancia = sit === 'frente' ? a.aFrenteKm : a.linhaRetaKm
          return { p, sit, distancia, eta: Math.round((distancia / kmh) * 60) }
        })
        .sort((x, y) => SIT[x.sit].rank - SIT[y.sit].rank || x.distancia - y.distancia),
    [am, iV, kmh],
  )

  const recomendado = linhas.find((l) => l.sit === 'frente' && l.p.estado === 'ativo')

  const notificar = (codigo: string) => setEnviados((e) => ({ ...e, [codigo]: agora() }))

  return (
    <>
      <PageHeader
        title="Interceptação assistida"
        subtitle="Calcula que postos estão à frente no percurso e propõe onde fiscalizar. O pré-alerta apoia o fiscal, que decide no local."
        actions={
          <select
            value={op.id}
            onChange={(e) => setSp({ op: e.target.value })}
            className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand"
          >
            {lista.map((o) => <option key={o.id} value={o.id}>{o.matricula} · risco {o.risco}</option>)}
          </select>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <section className="card hero-day p-5">
            {recomendado ? (
              <div className="flex flex-wrap items-center gap-4">
                <div className="size-12 rounded-xl bg-brand/15 text-brand grid place-items-center shrink-0"><Crosshair className="size-6" /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted">Posto recomendado para fiscalizar</div>
                  <div className="text-lg font-bold">{recomendado.p.nome}</div>
                  <div className="text-[13px] text-muted">
                    a <span className="font-semibold text-ink tnum">{Math.round(recomendado.distancia)} km</span> ·
                    chegada em <span className="font-semibold text-ink tnum">{recomendado.eta} min</span> ·
                    fiscal de serviço {recomendado.p.fiscalDeServico}
                  </div>
                </div>
                <button className="btn btn-primary" disabled={!!enviados[recomendado.p.codigo]} onClick={() => notificar(recomendado.p.codigo)}>
                  <BellRing className="size-4" /> {enviados[recomendado.p.codigo] ? 'Pré-alerta enviado' : 'Enviar pré-alerta'}
                </button>
              </div>
            ) : (
              <div className="text-[13.5px]">
                <span className="font-semibold">Nenhum posto activo à frente no percurso.</span>{' '}
                <span className="text-muted">Contactar a central para definir fiscalização no destino.</span>
              </div>
            )}
          </section>

          <div className="card overflow-hidden h-[340px]">
            <OperationsMap key={op.id} items={[op]} progresso={{ [op.id]: op.progresso }} postos={postos} fit />
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-xs text-muted border-b border-line">
                    <th className="font-medium px-4 py-3">Posto</th>
                    <th className="font-medium px-4 py-3">Situação</th>
                    <th className="font-medium px-4 py-3">Distância</th>
                    <th className="font-medium px-4 py-3">Chegada</th>
                    <th className="font-medium px-4 py-3">Fiscal de serviço</th>
                    <th className="font-medium px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.p.codigo} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-semibold">{l.p.nome}</div>
                        <div className="text-[11.5px] text-muted font-mono">{l.p.codigo}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Tag tom={SIT[l.sit].tom}>{SIT[l.sit].label}</Tag>
                          {l.p.estado !== 'ativo' && <Tag tom="danger">Indisponível</Tag>}
                        </div>
                      </td>
                      <td className="px-4 py-3 tnum">{l.sit === 'frente' ? '' : '≈ '}{Math.round(l.distancia)} km</td>
                      <td className="px-4 py-3 tnum">{l.sit === 'ultrapassado' ? '—' : `${l.eta} min`}</td>
                      <td className="px-4 py-3 text-muted">{l.p.fiscalDeServico}</td>
                      <td className="px-4 py-3 text-right">
                        {l.sit === 'frente' && l.p.estado === 'ativo' && (
                          enviados[l.p.codigo]
                            ? <span className="text-xs text-ok font-semibold">Enviado às {enviados[l.p.codigo]}</span>
                            : <button className="btn !py-1.5" onClick={() => notificar(l.p.codigo)}>Pré-alerta</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <Section title={op.matricula} subtitle={`${op.id} · ${op.transportadora}`} right={<RiscoBadge risco={op.risco} />}>
            <div className="space-y-2.5 text-[13px]">
              <div className="flex justify-between gap-4"><span className="text-muted">Estado</span><EstadoBadge estado={op.estado} /></div>
              <div className="flex justify-between gap-4"><span className="text-muted">Motorista</span><span className="font-medium">{op.motorista}</span></div>
              <div className="flex justify-between gap-4"><span className="text-muted">Carga</span><span className="font-medium">{op.combustivel} · {litros(op.litros)}</span></div>
              <div className="flex justify-between gap-4"><span className="text-muted">Progresso</span><span className="font-medium tnum">{op.progresso}%</span></div>
            </div>
            <div className="mt-5 pt-4 border-t border-line">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold">Velocidade média assumida</span>
                <span className="font-mono tnum text-brand">{kmh} km/h</span>
              </div>
              <input type="range" min={30} max={90} step={5} value={kmh} onChange={(e) => setKmh(Number(e.target.value))} className="mt-2 w-full accent-brand" />
            </div>
          </Section>

          <Section title="Pré-alertas enviados" bodyClassName="px-5 pb-4 pt-3">
            <ul className="space-y-3">
              {Object.keys(enviados).length === 0 && <li className="text-[13px] text-muted">Ainda sem pré-alertas para esta viatura.</li>}
              {Object.entries(enviados).map(([codigo, hora]) => {
                const p = postos.find((x) => x.codigo === codigo)
                return (
                  <li key={codigo} className="text-[12.5px]">
                    <div className="font-mono text-[11px] text-muted">{hora}</div>
                    <div>
                      Enviado a <span className="font-semibold">{p?.codigo}</span> ({p?.fiscalDeServico}): <span className="plate !text-[11px] !py-0">{op.matricula}</span>, {op.combustivel}, risco {op.risco}.
                    </div>
                  </li>
                )
              })}
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}