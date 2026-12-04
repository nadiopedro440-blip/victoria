import { useState } from 'react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import PistaOperacao from '@/components/PistaOperacao'
import MapaViagem from '@/components/MapaViagem'
import { EstadoBadge, RiscoBadge } from '@/components/ui/Badges'
import { operacoes } from '@/data/mock'
import { useDados } from '@/lib/dados'

export default function Mapa() {
  useDados()
  const [sel, setSel] = useState<string | null>(null)
  const ativas = operacoes.filter((o) => o.estado !== 'concluida')
  const atual = sel && ativas.some((o) => o.id === sel) ? sel : (ativas[0]?.id ?? null)

  return (
    <>
      <PageHeader title="Mapa e pista" subtitle="Trajeto em tempo real (GPS) e posição nos pontos lidos da pista." />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {atual ? (
            <>
              <MapaViagem id={atual} />
              <PistaOperacao id={atual} />
            </>
          ) : (
            <section className="card"><EstadoVazio titulo="Sem operações em curso" texto="Crie uma operação em Registos para a acompanhar aqui." acao={{ label: 'Ir para Registos', to: '/registos' }} /></section>
          )}
        </div>
        <Section title={`Operações (${ativas.length})`} subtitle="Seleccione para ver o trajeto" bodyClassName="p-0">
          {ativas.length === 0 && <div className="px-5 py-8 text-center text-[13px] text-muted">Sem operações em curso.</div>}
          <ul>
            {ativas.map((o) => (
              <li key={o.id}>
                <button onClick={() => setSel(o.id)} className={clsx('w-full text-left px-5 py-3 border-t border-line/70', atual === o.id ? 'bg-ink/[0.06]' : 'hover:bg-ink/[0.03]')}>
                  <div className="flex items-center justify-between gap-2"><span className="plate text-xs">{o.matricula}</span><RiscoBadge risco={o.risco} /></div>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-muted"><span className="truncate font-mono">{o.id}</span><EstadoBadge estado={o.estado} /></div>
                </button>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  )
}