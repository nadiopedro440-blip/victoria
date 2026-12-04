import { useEffect, useMemo, useState } from 'react'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge } from '@/components/ui/Badges'
import { supabase } from '@/lib/supabase'
import { useDados } from '@/lib/dados'
import type { EstadoOperacao } from '@/types'

interface Ponto { ordem: number; tag: string; nome: string; tipo: string; passado_em: string | null }
interface Rel {
  operacao: { estado: string; ponto_atual: number }
  percurso: Ponto[]
  eventos: { tipo: string; detalhe: string | null }[]
}

const W = 760
const H = 210
const curto = (s: string) => (s.length > 16 ? s.slice(0, 15) + '…' : s)

export default function PistaOperacao({ id }: { id: string }) {
  const versao = useDados()
  const [rel, setRel] = useState<Rel | null>(null)

  useEffect(() => {
    let vivo = true
    void supabase.rpc('relatorio_viagem', { p_operacao: id }).then(({ data }) => {
      if (vivo) setRel((data as Rel | null) ?? null)
    })
    return () => { vivo = false }
  }, [id, versao])

  const g = useMemo(() => {
    if (!rel || rel.percurso.length < 2) return null
    const n = rel.percurso.length
    const pts = rel.percurso.map((p, i) => ({ ...p, x: 50 + (i * (W - 100)) / (n - 1), y: 80 + Math.sin(i * 1.15) * 28 }))
    let d = `M ${pts[0]!.x} ${pts[0]!.y}`
    for (let i = 1; i < n - 1; i++) {
      const a = pts[i]!
      const b = pts[i + 1]!
      d += ` Q ${a.x} ${a.y} ${(a.x + b.x) / 2} ${(a.y + b.y) / 2}`
    }
    d += ` L ${pts[n - 1]!.x} ${pts[n - 1]!.y}`
    return { pts, d, n }
  }, [rel])

  if (!rel || rel.percurso.length === 0) return null
  const estado = rel.operacao.estado
  const atual = g ? (estado === 'concluida' ? g.n - 1 : Math.min(rel.operacao.ponto_atual, g.n - 1)) : 0
  const desvios = Array.from(new Set(rel.eventos.filter((e) => e.tipo === 'posto' && (e.detalhe ?? '').startsWith('Desvio')).map((e) => e.detalhe ?? '')))
  const corCamiao = estado === 'retida' ? 'var(--color-danger)' : estado === 'em_fiscalizacao' || estado === 'com_anomalia' ? 'var(--color-warn)' : 'var(--color-brand)'

  return (
    <Section title="Pista" subtitle="Posição do camião nos pontos lidos pelo dispositivo" right={<EstadoBadge estado={estado as EstadoOperacao} />}>
      {!g ? (
        <EstadoVazio titulo="Sem rota atribuída" texto="Crie a operação com uma rota autorizada para ver a pista." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[560px] h-auto" role="img" aria-label="Pista da operação">
              <path d={g.d} fill="none" stroke="var(--color-line)" strokeWidth="10" strokeLinecap="round" />
              <path d={g.d} fill="none" stroke="var(--color-surface)" strokeWidth="2" strokeDasharray="6 8" strokeLinecap="round" />

              {desvios.length > 0 && (
                <g>
                  <line x1={g.pts[atual]!.x} y1={g.pts[atual]!.y} x2={g.pts[atual]!.x + 50} y2={g.pts[atual]!.y + 58} stroke="var(--color-danger)" strokeWidth="3" strokeDasharray="5 5" />
                  <circle cx={g.pts[atual]!.x + 50} cy={g.pts[atual]!.y + 58} r="6" fill="var(--color-danger)" />
                  <text x={g.pts[atual]!.x + 50} y={g.pts[atual]!.y + 78} textAnchor="middle" fontSize="10" fill="var(--color-danger)">{curto(desvios[0]!.replace('Desvio: ', ''))}</text>
                </g>
              )}

              {g.pts.map((p, i) => {
                const cor = i < atual ? 'var(--color-ok)' : i === atual ? corCamiao : 'var(--color-line)'
                const dy = i % 2 === 0 ? 26 : 40
                return (
                  <g key={p.tag}>
                    {p.tipo === 'posto' ? (
                      <rect x={p.x - 8} y={p.y - 8} width="16" height="16" rx="4" fill={cor} stroke="var(--color-surface)" strokeWidth="2" />
                    ) : (
                      <circle cx={p.x} cy={p.y} r="8" fill={cor} stroke="var(--color-surface)" strokeWidth="2" />
                    )}
                    <text x={p.x} y={p.y + dy} textAnchor="middle" fontSize="10" fill="var(--color-muted)">{curto(p.nome)}</text>
                  </g>
                )
              })}

              <g transform={`translate(${g.pts[atual]!.x} ${g.pts[atual]!.y - 28})`}>
                <rect x="-12" y="-7" width="24" height="13" rx="3" fill={corCamiao} />
                <rect x="6" y="-4" width="6" height="7" rx="1.5" fill="#fff" opacity="0.85" />
                <circle cx="-6" cy="7" r="2.6" fill="var(--color-ink)" />
                <circle cx="6" cy="7" r="2.6" fill="var(--color-ink)" />
              </g>
            </svg>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
            <span>Posição: <span className="text-ink font-medium">{g.pts[atual]!.nome}</span></span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-ok" /> Passado</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-line" /> Por passar</span>
            {desvios.length > 0 && <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-danger" /> Desvio registado</span>}
          </div>
        </>
      )}
    </Section>
  )
}