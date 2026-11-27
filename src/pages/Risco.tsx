import { useMemo, useState } from 'react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Medidor from '@/components/ui/Medidor'
import { RiscoBadge } from '@/components/ui/Badges'
import { avaliar, SINAIS_BASE, type Sinais } from '@/lib/risco'

const PRESETS: { label: string; s: Sinais }[] = [
  { label: 'Operação normal', s: SINAIS_BASE },
  { label: 'Desvio de percurso', s: { ...SINAIS_BASE, desvioKm: 4.5 } },
  { label: 'Viatura não registada', s: { ...SINAIS_BASE, viaturaNaoRegistada: true } },
  { label: 'Cenário do documento', s: { ...SINAIS_BASE, aberturas: 1, desvioKm: 3.2, variacaoPesoPct: 3.2 } },
  { label: 'Equipamento manipulado', s: { ...SINAIS_BASE, semComunicacaoMin: 45, integridade: 'violado', hardwareInconsistente: true } },
  { label: 'Tudo ao mesmo tempo', s: { desvioKm: 6, semComunicacaoMin: 60, aberturas: 2, variacaoPesoPct: 5, postoSemValidacao: true, hardwareInconsistente: true, viaturaNaoRegistada: false, diferencaEntregaPct: 2, integridade: 'violado' } },
]

function Slider({ label, value, min, max, step, unit, onChange }: {
  label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void
}) {
  return (
    <div className="py-3 border-b border-line/70 last:border-0">
      <div className="flex items-center justify-between text-[13px]">
        <span className="font-semibold">{label}</span>
        <span className="font-mono tnum text-brand">{String(value).replace('.', ',')} {unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-brand" />
    </div>
  )
}

function Chave({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="py-3 border-b border-line/70 last:border-0 flex items-center justify-between gap-4">
      <span className="text-[13px] font-semibold">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={clsx('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}
      >
        <span className={clsx('absolute top-0.5 size-5 rounded-full bg-white transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
    </div>
  )
}

export default function Risco() {
  const [s, setS] = useState<Sinais>(SINAIS_BASE)
  const av = useMemo(() => avaliar(s), [s])
  const set = <K extends keyof Sinais>(k: K, v: Sinais[K]) => setS((x) => ({ ...x, [k]: v }))
  const ordenadas = [...av.contribuicoes].sort((a, b) => b.pontos - a.pontos)

  return (
    <>
      <PageHeader
        title="Simulador de risco"
        subtitle="Cada ponto tem uma razão visível. Altere os sinais e veja como a pontuação e o nível de risco mudam."
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.label} className="btn" onClick={() => setS(p.s)}>{p.label}</button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Section title="Sinais" subtitle="Dados que o motor de conciliação cruza" bodyClassName="px-5 pb-3">
          <Slider label="Desvio do percurso" value={s.desvioKm} min={0} max={10} step={0.5} unit="km" onChange={(v) => set('desvioKm', v)} />
          <Slider label="Tempo sem comunicação" value={s.semComunicacaoMin} min={0} max={120} step={5} unit="min" onChange={(v) => set('semComunicacaoMin', v)} />
          <Slider label="Aberturas não previstas" value={s.aberturas} min={0} max={5} step={1} unit="" onChange={(v) => set('aberturas', v)} />
          <Slider label="Variação de peso" value={s.variacaoPesoPct} min={0} max={10} step={0.1} unit="%" onChange={(v) => set('variacaoPesoPct', v)} />
          <Slider label="Diferença na entrega" value={s.diferencaEntregaPct} min={0} max={3} step={0.1} unit="%" onChange={(v) => set('diferencaEntregaPct', v)} />
          <Chave label="Posto ultrapassado sem validação" checked={s.postoSemValidacao} onChange={(v) => set('postoSemValidacao', v)} />
          <Chave label="Matrícula e equipamento inconsistentes" checked={s.hardwareInconsistente} onChange={(v) => set('hardwareInconsistente', v)} />
          <Chave label="Viatura não registada" checked={s.viaturaNaoRegistada} onChange={(v) => set('viaturaNaoRegistada', v)} />
          <div className="py-3 flex items-center justify-between gap-4">
            <span className="text-[13px] font-semibold">Integridade do equipamento</span>
            <select
              value={s.integridade}
              onChange={(e) => set('integridade', e.target.value as Sinais['integridade'])}
              className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand"
            >
              <option value="integro">Íntegro</option>
              <option value="suspeito">Suspeito</option>
              <option value="violado">Possível manipulação</option>
            </select>
          </div>
        </Section>

        <Section title="Resultado" subtitle="Pontuação e acção recomendada">
          <Medidor score={av.score} nivel={av.nivel} />
          <div className="mt-2 flex justify-center"><RiscoBadge risco={av.nivel} /></div>
          <p className="mt-4 text-center text-[13.5px]">{av.acao}</p>
          <div className="mt-5 grid grid-cols-4 gap-1.5 text-center text-[10.5px] text-muted">
            <div className="rounded-md border border-line py-1.5">Baixo<br />0–19</div>
            <div className="rounded-md border border-line py-1.5">Moderado<br />20–44</div>
            <div className="rounded-md border border-line py-1.5">Elevado<br />45–69</div>
            <div className="rounded-md border border-line py-1.5">Crítico<br />70+</div>
          </div>
          <p className="mt-5 pt-4 border-t border-line text-xs text-muted">
            Regras configuráveis, com pesos definidos tecnicamente. Numa fase avançada, modelos de IA podem acrescentar padrões históricos. A decisão final continua a pertencer ao fiscal ou à autoridade competente.
          </p>
        </Section>

        <Section title="Porquê esta pontuação" subtitle="Contribuição de cada regra">
          <ul className="space-y-3">
            {ordenadas.map((c) => (
              <li key={c.id} className={clsx(c.pontos === 0 && 'opacity-50')}>
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-medium">{c.regra}</span>
                  <span className="font-mono tnum text-muted">{c.pontos}/{c.max}</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-line overflow-hidden">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(c.pontos / c.max) * 100}%` }} />
                </div>
                <div className="mt-1 text-[11.5px] text-muted">{c.explicacao}</div>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}