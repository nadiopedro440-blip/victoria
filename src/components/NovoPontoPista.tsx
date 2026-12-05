import { useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { supabase } from '@/lib/supabase'
import { registarPontoPista } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const TIPOS_FISCAL: [string, string][] = [['posto', 'Posto']]
const TIPOS_CENTRAL: [string, string][] = [['origem', 'Origem'], ['bifurcacao', 'Bifurcação'], ['desvio', 'Desvio'], ['destino', 'Destino'], ['outro', 'Outro']]

export default function NovoPontoPista({ onFeito }: { onFeito?: () => void }) {
  const { user } = useAuth()
  const fiscal = user?.perfil === 'fiscal'
  const central = user?.perfil === 'fiscalizacao'
  const tipos = fiscal ? TIPOS_FISCAL : TIPOS_CENTRAL
  const [tag, setTag] = useState('')
  const [nome, setNome] = useState('')
  const [tipoSel, setTipoSel] = useState('')
  const [posto, setPosto] = useState('')
  const [postos, setPostos] = useState<{ codigo: string; nome: string }[]>([])
  const [meus, setMeus] = useState<string[] | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    if (!fiscal) return
    let vivo = true
    void supabase.rpc('meus_postos').then(({ data }) => { if (vivo) setMeus(Array.isArray(data) ? (data as string[]) : []) })
    void supabase.from('postos').select('codigo, nome').order('codigo').then(({ data }) => { if (vivo) setPostos((data ?? []) as { codigo: string; nome: string }[]) })
    return () => { vivo = false }
  }, [fiscal])

  if (!fiscal && !central) return null
  if (fiscal && meus === null) return null
  if (fiscal && meus !== null && meus.length === 0) {
    return (
      <section className="card mb-4">
        <EstadoVazio titulo="Ainda não tem posto atribuído" texto="Só um fiscal com posto atribuído pode registar pontos da pista. Peça à Fiscalização central para o atribuir a um posto." />
      </section>
    )
  }

  const tipo = tipoSel || tipos[0]![0]
  const meusPostos = postos.filter((p) => (meus ?? []).includes(p.codigo))

  const registar = async () => {
    if (!tag.trim() || !nome.trim()) { setMsg({ ok: false, t: 'Indique a etiqueta e o nome.' }); return }
    if (fiscal && !posto) { setMsg({ ok: false, t: 'Escolha um dos seus postos.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarPontoPista({ tag, nome, tipo, posto: fiscal ? posto : '' })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar.' }); return }
    setMsg({ ok: true, t: `Ponto ${String(r.dados)} registado.` })
    setTag(''); setNome('')
    onFeito?.()
  }

  return (
    <Section
      className="mb-4"
      title="Novo ponto da pista"
      subtitle={fiscal ? 'Ponto do tipo posto, ligado a um dos seus postos.' : 'Pontos de origem, bifurcação, desvio, destino e outros. Os pontos de posto são registados pelo fiscal.'}
    >
      <div className={fiscal ? 'grid gap-4 sm:grid-cols-4' : 'grid gap-4 sm:grid-cols-3'}>
        <label className="block"><span className="text-xs text-muted">Etiqueta *</span><input className={campo + ' uppercase font-mono'} value={tag} onChange={(e) => setTag(e.target.value)} /></label>
        <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
        <label className="block">
          <span className="text-xs text-muted">Tipo *</span>
          <select className={campo} value={tipo} onChange={(e) => setTipoSel(e.target.value)}>{tipos.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </label>
        {fiscal && (
          <label className="block">
            <span className="text-xs text-muted">O seu posto *</span>
            <select className={campo} value={posto} onChange={(e) => setPosto(e.target.value)}>
              <option value="">Seleccionar…</option>
              {meusPostos.map((p) => <option key={p.codigo} value={p.codigo}>{p.codigo} · {p.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <div className="mt-5"><button className="btn btn-primary" disabled={a} onClick={() => void registar()}>Registar ponto</button></div>
    </Section>
  )
}