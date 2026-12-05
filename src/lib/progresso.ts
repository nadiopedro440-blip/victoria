import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useDados } from '@/lib/dados'

export interface Progresso {
  saida: Set<string>
  destino: Set<string>
  selos: Record<string, number>
}

// o que já foi feito em cada operação: pesagem de saída, pesagem de destino e nº de selos aplicados
export function useProgresso(): Progresso {
  const versao = useDados()
  const [p, setP] = useState<Progresso>({ saida: new Set(), destino: new Set(), selos: {} })
  useEffect(() => {
    let vivo = true
    void Promise.all([
      supabase.from('pesagens').select('operacao_id, tipo'),
      supabase.from('selos').select('operacao_id'),
    ]).then(([a, b]) => {
      if (!vivo) return
      const saida = new Set<string>()
      const destino = new Set<string>()
      for (const r of (a.data ?? []) as { operacao_id: string; tipo: string }[]) {
        if (r.tipo === 'saida') saida.add(r.operacao_id)
        if (r.tipo === 'destino') destino.add(r.operacao_id)
      }
      const selos: Record<string, number> = {}
      for (const r of (b.data ?? []) as { operacao_id: string }[]) selos[r.operacao_id] = (selos[r.operacao_id] ?? 0) + 1
      setP({ saida, destino, selos })
    })
    return () => { vivo = false }
  }, [versao])
  return p
}