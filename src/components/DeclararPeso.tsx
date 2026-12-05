import { useCallback, useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { declararCarga } from '@/lib/acoes'

export default function DeclararPeso({ operacao }: { operacao: string }) {
  const [atual, setAtual] = useState<number | null | undefined>(undefined)
  const [peso, setPeso] = useState('')
  const [erro, setErro] = useState('')

  const ler = useCallback(async () => {
    const { data } = await supabase.from('pesagens').select('peso_kg').eq('operacao_id', operacao).eq('tipo', 'saida').limit(1)
    setAtual((data?.[0] as { peso_kg: number } | undefined)?.peso_kg ?? null)
  }, [operacao])
  useEffect(() => { void ler() }, [ler])

  const enviar = async () => {
    const kg = Number(peso.replace(',', '.'))
    if (!(kg > 0)) { setErro('Indique o peso em quilogramas.'); return }
    if (!window.confirm(`Declarar ${kg} kg? Depois não pode ser alterado.`)) return
    setErro('')
    const r = await declararCarga(operacao, kg)
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível declarar.'); return }
    await ler()
  }

  if (atual === undefined) return null
  return (
    <Section title="Peso de saída" subtitle="Declarado pela transportadora antes da partida">
      {atual !== null ? (
        <div className="text-[15px] font-semibold tnum">{atual} kg</div>
      ) : (
        <div className="flex gap-2">
          <input className="block w-40 rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]" inputMode="decimal" placeholder="kg" value={peso} onChange={(e) => setPeso(e.target.value)} />
          <button className="btn btn-primary" onClick={() => void enviar()}>Declarar peso</button>
        </div>
      )}
      {erro && <div className="mt-3 text-sm text-danger">{erro}</div>}
    </Section>
  )
}