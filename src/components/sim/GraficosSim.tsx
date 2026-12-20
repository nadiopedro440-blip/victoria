import { memo } from 'react'
import type { ReactElement } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Amost, Config } from '@/lib/simulacao/motor'

const CORES = ['#e8590c', '#1d4ed8', '#15803d', '#7c3aed', '#b45309', '#0e7490', '#be185d', '#475569']

function Cartao({ titulo, children }: { titulo: string; children: ReactElement }) {
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="mb-2 text-xs font-semibold">{titulo}</div>
      <div className="h-[190px]">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </div>
    </div>
  )
}

const eixoX = (
  <XAxis dataKey="min" type="number" domain={['dataMin', 'dataMax']} tick={{ fontSize: 11 }} stroke="#94a3b8" tickFormatter={(v: number) => `${Math.round(v)} min`} />
)
const dica = (
  <Tooltip
    formatter={(v) => (typeof v === 'number' ? v.toFixed(2) : String(v))}
    labelFormatter={(l) => `${Number(l).toFixed(1)} min`}
    contentStyle={{ fontSize: 12, borderRadius: 8 }}
  />
)

function GraficosSim({ hist, ncomp, cfg }: { hist: Amost[]; ncomp: number; cfg: Config }) {
  const dados = hist.map((a) => {
    const linha: Record<string, number> = { min: a.t / 60, v: a.v, ax: a.ax, ay: a.ay, tilt: a.tilt, gas: a.gas }
    a.dev.forEach((x, i) => { linha['d' + i] = x })
    return linha
  })
  const tol = cfg.tolVolPct
  const comps = Array.from({ length: ncomp }, (_, i) => i)
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Cartao titulo="Velocidade (km/h)">
        <LineChart data={dados} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
          {eixoX}
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
          {dica}
          <Line type="monotone" dataKey="v" stroke="#e8590c" dot={false} strokeWidth={2} isAnimationActive={false} />
        </LineChart>
      </Cartao>
      <Cartao titulo="Variação do volume a 15 °C (%) e tolerância">
        <LineChart data={dados} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
          {eixoX}
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" domain={[(m: number) => Math.min(m, -tol * 1.5), (m: number) => Math.max(m, tol * 1.5)]} tickFormatter={(v: number) => v.toFixed(1)} />
          {dica}
          <ReferenceLine y={tol} stroke="#b91c1c" strokeDasharray="5 4" />
          <ReferenceLine y={-tol} stroke="#b91c1c" strokeDasharray="5 4" />
          {comps.map((i) => (
            <Line key={i} type="monotone" dataKey={'d' + i} stroke={CORES[i % CORES.length]} dot={false} strokeWidth={1.6} isAnimationActive={false} />
          ))}
        </LineChart>
      </Cartao>
      <Cartao titulo="Aceleração (g) e limite de travagem">
        <LineChart data={dados} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
          {eixoX}
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
          {dica}
          <ReferenceLine y={-cfg.travagemG} stroke="#b91c1c" strokeDasharray="5 4" />
          <Line type="monotone" dataKey="ax" stroke="#1d4ed8" dot={false} strokeWidth={1.8} isAnimationActive={false} />
          <Line type="monotone" dataKey="ay" stroke="#15803d" dot={false} strokeWidth={1.4} isAnimationActive={false} />
        </LineChart>
      </Cartao>
      <Cartao titulo="Inclinação (°) e vapores (% LEL)">
        <LineChart data={dados} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />
          {eixoX}
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
          {dica}
          <ReferenceLine y={cfg.inclinacaoGraus} stroke="#b91c1c" strokeDasharray="5 4" />
          <ReferenceLine y={cfg.gasLel} stroke="#b45309" strokeDasharray="5 4" />
          <Line type="monotone" dataKey="tilt" stroke="#7c3aed" dot={false} strokeWidth={1.8} isAnimationActive={false} />
          <Line type="monotone" dataKey="gas" stroke="#b45309" dot={false} strokeWidth={1.8} isAnimationActive={false} />
        </LineChart>
      </Cartao>
    </div>
  )
}

export default memo(GraficosSim)
