import { useMemo, useState } from 'react'
import { Fingerprint, Plus, ShieldAlert, ShieldCheck, Siren } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import StatStrip from '@/components/ui/StatStrip'
import Tag from '@/components/ui/Tag'
import { postos } from '@/data/mock'
import { viaturas } from '@/data/cadastros'
import type { LatLng } from '@/data/geo'
import { haversine } from '@/lib/calc'
import { ago } from '@/lib/format'

interface Av { id: number; matricula: string; posto: string; min: number }

const P = (i: number) => postos[Math.min(i, postos.length - 1)]?.codigo ?? ''
const coord = (codigo: string): LatLng => {
  const p = postos.find((x) => x.codigo === codigo) ?? postos[0]
  if (!p) return [-8.84, 13.23]
  return [p.lat, p.lng]
}
const nomePosto = (codigo: string) => postos.find((p) => p.codigo === codigo)?.nome ?? codigo

const iniciais = (): Av[] => [
  { id: 1, matricula: 'LD-41-27-AC', posto: P(0), min: 480 },
  { id: 2, matricula: 'LD-41-27-AC', posto: P(2), min: 20 },
  { id: 3, matricula: 'LD-18-90-FD', posto: P(0), min: 200 },
  { id: 4, matricula: 'LD-18-90-FD', posto: P(1), min: 30 },
  { id: 5, matricula: 'BA-07-33-KL', posto: P(2), min: 300 },
  { id: 6, matricula: 'BA-07-33-KL', posto: P(3), min: 60 },
  { id: 7, matricula: 'LD-52-48-JB', posto: P(0), min: 100 },
]

export default function Identidade() {
  const [avs, setAvs] = useState<Av[]>(iniciais)
  const [velMax, setVelMax] = useState(100)
  const [mat, setMat] = useState('LD-52-48-JB')
  const [posto, setPosto] = useState(postos[0]?.codigo ?? '')
  const [min, setMin] = useState(10)
  const [matV, setMatV] = useState('LD-41-27-AC')
  const [vin, setVin] = useState('')
  const idRef = useState({ n: 100 })[0]

  const deteccoes = useMemo(() => {
    const porMat = new Map<string, Av[]>()
    for (const a of avs) porMat.set(a.matricula, [...(porMat.get(a.matricula) ?? []), a])
    const out: { mat: string; a: Av; b: Av; km: number; vel: number }[] = []
    porMat.forEach((lista, m) => {
      const ord = [...lista].sort((x, y) => y.min - x.min)
      for (let i = 1; i < ord.length; i++) {
        const a = ord[i - 1]
        const b = ord[i]
        if (a.posto === b.posto) continue
        const km = haversine(coord(a.posto), coord(b.posto))
        const h = (a.min - b.min) / 60
        const vel = h > 0 ? km / h : Infinity
        if (vel > velMax) out.push({ mat: m, a, b, km, vel })
      }
    })
    return out
  }, [avs, velMax])

  const ordenados = useMemo(() => [...avs].sort((x, y) => x.min - y.min), [avs])
  const matsSuspeitas = new Set(deteccoes.map((d) => d.mat))

  const adicionar = (m: string, p: string, mi: number) => {
    const limpa = m.trim().toUpperCase()
    if (!limpa) return
    setAvs((l) => [...l, { id: ++idRef.n, matricula: limpa, posto: p, min: Math.max(0, mi) }])
  }

  const cadastro = viaturas.find((v) => v.matricula === matV.trim().toUpperCase())
  const vinLimpo = vin.trim().toUpperCase()
  const resVin = !vinLimpo
    ? null
    : !cadastro
      ? { tom: 'danger' as const, texto: 'Matrícula não cadastrada. Transporte não confirmado.' }
      : cadastro.chassis.toUpperCase() === vinLimpo
        ? { tom: 'ok' as const, texto: 'Chassis corresponde ao cadastro da matrícula.' }
        : { tom: 'danger' as const, texto: 'Chassis não corresponde ao cadastro. Possível matrícula clonada ou documentação incorrecta.' }

  return (
    <>
      <PageHeader
        title="Anti-clonagem de matrículas"
        subtitle="Uma matrícula não prova a identidade da viatura. O sistema cruza avistamentos nos postos e o número de chassis para detectar clonagens."
        actions={
          <button className="btn btn-primary" onClick={() => { adicionar('LD-41-27-AC', P(0), 18) }}>
            <Siren className="size-4" /> Simular clonagem
          </button>
        }
      />

      <StatStrip
        items={[
          { label: 'Avistamentos registados', value: avs.length, icon: Fingerprint, tone: 'info' },
          { label: 'Matrículas analisadas', value: new Set(avs.map((a) => a.matricula)).size, icon: ShieldCheck, tone: 'ok' },
          { label: 'Viagens impossíveis', value: deteccoes.length, icon: ShieldAlert, tone: deteccoes.length ? 'danger' : 'ok' },
          { label: 'Matrículas suspeitas', value: matsSuspeitas.size, icon: Siren, tone: deteccoes.length ? 'warn' : 'ok' },
        ]}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <Section title="Detecções" subtitle="Velocidade implícita entre dois avistamentos consecutivos da mesma matrícula">
            {deteccoes.length === 0 ? (
              <div className="flex items-center gap-2 text-[13.5px] text-ok"><ShieldCheck className="size-4" /> Sem viagens impossíveis. Todos os avistamentos são fisicamente plausíveis.</div>
            ) : (
              <ul className="space-y-3">
                {deteccoes.map((d, i) => (
                  <li key={i} className="rounded-lg border border-danger/40 bg-danger/5 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="plate">{d.mat}</span>
                      <Tag tom="danger">Viagem impossível</Tag>
                      <span className="ml-auto font-mono text-[13px] font-semibold tnum text-danger">
                        {Number.isFinite(d.vel) ? `${Math.round(d.vel)} km/h` : 'simultâneo'}
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] text-muted">
                      Vista em <span className="text-ink font-medium">{nomePosto(d.a.posto)}</span> ({ago(d.a.min)}) e em{' '}
                      <span className="text-ink font-medium">{nomePosto(d.b.posto)}</span> ({ago(d.b.min)}): {Math.round(d.km)} km em {Math.max(0, d.a.min - d.b.min)} min.
                    </p>
                    <p className="mt-1.5 text-[11.5px] text-muted">Indicador de risco que justifica verificação do chassis. Não prova, por si só, que existe uma matrícula clonada.</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Avistamentos" subtitle="Leituras de matrícula nos postos de controlo" bodyClassName="p-0 mt-3">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-xs text-muted border-y border-line">
                    <th className="font-medium px-5 py-2.5">Matrícula</th>
                    <th className="font-medium px-3 py-2.5">Posto</th>
                    <th className="font-medium px-3 py-2.5">Quando</th>
                    <th className="font-medium px-5 py-2.5">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ordenados.map((a) => (
                    <tr key={a.id} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-2.5"><span className="plate !text-[11px] !py-0">{a.matricula}</span></td>
                      <td className="px-3 py-2.5">{nomePosto(a.posto)}</td>
                      <td className="px-3 py-2.5 text-muted">{ago(a.min)}</td>
                      <td className="px-5 py-2.5">{matsSuspeitas.has(a.matricula) ? <Tag tom="danger">Suspeita</Tag> : <Tag tom="ok">Plausível</Tag>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Registar avistamento">
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs text-muted">Matrícula</span>
                <input value={mat} onChange={(e) => setMat(e.target.value)} list="mats" className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 font-mono uppercase outline-none focus:border-brand" />
              </label>
              <datalist id="mats">{viaturas.map((v) => <option key={v.matricula} value={v.matricula} />)}</datalist>
              <label className="block">
                <span className="text-xs text-muted">Posto</span>
                <select value={posto} onChange={(e) => setPosto(e.target.value)} className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand">
                  {postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-xs text-muted">Há quantos minutos</span>
                <input type="number" min={0} value={min} onChange={(e) => setMin(Number(e.target.value))} className="mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] tnum outline-none focus:border-brand" />
              </label>
              <button className="btn w-full justify-center" onClick={() => adicionar(mat, posto, min)}><Plus className="size-4" /> Adicionar</button>
            </div>
            <div className="mt-5 pt-4 border-t border-line">
              <div className="flex items-center justify-between text-[13px]">
                <span className="font-semibold">Velocidade máxima plausível</span>
                <span className="font-mono tnum text-brand">{velMax} km/h</span>
              </div>
              <input type="range" min={60} max={160} step={5} value={velMax} onChange={(e) => setVelMax(Number(e.target.value))} className="mt-2 w-full accent-brand" />
            </div>
          </Section>

          <Section title="Verificar chassis" subtitle="Compara o VIN lido com o cadastro da matrícula">
            <div className="space-y-3">
              <input value={matV} onChange={(e) => setMatV(e.target.value)} list="mats" placeholder="Matrícula" className="block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 font-mono uppercase outline-none focus:border-brand" />
              <input value={vin} onChange={(e) => setVin(e.target.value)} placeholder="Chassis (VIN) lido na viatura" className="block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 font-mono text-[12.5px] uppercase outline-none focus:border-brand" />
              <div className="flex gap-2">
                <button className="btn flex-1 justify-center" onClick={() => cadastro && setVin(cadastro.chassis)}>Chassis correcto</button>
                <button className="btn flex-1 justify-center" onClick={() => setVin('WDB0000000L000000')}>Chassis diferente</button>
              </div>
              {resVin && (
                <div className={resVin.tom === 'ok' ? 'rounded-lg border border-ok/40 bg-ok/10 p-3 text-[13px] text-ok' : 'rounded-lg border border-danger/40 bg-danger/10 p-3 text-[13px] text-danger'}>
                  {resVin.texto}
                </div>
              )}
            </div>
          </Section>
        </div>
      </div>
    </>
  )
}