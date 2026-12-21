import { useState } from 'react'
import { ChevronDown, ChevronUp, X } from 'lucide-react'
import type { Simulador, Snap, TipoOcorrencia } from '@/lib/simulacao/motor'

interface Rapida { tipo: TipoOcorrencia; nome: string; mov?: boolean; p: { comp?: number; litros?: number; minutos?: number; km?: number } }

const RAPIDAS: Rapida[] = [
  { tipo: 'desvio', nome: 'Desvio', mov: true, p: { km: 6, minutos: 25 } },
  { tipo: 'paragem', nome: 'Paragem', mov: true, p: { minutos: 25 } },
  { tipo: 'frenagem', nome: 'Travagem', mov: true, p: {} },
  { tipo: 'tampa', nome: 'Abrir tampa', p: { comp: 1, minutos: 15 } },
  { tipo: 'queda', nome: 'Retirar combustível', p: { comp: 1, litros: 400 } },
  { tipo: 'selo', nome: 'Rasgar selo', p: { comp: 1 } },
  { tipo: 'comunicacao', nome: 'Sem rede', p: { minutos: 10 } },
  { tipo: 'energia', nome: 'Corte de energia', p: { minutos: 15 } },
]

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

interface Props { simRef: { current: Simulador | null }; snap: Snap | null; ativa: boolean }

export default function BarraOcorrencias({ simRef, snap, ativa }: Props) {
  const [aberta, setAberta] = useState(true)
  if (!ativa) return null
  const emMov = (snap?.v ?? 0) > 1
  const ativas = simRef.current?.detalheAtivas() ?? []

  return (
    <div className="pointer-events-auto absolute left-3 right-3 top-12 z-[1100] max-w-[calc(100%-1.5rem)] rounded-lg bg-black/70 text-white backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wide">Ocorrências</span>
        <button type="button" aria-label={aberta ? 'Recolher' : 'Abrir'} className="rounded p-1 hover:bg-white/10" onClick={() => setAberta((v) => !v)}>
          {aberta ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
      {aberta && (
        <div className="space-y-2 px-3 pb-2.5">
          <div className="flex flex-wrap gap-1.5">
            {RAPIDAS.map((r) => (
              <button key={r.tipo} type="button" disabled={!!r.mov && !emMov}
                title={r.mov && !emMov ? 'Requer a viatura em movimento' : r.nome}
                className="rounded-md bg-white/15 px-2.5 py-1 text-[12px] font-medium hover:bg-white/25 disabled:opacity-40"
                onClick={() => simRef.current?.injetar(r.tipo, r.p)}>{r.nome}</button>
            ))}
            {snap?.aguarda && (
              <button type="button" className="rounded-md bg-brand px-2.5 py-1 text-[12px] font-semibold" onClick={() => simRef.current?.autorizar()}>Fiscal autoriza</button>
            )}
          </div>
          {ativas.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-white/15 pt-2">
              {ativas.map((a) => (
                <span key={a.chave} className="inline-flex items-center gap-1.5 rounded-full bg-orange-600/80 py-0.5 pl-2.5 pr-1 text-[11.5px]">
                  {a.nome} <span className="font-mono tabular-nums opacity-80">{mmss(a.resta)}</span>
                  <button type="button" aria-label="Terminar" className="rounded-full p-0.5 hover:bg-black/20" onClick={() => simRef.current?.terminarUma(a.chave)}><X size={12} /></button>
                </span>
              ))}
              <button type="button" className="rounded-full bg-white/15 px-2 py-0.5 text-[11.5px] hover:bg-white/25" onClick={() => simRef.current?.terminarOcorrencias()}>Terminar todas</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}