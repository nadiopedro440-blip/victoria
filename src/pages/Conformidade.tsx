import { useMemo } from 'react'
import { Download, Medal, OctagonX, ShieldCheck, TriangleAlert } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Tag, { type Tom } from '@/components/ui/Tag'
import { alertas } from '@/data/mock'
import { dispositivoDe, transportadoras, viaturas } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'
import type { Risco } from '@/types'

const LIC = { valida: 100, a_expirar: 60, suspensa: 0 } as const
const PESO_ALERTA: Record<Risco, number> = { critico: 30, elevado: 20, moderado: 10, baixo: 5 }

function grau(score: number): { letra: string; tom: Tom; acao: string } {
  if (score >= 85) return { letra: 'A', tom: 'ok', acao: 'Fiscalização normal.' }
  if (score >= 70) return { letra: 'B', tom: 'info', acao: 'Fiscalização normal, com acompanhamento.' }
  if (score >= 50) return { letra: 'C', tom: 'warn', acao: 'Fiscalização reforçada nos postos.' }
  return { letra: 'D', tom: 'danger', acao: 'Prioridade de auditoria e verificação documental.' }
}

function Barra({ label, valor }: { label: string; valor: number }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-muted">{label}</span>
        <span className="font-mono tnum">{valor}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-line overflow-hidden">
        <div className="bar-grow h-full rounded-full bg-brand" style={{ width: `${valor}%` }} />
      </div>
    </div>
  )
}

export default function Conformidade() {
  const linhas = useMemo(
    () =>
      transportadoras
        .map((t) => {
          const vs = viaturas.filter((v) => v.transportadora === t.nome)
          const mats = new Set(vs.map((v) => v.matricula))
          const als = alertas.filter((a) => mats.has(a.matricula))
          const licenca = LIC[t.estado]
          const ocorrencias = 100 - Math.min(100, als.reduce((s, a) => s + PESO_ALERTA[a.risco], 0))
          const equipamento = vs.length
            ? Math.round((100 * vs.filter((v) => {
                const d = dispositivoDe(v.matricula)
                return d && d.ultimaComunicacaoMin < 15 && d.integridade === 'integro'
              }).length) / vs.length)
            : 70
          const cobertura = vs.length ? Math.round((100 * vs.filter((v) => v.dispositivo).length) / vs.length) : 70
          const score = Math.round(0.3 * licenca + 0.3 * ocorrencias + 0.25 * equipamento + 0.15 * cobertura)
          return { t, vs: vs.length, alertas: als.length, licenca, ocorrencias, equipamento, cobertura, score, g: grau(score) }
        })
        .sort((a, b) => a.score - b.score),
    [],
  )

  const pior = linhas[0]

  return (
    <>
      <PageHeader
        title="Conformidade das transportadoras"
        subtitle="Pontuação de apoio à priorização das fiscalizações. Não é uma sanção, e serve para decidir onde olhar primeiro."
        actions={
          <button
            className="btn"
            onClick={() =>
              exportCsv(
                'conformidade.csv',
                linhas.map((l) => ({
                  transportadora: l.t.nome, pontuacao: l.score, grau: l.g.letra, licenca: l.licenca, ocorrencias: l.ocorrencias,
                  equipamento: l.equipamento, cobertura: l.cobertura, alertas_abertos: l.alertas, acao: l.g.acao,
                })),
              )
            }
          >
            <Download className="size-4" /> Exportar CSV
          </button>
        }
      />

      <StatStrip
        items={[
          { label: 'Transportadoras avaliadas', value: linhas.length, icon: Medal, tone: 'info' },
          { label: 'Grau A ou B', value: linhas.filter((l) => l.g.letra === 'A' || l.g.letra === 'B').length, icon: ShieldCheck, tone: 'ok' },
          { label: 'Grau C', value: linhas.filter((l) => l.g.letra === 'C').length, icon: TriangleAlert, tone: 'warn' },
          { label: 'Grau D', value: linhas.filter((l) => l.g.letra === 'D').length, icon: OctagonX, tone: 'danger' },
        ]}
      />

      <section className="card hero-day p-5 mb-4">
        <div className="text-xs text-muted">Prioridade de fiscalização</div>
        <div className="mt-1 text-[17px] font-semibold">
          {pior.t.nome} tem a pontuação mais baixa ({pior.score}). {pior.g.acao}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {linhas.map((l) => (
          <div key={l.t.id} className="card card-hover p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-semibold truncate">{l.t.nome}</div>
                <div className="text-[11.5px] text-muted font-mono">{l.t.id} · {l.vs} viatura(s) cadastrada(s)</div>
              </div>
              <Tag tom={l.g.tom}>Grau {l.g.letra}</Tag>
            </div>
            <div className="mt-4 flex items-end gap-2">
              <div className="text-[40px] leading-none font-bold tnum" style={{ fontFamily: 'var(--font-display)' }}>{l.score}</div>
              <div className="pb-1 text-xs text-muted">de 100</div>
            </div>
            <div className="mt-4 space-y-3">
              <Barra label="Licenciamento" valor={l.licenca} />
              <Barra label="Ocorrências" valor={l.ocorrencias} />
              <Barra label="Equipamento íntegro e online" valor={l.equipamento} />
              <Barra label="Cobertura de equipamento" valor={l.cobertura} />
            </div>
            <div className="mt-4 pt-3 border-t border-line text-[12.5px] text-muted">
              {l.alertas} alerta(s) aberto(s) · {l.g.acao}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs text-muted">
        Pesos: licenciamento 30%, ocorrências 30%, equipamento 25%, cobertura 15%. Serão configuráveis e definidos com as entidades competentes.
      </p>
    </>
  )
}