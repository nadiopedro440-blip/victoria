import { useCallback, useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'

export default function DeclararPeso({ operacao }: { operacao: string }) {
  const [linha, setLinha] = useState<{ peso_kg: number; observacoes: string | null } | null | undefined>(undefined)
  const [erro, setErro] = useState('')

  const ler = useCallback(async () => {
    const { data } = await supabase.from('pesagens').select('peso_kg, observacoes').eq('operacao_id', operacao).eq('tipo', 'saida').limit(1)
    setLinha((data?.[0] as { peso_kg: number; observacoes: string | null } | undefined) ?? null)
  }, [operacao])
  useEffect(() => { void ler() }, [ler])

  const calcular = async () => {
    const r = await supabase.rpc('estimar_carga', { p_operacao: operacao })
    if (r.error) { setErro(r.error.message); return }
    setErro(''); await ler()
  }

  if (linha === undefined) return null
  return (
    <Section title="Peso de saída" subtitle="Calculado a partir da viatura e dos litros">
      {linha ? (
        <div><div className="text-[15px] font-semibold tnum">{linha.peso_kg} kg</div><div className="text-xs text-muted">{linha.observacoes}</div></div>
      ) : (
        <button className="btn btn-primary" onClick={() => void calcular()}>Calcular peso de saída</button>
      )}
      {erro && <div className="mt-3 text-sm text-danger">{erro}</div>}
    </Section>
  )
}