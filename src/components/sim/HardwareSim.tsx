import type { Config, Snap } from '@/lib/simulacao/motor'

const f0 = (x: number) => Math.round(x).toLocaleString('pt-PT')
const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const f2 = (x: number) => x.toFixed(2).replace('.', ',')

function Cartao({ titulo, valor, detalhe, tom }: { titulo: string; valor: string; detalhe?: string; tom?: 'warn' | 'danger' }) {
  const cor = tom === 'danger' ? 'text-danger' : tom === 'warn' ? 'text-warn' : ''
  return (
    <div className="rounded-lg border border-line bg-elevated/50 p-3">
      <div className="text-[11px] text-muted">{titulo}</div>
      <div className={`mt-0.5 text-[14px] font-semibold tnum ${cor}`}>{valor}</div>
      {detalhe && <div className="mt-0.5 text-[11px] text-muted tnum">{detalhe}</div>}
    </div>
  )
}

const SELO: Record<string, { l: string; c: string }> = {
  nenhum: { l: '—', c: 'text-muted' },
  aplicado: { l: 'Aplicado', c: 'text-muted' },
  intacto: { l: 'Intacto', c: 'text-ok' },
  violado: { l: 'Violado', c: 'text-danger' },
}

export default function HardwareSim({ snap, cfg }: { snap: Snap | null; cfg: Config }) {
  if (!snap) return <div className="card p-5 text-sm text-muted">Inicie a operação para ver o que o equipamento mede.</div>
  const s = snap
  const n = s.decl.length
  const idx = Array.from({ length: n }, (_, i) => i)
  const selV = SELO[s.selos[n] ?? 'nenhum']!
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Cartao titulo="Alimentação" valor={s.ext ? 'Externa (24 V)' : 'Bateria interna'} detalhe={`Bateria ${f0(s.bat)} %`} tom={s.ext ? undefined : 'danger'} />
        <Cartao titulo="Rede 4G" valor={s.comOk ? `${f0(s.sinal)} dBm` : 'Sem rede'} detalhe={`${s.fila} registo(s) na memória`} tom={s.comOk ? undefined : 'danger'} />
        <Cartao titulo="GNSS" valor={s.gpsOk ? `${s.sats} satélites` : 'Sem sinal'} detalhe={`${s.pos[0].toFixed(5)}, ${s.pos[1].toFixed(5)}`} tom={s.gpsOk ? undefined : 'danger'} />
        <Cartao titulo="Velocidade" valor={`${f0(s.v * 3.6)} km/h`} detalhe={`${f1(s.d / 1000)} de ${f1(s.total / 1000)} km`} />
        <Cartao titulo="IMU: aceleração" valor={`${f2(s.ax)} g`} detalhe={`lateral ${f2(s.ay)} g`} tom={s.ax <= -cfg.travagemG ? 'danger' : undefined} />
        <Cartao titulo="IMU: inclinação" valor={`${f1(s.tilt)}°`} detalhe={`vibração ${f2(s.vib)} g`} tom={s.tilt >= cfg.inclinacaoGraus ? 'danger' : undefined} />
        <Cartao titulo="Temperatura do produto" valor={`${f1(s.tempLida)} °C`} detalhe="Sonda de nível, compensação a 15 °C" />
        <Cartao titulo="Vapores (LEL)" valor={`${f1(s.gas)} %`} detalhe={`limite ${cfg.gasLel} %`} tom={s.gas >= cfg.gasLel ? 'danger' : undefined} />
        <Cartao titulo="Válvula de descarga" valor={s.valv ? 'Aberta' : 'Fechada'} detalhe={`Selo: ${selV.l}`} tom={s.valv && s.fase === 'transito' ? 'danger' : undefined} />
        <Cartao titulo="Peso de saída" valor={s.pesoSaida ? `${f0(s.pesoSaida)} kg` : '—'} detalhe="Referência do terminal" />
      </div>

      <div className="rounded-lg border border-line">
        <div className="border-b border-line px-3 py-2 text-xs font-semibold">Compartimentos</div>
        <ul className="divide-y divide-line/70">
          {idx.map((i) => {
            const decl = s.decl[i] ?? 0, est = s.est[i] ?? 0, lido = s.lido[i] ?? 0
            const dev = decl > 0 && est > 0 ? ((est - decl) / decl) * 100 : 0
            const fora = Math.abs(dev) > cfg.tolVolPct
            const selo = SELO[s.selos[i] ?? 'nenhum']!
            return (
              <li key={i} className="px-3 py-2">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-semibold">Compartimento {i + 1}</span>
                  <span className={`tnum ${fora ? 'font-semibold text-danger' : 'text-muted'}`}>{dev >= 0 ? '+' : ''}{f1(dev)} %</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                  <div className={`h-full ${fora ? 'bg-danger' : 'bg-brand'}`} style={{ width: `${Math.min(100, decl > 0 ? (est / decl) * 100 : 0)}%` }} />
                </div>
                <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-[11px] text-muted tnum">
                  <span>lido {f0(lido)} L</span>
                  <span>a 15 °C {f0(est)} L</span>
                  <span>declarado {f0(decl)} L</span>
                </div>
                <div className="mt-0.5 flex justify-between text-[11px]">
                  <span className={s.tampa[i] ? 'font-semibold text-danger' : 'text-muted'}>Tampa {s.tampa[i] ? 'aberta' : 'fechada'}</span>
                  <span className={selo.c}>Selo QR: {selo.l}</span>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}