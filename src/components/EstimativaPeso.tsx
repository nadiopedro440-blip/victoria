import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'

interface P { carga_kg: number; tara_kg: number; tara_real: boolean; total_kg: number }
const n = (v: number) => v.toLocaleString('pt-PT')

export default function EstimativaPeso({ matricula, combustivel = 'Gasóleo', litros = null }: { matricula: string; combustivel?: string; litros?: number | null }) {
  const { user } = useAuth()
  const [p, setP] = useState<P | null>(null)
  const [erro, setErro] = useState('')
  const [tara, setTara] = useState('')

  const ler = useCallback(async () => {
    const r = await supabase.rpc('estimar_peso', { p_matricula: matricula, p_combustivel: combustivel, p_litros: litros })
    setErro(r.error?.message ?? '')
    setP(r.error ? null : (r.data as P))
  }, [matricula, combustivel, litros])
  useEffect(() => { void ler() }, [ler])

  const guardar = async () => {
    const r = await supabase.rpc('definir_tara', { p_matricula: matricula, p_tara: Number(tara.replace(',', '.')) })
    if (r.error) { setErro(r.error.message); return }
    setTara(''); await ler()
  }

  if (erro && !p) return <div className="text-xs text-danger">{erro}</div>
  if (!p) return null
  return (
    <div className="text-[13px]">
      <div className="font-semibold tnum">{n(p.total_kg)} kg {litros === null ? 'com carga cheia' : 'à saída'}</div>
      <div className="text-xs text-muted">Carga {n(p.carga_kg)} kg + tara {n(p.tara_kg)} kg ({p.tara_real ? 'do livrete' : 'estimada'})</div>
      {!p.tara_real && user?.perfil === 'transportadora' && (
        <div className="mt-2 flex gap-2">
          <input className="w-36 rounded-lg border border-line bg-elevated px-2.5 py-1.5 text-xs" inputMode="decimal" placeholder="Tara do livrete (kg)" value={tara} onChange={(e) => setTara(e.target.value)} />
          <button type="button" className="btn !py-1.5 text-xs" onClick={() => void guardar()}>Guardar tara</button>
        </div>
      )}
      {erro && <div className="mt-1 text-xs text-danger">{erro}</div>}
    </div>
  )
}