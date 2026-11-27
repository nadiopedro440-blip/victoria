import { useMemo, useState } from 'react'
import { Check, Lock, LockOpen, RotateCcw, SkipForward, X } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import Medidor from '@/components/ui/Medidor'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes } from '@/data/mock'
import { avaliar, SINAIS_BASE } from '@/lib/risco'
import { litros } from '@/lib/format'

const ops = operacoes.filter((o) => o.estado !== 'concluida' && o.postosTotal > 0)

export default function Selos() {
  const [opId, setOpId] = useState(ops[0]?.id ?? '')
  const op = ops.find((o) => o.id === opId) ?? ops[0]
  const [verif, setVerif] = useState<Record<string, number>>({})
  const [rompidos, setRompidos] = useState<Record<string, number>>({})

  const v = op ? verif[op.id] ?? op.postosValidados : 0
  const ncomp = op ? Math.max(2, Math.min(4, Math.ceil(op.litros / 10000))) : 0
  const comps = Array.from({ length: ncomp }, (_, c) => c)
  const cps = op ? Array.from({ length: op.postosTotal }, (_, k) => k) : []

  const estadoCel = (k: number, c: number): 'pendente' | 'integro' | 'violado' => {
    if (!op || k >= v) return 'pendente'
    const r = rompidos[`${op.id}|${c}`]
    return r !== undefined && k >= r ? 'violado' : 'integro'
  }

  const detectados = comps.filter((c) => cps.some((k) => estadoCel(k, c) === 'violado'))
  const av = useMemo(() => avaliar({ ...SINAIS_BASE, aberturas: detectados.length }), [detectados.length])

  if (!op) return <div className="card p-10 text-center text-muted">Sem operações activas.</div>

  const selo = (c: number) => `SL-${op.id.slice(-4)}-${c + 1}`
  const romper = (c: number) => setRompidos((r) => ({ ...r, [`${op.id}|${c}`]: v }))
  const avancar = () => setVerif((x) => ({ ...x, [op.id]: Math.min(v + 1, op.postosTotal) }))
  const repor = () => {
    setVerif((x) => ({ ...x, [op.id]: op.postosValidados }))
    setRompidos((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !k.startsWith(`${op.id}|`))))
  }

  return (
    <>
      <PageHeader
        title="Selos electrónicos"
        subtitle="Cada compartimento tem um selo registado na origem. Em cada posto o fiscal confirma que o selo se mantém íntegro, o que cria a cadeia de custódia."
        actions={
          <select value={op.id} onChange={(e) => setOpId(e.target.value)} className="rounded-lg border border-line bg-elevated px-3 py-2 text-[13px] outline-none focus:border-brand">
            {ops.map((o) => <option key={o.id} value={o.id}>{o.matricula} · {o.id}</option>)}
          </select>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2 space-y-4">
          <Section
            title={op.matricula}
            subtitle={`${op.id} · ${op.combustivel} · ${litros(op.litros)}`}
            right={<div className="flex items-center gap-2"><EstadoBadge estado={op.estado} /><RiscoBadge risco={op.risco} /></div>}
          >
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={v >= op.postosTotal} onClick={avancar}>
                <SkipForward className="size-4" /> Verificar no próximo posto
              </button>
              <button className="btn" onClick={repor}><RotateCcw className="size-4" /> Repor</button>
            </div>
            <p className="mt-3 text-xs text-muted">Posto {Math.min(v + 1, op.postosTotal)} de {op.postosTotal}. Simule um rompimento num selo e depois avance até ao posto seguinte para o detectar.</p>
          </Section>

          <Section title="Cadeia de custódia" subtitle="Verificação de cada selo em cada posto" bodyClassName="p-0 mt-3">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-xs text-muted border-y border-line">
                    <th className="font-medium px-5 py-2.5">Selo</th>
                    {cps.map((k) => <th key={k} className="font-medium px-3 py-2.5 text-center">Posto {k + 1}</th>)}
                    <th className="font-medium px-5 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {comps.map((c) => (
                    <tr key={c} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-3">
                        <div className="font-mono font-semibold">{selo(c)}</div>
                        <div className="text-[11.5px] text-muted">Compartimento {c + 1}</div>
                      </td>
                      {cps.map((k) => {
                        const e = estadoCel(k, c)
                        return (
                          <td key={k} className="px-3 py-3 text-center">
                            {e === 'integro' && <span className="inline-grid place-items-center size-7 rounded-full bg-ok/15 text-ok"><Check className="size-4" /></span>}
                            {e === 'violado' && <span className="inline-grid place-items-center size-7 rounded-full bg-danger/15 text-danger"><X className="size-4" /></span>}
                            {e === 'pendente' && <span className="text-muted">·</span>}
                          </td>
                        )
                      })}
                      <td className="px-5 py-3 text-right">
                        <button className={clsx('btn !py-1.5 !text-xs', rompidos[`${op.id}|${c}`] !== undefined && 'opacity-50')} disabled={rompidos[`${op.id}|${c}`] !== undefined} onClick={() => romper(c)}>
                          <LockOpen className="size-3.5" /> Simular rompimento
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Impacto no risco" subtitle="Cada selo violado conta como abertura não prevista">
            <Medidor score={av.score} nivel={av.nivel} />
            <div className="mt-2 flex justify-center"><RiscoBadge risco={av.nivel} /></div>
            <p className="mt-3 text-center text-[13px] text-muted">{av.acao}</p>
          </Section>

          <Section title="Estado dos selos">
            <ul className="space-y-2.5">
              {comps.map((c) => {
                const viol = detectados.includes(c)
                return (
                  <li key={c} className="flex items-center justify-between text-[13px]">
                    <span className="flex items-center gap-2">
                      {viol ? <LockOpen className="size-4 text-danger" /> : <Lock className="size-4 text-ok" />}
                      <span className="font-mono">{selo(c)}</span>
                    </span>
                    <span className={viol ? 'font-semibold text-danger' : 'text-ok'}>{viol ? 'Violado' : 'Íntegro'}</span>
                  </li>
                )
              })}
            </ul>
            <p className="mt-4 pt-3 border-t border-line text-[11.5px] text-muted">
              Um selo violado é um indicador que exige verificação física. Não prova, por si só, que houve retirada de combustível.
            </p>
          </Section>
        </div>
      </div>
    </>
  )
}