import { useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { registarPontoPista } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const TIPOS: [string, string][] = [['origem', 'Origem'], ['posto', 'Posto'], ['bifurcacao', 'Bifurcação'], ['desvio', 'Desvio'], ['destino', 'Destino'], ['outro', 'Outro']]

export default function NovoPontoPista({ onFeito }: { onFeito?: () => void }) {
  const { user } = useAuth()
  const [tag, setTag] = useState('')
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState('posto')
  const [posto, setPosto] = useState('')
  const [postos, setPostos] = useState<{ codigo: string; nome: string }[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    void supabase.from('postos').select('codigo, nome').order('codigo').then(({ data }) => setPostos((data ?? []) as { codigo: string; nome: string }[]))
  }, [])
  if (user?.perfil !== 'fiscal') return null

  const registar = async () => {
    if (!tag.trim() || !nome.trim()) { setMsg({ ok: false, t: 'Indique a etiqueta e o nome.' }); return }
    if (tipo === 'posto' && !posto) { setMsg({ ok: false, t: 'Um ponto do tipo posto exige um posto de controlo.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarPontoPista({ tag, nome, tipo, posto: tipo === 'posto' ? posto : '' })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar.' }); return }
    setMsg({ ok: true, t: `Ponto ${String(r.dados)} registado.` })
    setTag(''); setNome('')
    onFeito?.()
  }

  return (
    <Section className="mb-4" title="Novo ponto da pista" subtitle="Etiqueta RFID da maquete, associada a um posto quando é do tipo posto">
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block"><span className="text-xs text-muted">Etiqueta *</span><input className={campo + ' uppercase font-mono'} value={tag} onChange={(e) => setTag(e.target.value)} /></label>
        <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <label className="block">
          <span className="text-xs text-muted">Tipo *</span>
          <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>{TIPOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        <label className="block">
          <span className="text-xs text-muted">Posto{tipo === 'posto' ? ' *' : ''}</span>
          <select className={campo} value={posto} disabled={tipo !== 'posto'} onChange={(e) => setPosto(e.target.value)}>
            <option value="">Seleccionar…</option>
            {postos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
          </select>
        </label>
      </div>
      {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <div className="mt-5"><button className="btn btn-primary" disabled={a} onClick={() => void registar()}>Registar ponto</button></div>
    </Section>
  )
}