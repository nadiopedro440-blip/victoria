import { useState } from 'react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import PistaOperacao from '@/components/PistaOperacao'
import OperationsMap from '@/components/map/OperationsMap'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes, postos } from '@/data/mock'
import { useDados } from '@/lib/dados'

export default function Mapa() {
  useDados()
  const [sel, setSel] = useState<string | null>(null)
  const ativas = operacoes.filter((o) => o.estado !== 'concluida')
  const atual = sel && ativas.some((o) => o.id === sel) ? sel : (ativas[0]?.id ?? null)

  return (
    <>
      <PageHeader title="Pista e postos" subtitle="Posição de cada camião nos pontos lidos pelo dispositivo, e postos de controlo." />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {atual ? (
            <PistaOperacao id={atual} />
          ) : (
            <section className="card"><EstadoVazio titulo="Sem operações em curso" texto="Crie uma operação em Registos para a ver na pista." acao={{ label: 'Ir para Registos', to: '/registos' }} /></section>
          )}
          <Section title="Postos de controlo" subtitle="Localização dos postos registados" bodyClassName="p-0">
            {postos.length === 0 ? (
              <EstadoVazio titulo="Sem postos registados" texto="Registe o primeiro posto para o ver no mapa." acao={{ label: 'Registar posto', to: '/registos' }} />
            ) : (
              <div className="relative h-[340px] overflow-hidden rounded-b-[10px]">
                <OperationsMap items={[]} progresso={{}} selectedId={null} onSelect={() => {}} postos={postos} />
              </div>
            )}
          </Section>
        </div>

        <Section title={`Operações (${ativas.length})`} subtitle="Seleccione para ver a pista" bodyClassName="p-0">
          {ativas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem operações em curso.</div>}
          <ul>
            {ativas.map((o) => (
              <li key={o.id}>
                <button onClick={() => setSel(o.id)} className={clsx('w-full text-left px-5 py-3 border-t border-line/70', atual === o.id ? 'bg-ink/[0.06]' : 'hover:bg-ink/[0.03]')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="plate text-xs">{o.matricula}</span>
                    <RiscoBadge risco={o.risco} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-muted">
                    <span className="truncate font-mono">{o.id}</span>
                    <EstadoBadge estado={o.estado} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}