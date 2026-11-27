import { useMemo, useState } from 'react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { postos } from '@/data/mock'
import { fiscais } from '@/data/cadastros'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const TIPOS = [
  { id: 'todas', label: 'Todas as anomalias', m: 1, s: 0 },
  { id: 'desvio', label: 'Desvio de percurso', m: 0.8, s: 11 },
  { id: 'posto', label: 'Passagem sem validação', m: 0.7, s: 23 },
  { id: 'comunicacao', label: 'Perda de comunicação', m: 0.6, s: 37 },
  { id: 'abertura', label: 'Abertura não prevista', m: 0.4, s: 51 },
]
const rng = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
const TURNOS = [
  { id: 'Manhã', horas: rng(6, 13) },
  { id: 'Tarde', horas: rng(14, 21) },
  { id: 'Noite', horas: [22, 23, ...rng(0, 5)] },
]
const rand = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return x - Math.floor(x)
}
const valor = (d: number, h: number, m: number, s: number) => {
  const noite = h >= 22 || h <= 4 ? 1 : h <= 6 || h >= 19 ? 0.5 : 0.15
  const fds = d >= 5 ? 1.35 : 1
  return Math.round((1 + 9 * noite * fds + 3 * rand(d * 24 + h + s)) * m)
}

export default function Calor() {
  const [tipo, setTipo] = useState('todas')
  const t = TIPOS.find((x) => x.id === tipo) ?? TIPOS[0]

  const mat = useMemo(() => DIAS.map((_, d) => rng(0, 23).map((h) => valor(d, h, t.m, t.s))), [t])
  const max = Math.max(...mat.flat(), 1)
  const total = mat.flat().reduce((a, b) => a + b, 0)
  const porHora = rng(0, 23).map((h) => mat.reduce((s, linha) => s + linha[h], 0))
  const porDia = mat.map((l) => l.reduce((a, b) => a + b, 0))
  const horaTop = porHora.indexOf(Math.max(...porHora))
  const diaTop = porDia.indexOf(Math.max(...porDia))

  const cobertura = useMemo(() => {
    const demanda = TURNOS.map((tn) => tn.horas.reduce((s, h) => s + porHora[h], 0) / tn.horas.length)
    const cel = postos.flatMap((p, pi) =>
      TURNOS.map((tn, ti) => ({
        posto: p,
        turno: tn.id,
        raw: demanda[ti] * (0.6 + 0.8 * rand(pi + 3)),
        cob: fiscais.filter((f) => f.posto === p.codigo && f.estado === 'ativo' && f.turno.startsWith(tn.id)),
      })),
    )
    const maxRaw = Math.max(...cel.map((c) => c.raw), 1)
    return cel.map((c) => {
      const idx = Math.round((100 * c.raw) / maxRaw)
      const estado = c.cob.length === 0 && idx >= 45 ? 'descoberto' : c.cob.length >= 1 && idx < 30 ? 'folga' : 'ok'
      return { ...c, idx, estado }
    })
  }, [porHora])

  const lacunas = cobertura.filter((c) => c.estado === 'descoberto').sort((a, b) => b.idx - a.idx).slice(0, 4)
  const folgas = cobertura.filter((c) => c.estado === 'folga')
  const sugestoes = lacunas.map((l, i) => {
    const f = folgas[i]
    return f
      ? `Reforçar ${l.posto.codigo} no turno ${l.turno.toLowerCase()} com ${f.cob[0].nome} (hoje no ${f.posto.codigo}, turno ${f.turno.toLowerCase()}, com procura baixa).`
      : `Reforçar ${l.posto.codigo} no turno ${l.turno.toLowerCase()}. Não há fiscal com folga, pelo que requer pessoal adicional.`
  })

  const pad = (h: number) => String(h).padStart(2, '0')

  return (
    <>
      <PageHeader
        title="Mapa de calor e cobertura"
        subtitle="Quando as anomalias ocorrem e se os postos têm fiscais nos turnos de maior procura. Dados simulados para demonstração."
        actions={
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand">
            {TIPOS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3 mb-4">
        <div className="card p-4"><div className="text-xs text-muted">Anomalias na semana</div><div className="mt-1 text-3xl font-bold tnum" style={{ fontFamily: 'var(--font-display)' }}>{total}</div></div>
        <div className="card p-4"><div className="text-xs text-muted">Hora de maior incidência</div><div className="mt-1 text-3xl font-bold tnum" style={{ fontFamily: 'var(--font-display)' }}>{pad(horaTop)}h</div></div>
        <div className="card p-4"><div className="text-xs text-muted">Dia de maior incidência</div><div className="mt-1 text-3xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>{DIAS[diaTop]}</div></div>
      </div>

      <Section title="Anomalias por dia e hora" subtitle="Quanto mais escuro, maior o número de ocorrências">
        <div className="overflow-x-auto">
          <div className="min-w-[640px]" style={{ display: 'grid', gridTemplateColumns: '40px repeat(24, minmax(0, 1fr))', gap: 3 }}>
            <div />
            {rng(0, 23).map((h) => (
              <div key={h} className="text-center text-[10px] text-muted">{h % 3 === 0 ? pad(h) : ''}</div>
            ))}
            {DIAS.map((dia, d) => (
              <div key={dia} className="contents">
                <div className="text-[11.5px] text-muted flex items-center">{dia}</div>
                {mat[d].map((v, h) => (
                  <div
                    key={h}
                    title={`${dia} ${pad(h)}h: ${v} anomalia(s)`}
                    className="h-7 rounded-[4px]"
                    style={{ background: `rgba(222, 82, 14, ${0.06 + 0.9 * (v / max)})` }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-muted">Padrão de demonstração. No sistema real vem da telemetria e dos registos de fiscalização.</p>
      </Section>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Section className="xl:col-span-2" title="Cobertura dos postos por turno" subtitle="Procura de fiscalização contra fiscais activos" bodyClassName="p-0 mt-3">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="text-xs text-muted border-y border-line">
                  <th className="font-medium px-5 py-2.5">Posto</th>
                  {TURNOS.map((tn) => <th key={tn.id} className="font-medium px-3 py-2.5">{tn.id}</th>)}
                </tr>
              </thead>
              <tbody>
                {postos.map((p) => (
                  <tr key={p.codigo} className="border-b border-line/70 last:border-0">
                    <td className="px-5 py-3">
                      <div className="font-semibold">{p.nome}</div>
                      <div className="text-[11.5px] text-muted font-mono">{p.codigo}</div>
                    </td>
                    {TURNOS.map((tn) => {
                      const c = cobertura.find((x) => x.posto.codigo === p.codigo && x.turno === tn.id)
                      if (!c) return <td key={tn.id} />
                      return (
                        <td key={tn.id} className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Tag tom={c.estado === 'descoberto' ? 'danger' : c.estado === 'folga' ? 'info' : 'ok'}>
                              {c.estado === 'descoberto' ? 'Descoberto' : c.estado === 'folga' ? 'Folga' : 'Adequado'}
                            </Tag>
                            <span className="text-[11.5px] text-muted tnum">{c.cob.length} fiscal · procura {c.idx}</span>
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Sugestões de reforço" subtitle="Para reduzir os turnos descobertos">
          <ul className="space-y-3">
            {sugestoes.length === 0 && <li className="text-[13px] text-muted">Sem lacunas de cobertura nos turnos de maior procura.</li>}
            {sugestoes.map((s, i) => (
              <li key={i} className={clsx('text-[13px] rounded-lg border border-line bg-elevated/50 p-3')}>{s}</li>
            ))}
          </ul>
          <p className="mt-4 text-[11.5px] text-muted">Sugestão de apoio ao planeamento. A escala é decidida pela entidade responsável.</p>
        </Section>
      </div>
    </>
  )
}