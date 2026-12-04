import { useState } from 'react'
import Section from '@/components/ui/Section'
import { verCodigoEntrega } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

export default function CodigoEntrega({ operacao }: { operacao: string }) {
  const { user } = useAuth()
  const [cod, setCod] = useState<{ codigo: string; tentativas: number } | null>(null)
  const [erro, setErro] = useState('')
  const central = user?.perfil === 'admin' || user?.perfil === 'operador'

  const abrir = async (regenerar: boolean) => {
    setErro('')
    const r = await verCodigoEntrega(operacao, regenerar)
    if (!r.ok) { setErro(r.erro ?? 'Não foi possível obter o código.'); return }
    setCod(r.dados ?? null)
  }

  return (
    <Section title="Confirmação de entrega" subtitle="O veículo chegou ao destino. O motorista só confirma com este código, no local.">
      {cod ? (
        <div>
          <div className="font-mono text-4xl font-bold tracking-[0.3em]">{cod.codigo}</div>
          <p className="mt-2 text-xs text-muted">Entregue o código ao recetor. O motorista não o vê. Tentativas erradas: {cod.tentativas} de 5.</p>
        </div>
      ) : (
        <button className="btn btn-primary" onClick={() => void abrir(false)}>Mostrar código de entrega</button>
      )}
      {cod && central && <button className="btn mt-3" onClick={() => void abrir(true)}>Gerar novo código</button>}
      {erro && <div className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">{erro}</div>}
    </Section>
  )
}