import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

const TEXTO: Record<string, string> = {
  pendente: 'SMS automático na fila de envio.',
  enviado: 'SMS automático enviado ao recetor.',
  falhou: 'O SMS automático falhou. Use os botões abaixo.',
}

export default function EstadoSms({ operacao }: { operacao: string }) {
  const [e, setE] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let vivo = true
    const ler = () => void supabase.rpc('estado_sms', { p_operacao: operacao }).then(({ data }) => { if (vivo) setE((data as string | null) ?? null) })
    ler()
    const t = window.setInterval(ler, 10000)
    return () => { vivo = false; window.clearInterval(t) }
  }, [operacao])
  if (e === undefined) return null
  return <p className="mt-3 text-xs text-muted">{e ? TEXTO[e] ?? e : 'Sem SMS automático (o cliente não tem telefone, ou o envio ainda não está configurado). Use os botões abaixo.'}</p>
}