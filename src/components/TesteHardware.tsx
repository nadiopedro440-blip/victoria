import { useEffect, useRef, useState } from 'react'
import { Radio } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Est { dispositivo: string | null; ultima: string | null; agora: string; segundos: number | null }
type Fase = 'parado' | 'a_testar' | 'ok' | 'falhou'

export default function TesteHardware({ matricula }: { matricula: string }) {
  const [fase, setFase] = useState<Fase>('parado')
  const [texto, setTexto] = useState('')
  const parar = useRef(false)

  useEffect(() => () => { parar.current = true }, [])
  useEffect(() => { setFase('parado'); setTexto('') }, [matricula])

  const consultar = async (): Promise<Est> => {
    const { data, error } = await supabase.rpc('estado_hardware', { p_matricula: matricula })
    if (error) throw new Error(error.message)
    return data as Est
  }

  const testar = async () => {
    parar.current = false
    setFase('a_testar')
    setTexto('A aguardar o sinal do hardware (até 45 s)…')
    try {
      const ini = await consultar()
      if (!ini.dispositivo) { setFase('falhou'); setTexto('Esta viatura não tem unidade associada.'); return }
      const t0 = Date.parse(ini.agora)
      for (let i = 0; i < 15; i++) {
        await new Promise((r) => window.setTimeout(r, 3000))
        if (parar.current) return
        const e = await consultar()
        if (e.ultima && Date.parse(e.ultima) > t0) {
          setFase('ok')
          setTexto(`A unidade ${e.dispositivo} comunicou agora. Hardware ativo.`)
          return
        }
      }
      setFase('falhou')
      setTexto('A unidade não comunicou em 45 s. Verifique a alimentação e a rede do hardware. Pode criar a operação, mas ela segue com risco elevado.')
    } catch (e) {
      setFase('falhou')
      setTexto((e as Error).message)
    }
  }

  const cor = fase === 'ok' ? 'border-ok/30 bg-ok/10 text-ok' : fase === 'falhou' ? 'border-warn/40 bg-warn/10' : 'border-line bg-elevated/50 text-muted'

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <button className="btn" disabled={fase === 'a_testar'} onClick={() => void testar()}><Radio className="size-4" /> Testar comunicação com o hardware</button>
      {fase !== 'parado' && <div className={'rounded-lg border px-3.5 py-2 text-[13px] ' + cor}>{texto}</div>}
    </div>
  )
}