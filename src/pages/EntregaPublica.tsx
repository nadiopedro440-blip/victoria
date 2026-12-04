import { useEffect, useState } from 'react'
import { Fuel } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Dados { codigo?: string; matricula?: string; destino?: string; operacao?: string; erro?: string }

export default function EntregaPublica() {
  const token = window.location.pathname.split('/')[2] ?? ''
  const [d, setD] = useState<Dados | null>(null)

  useEffect(() => {
    let vivo = true
    void supabase.rpc('entrega_publica', { p_token: token }).then(({ data, error }) => {
      if (!vivo) return
      setD(error ? { erro: 'Não foi possível abrir o link.' } : (data as Dados))
    })
    return () => { vivo = false }
  }, [token])

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="card w-full max-w-md p-7 text-center">
        <div className="mx-auto size-10 rounded-lg bg-brand text-[#140803] grid place-items-center"><Fuel className="size-5" strokeWidth={2.2} /></div>
        <div className="mt-3 font-bold tracking-tight">VICTORIA<span className="text-brand">360</span></div>
        {!d && <p className="mt-8 text-sm text-muted">A abrir…</p>}
        {d?.erro && <p className="mt-8 text-[14px]">{d.erro}</p>}
        {d?.codigo && (
          <>
            <h1 className="mt-6 text-lg font-semibold">Código de confirmação da entrega</h1>
            <div className="mt-1 text-sm text-muted">Veículo <span className="plate text-xs">{d.matricula}</span> · {d.destino}</div>
            <div className="mt-6 font-mono text-5xl font-bold tracking-[0.25em] tnum">{d.codigo}</div>
            <p className="mt-6 text-[13px] text-muted">
              Dê este código ao motorista só depois de receber o combustível. Sem ele, a entrega não é confirmada.
              Não o partilhe com mais ninguém.
            </p>
          </>
        )}
      </div>
    </div>
  )
}