import { useMemo, useState } from 'react'
import { Clock, Fuel, Leaf, Route as RouteIcon } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import StatStrip from '@/components/ui/StatStrip'
import Tag from '@/components/ui/Tag'
import { EstadoBadge } from '@/components/ui/Badges'
import { operacoes } from '@/data/mock'
import { rotas } from '@/data/geo'
import { amostrar } from '@/lib/calc'

const FATOR_CO2 = 2.68 // kg CO2 por litro de gasóleo (valor de referência)
const hhmm = (d: Date) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(d)
const durFmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min` : `${Math.round(m)} min`)
const tooltipStyle = {
  background: 'var(--color-elevated)',
  border: '1px solid var(--color-line)',
  borderRadius: 8,
  fontSize: 12,
  color: 'var(--color-ink)',
}

function Slider({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void
}) {
  return (
    <div className="py-3 border-b border-line/70 last:border-0">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-semibold">{label}</span>
        <span className="font-mono tnum text-brand">{value} {unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-brand" />
    </div>
  )
}

export default function Eficiencia() {
  const [vel, setVel] = useState(55)
  const [paragem, setParagem] = useState(20)
  const [consumo, setConsumo] = useState(42)

  const base = useMemo(
    () =>
      operacoes
        .filter((o) => rotas[o.id] && o.estado !== 'concluida')
        .map((o) => {
          const am = amostrar(rotas[o.id])
          return { o, km: am.cum[am.cum.length - 1] }
        }),
    [],
  )

  const linhas = base.map(({ o, km }) => {
    const restante = km * (1 - o.progresso / 100)
    const postosRestantes = Math.max(o.postosTotal - o.postosValidados, 0)
    const etaMin = (restante / vel) * 60 + postosRestantes * paragem
    const incerto = o.estado === 'retida' || o.ultimaComunicacaoMin >= 15
    const litrosCons = (km * consumo) / 100
    return { o, km, restante, etaMin, incerto, litrosCons, co2: litrosCons * FATOR_CO2 }
  })

  const totalKm = linhas.reduce((s, l) => s + l.km, 0)
  const totalL = linhas.reduce((s, l) => s + l.litrosCons, 0)
  const totalCo2 = linhas.reduce((s, l) => s + l.co2, 0)
  const validas = linhas.filter((l) => !l.incerto)
  const maisTarde = validas.length ? Math.max(...validas.map((l) => l.etaMin)) : 0
  const agora = Date.now()

  const dadosGrafico = linhas.map((l) => ({ nome: l.o.matricula, co2: Math.round(l.co2) }))

  return (
    <>
      <PageHeader
        title="Eficiência e previsão"
        subtitle="Hora prevista de chegada, consumo e CO₂ estimados por viagem. Os parâmetros são ajustáveis e servem de estimativa."
      />

      <StatStrip
        items={[
          { label: 'Percurso total', value: `${Math.round(totalKm)} km`, icon: RouteIcon, tone: 'info' },
          { label: 'Consumo estimado', value: `${Math.round(totalL).toLocaleString('pt-PT')} L`, icon: Fuel, tone: 'brand' },
          { label: 'CO₂ estimado', value: `${(totalCo2 / 1000).toFixed(1).replace('.', ',')} t`, icon: Leaf, tone: 'ok' },
          { label: 'Última chegada prevista', value: validas.length ? hhmm(new Date(agora + maisTarde * 60000)) : '—', icon: Clock, tone: 'warn' },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-xs text-muted border-b border-line">
                    <th className="font-medium px-4 py-3">Viatura</th>
                    <th className="font-medium px-4 py-3">Estado</th>
                    <th className="font-medium px-4 py-3">Falta percorrer</th>
                    <th className="font-medium px-4 py-3">Chegada prevista</th>
                    <th className="font-medium px-4 py-3">CO₂ da viagem</th>
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((l) => (
                    <tr key={l.o.id} className="border-b border-line/70 last:border-0">
                      <td className="px-4 py-3">
                        <span className="plate text-xs">{l.o.matricula}</span>
                        <div className="mt-1 text-[11.5px] text-muted">{l.o.destino.replace('Depósito ', '')}</div>
                      </td>
                      <td className="px-4 py-3"><EstadoBadge estado={l.o.estado} /></td>
                      <td className="px-4 py-3 tnum">{Math.round(l.restante)} km</td>
                      <td className="px-4 py-3">
                        {l.incerto ? (
                          <Tag tom="warn">Incerta</Tag>
                        ) : (
                          <div>
                            <div className="font-semibold tnum">{hhmm(new Date(agora + l.etaMin * 60000))}</div>
                            <div className="text-[11.5px] text-muted">em {durFmt(l.etaMin)}</div>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 tnum">{Math.round(l.co2).toLocaleString('pt-PT')} kg</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Section title="CO₂ estimado por viagem" subtitle="kg de CO₂ por operação em curso">
            <div className="h-[240px] -ml-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dadosGrafico} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 4" vertical={false} />
                  <XAxis dataKey="nome" tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 10 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--color-muted)', fontSize: 11 }} width={44} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                  <Bar dataKey="co2" name="kg CO₂" fill="var(--color-brand)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Parâmetros" subtitle="Ajuste para ver o efeito nas previsões" bodyClassName="px-5 pb-3">
            <Slider label="Velocidade média" value={vel} min={30} max={90} step={5} unit="km/h" onChange={setVel} />
            <Slider label="Tempo por posto" value={paragem} min={5} max={60} step={5} unit="min" onChange={setParagem} />
            <Slider label="Consumo do camião" value={consumo} min={30} max={60} step={1} unit="L/100 km" onChange={setConsumo} />
          </Section>
          <Section title="Como se calcula">
            <ul className="space-y-2 text-[12.5px] text-muted">
              <li>Chegada prevista: distância restante ÷ velocidade média, mais o tempo de paragem em cada posto por validar.</li>
              <li>Viaturas retidas ou sem comunicação ficam com chegada incerta, porque a previsão não seria fiável.</li>
              <li>CO₂: consumo estimado × {String(FATOR_CO2).replace('.', ',')} kg por litro de gasóleo, como valor de referência.</li>
              <li>São estimativas de demonstração. No sistema real usam-se a telemetria, o consumo medido e as tabelas oficiais.</li>
            </ul>
          </Section>
        </div>
      </div>
    </>
  )
}