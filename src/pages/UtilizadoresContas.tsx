import { useCallback, useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'
import { useDados } from '@/lib/dados'
import * as A from '@/lib/acoes'

const PERFIS = [
  { v: 'admin', l: 'Administrador central' },
  { v: 'regulador', l: 'Entidade reguladora' },
  
  { v: 'transportadora', l: 'Transportadora' },
  { v: 'fiscalizacao', l: 'Fiscalização (central)' },
  { v: 'fiscal', l: 'Fiscal' },
]
const nomePerfil = (v: string | null) => PERFIS.find((p) => p.v === v)?.l ?? 'Sem perfil'

const gerar = () => {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'
  const b = new Uint32Array(14)
  crypto.getRandomValues(b)
  return Array.from(b, (x) => c.charAt(x % c.length)).join('')
}

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand'

export default function Utilizadores() {
  useDados()
  const [lista, setLista] = useState<A.UtilizadorLinha[]>([])
  const [transportadoras, setTransportadoras] = useState<{ id: string; nome: string }[]>([])
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [perfil, setPerfil] = useState('')
  const [transp, setTransp] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [reset, setReset] = useState<{ email: string; senha: string } | null>(null)

  const carregar = useCallback(async () => {
    const tr = await supabase.from('transportadoras').select('id, nome').order('nome')
    if (tr.data) setTransportadoras(tr.data as { id: string; nome: string }[])
    const r = await A.listarUtilizadores()
    if (!r.ok) setMsg({ ok: false, texto: r.erro ?? 'Não foi possível listar as contas.' })
    if (r.ok && Array.isArray(r.dados)) setLista(r.dados as A.UtilizadorLinha[])
  }, [])
  useEffect(() => { void carregar() }, [carregar])

  const criar = async () => {
    if (!email.trim() || !nome.trim() || !perfil || !senha) { setMsg({ ok: false, texto: 'Preencha email, nome, perfil e palavra-passe.' }); return }
    setAEnviar(true); setMsg(null)
    const r = await A.criarUtilizador({ email, nome, perfil, senha, transportadora: transp })
    setAEnviar(false)
    if (r.ok) {
      setMsg({ ok: true, texto: `Conta criada: ${email.trim().toLowerCase()} · palavra-passe: ${senha} (copie agora; não volta a ser mostrada).` })
      setEmail(''); setNome(''); setPerfil(''); setTransp(''); setSenha('')
      void carregar()
    } else {
      setMsg({ ok: false, texto: r.erro ?? 'Não foi possível criar o utilizador.' })
    }
  }

  const redefinir = async () => {
    if (!reset) return
    const r = await A.redefinirSenha(reset)
    if (r.ok) { setMsg({ ok: true, texto: `Palavra-passe de ${reset.email} redefinida: ${reset.senha} (copie agora).` }); setReset(null) }
    else setMsg({ ok: false, texto: r.erro ?? 'Não foi possível redefinir.' })
  }

  return (
    <>
      <PageHeader title="Utilizadores" subtitle="Criar contas de acesso e atribuir perfis. Cada acção fica na auditoria." />

      <Section title="Nova conta" subtitle="A conta fica activa de imediato">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="text-xs text-muted">Email *</span>
            <input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Nome *</span>
            <input className={campo} value={nome} onChange={(e) => setNome(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Perfil *</span>
            <select className={campo} value={perfil} onChange={(e) => setPerfil(e.target.value)}>
              <option value="">Seleccionar…</option>
              {PERFIS.filter((p) => p.v !== 'fiscal').map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
            </select></label>
          {perfil === 'transportadora' && (
            <label className="block"><span className="text-xs text-muted">Transportadora *</span>
              <select className={campo} value={transp} onChange={(e) => setTransp(e.target.value)}>
                <option value="">Seleccionar…</option>
                {transportadoras.map((t) => <option key={t.id} value={t.id}>{t.id} · {t.nome}</option>)}
              </select></label>
          )}
          <label className="block sm:col-span-2"><span className="text-xs text-muted">Palavra-passe * (mínimo 10 caracteres)</span>
            <div className="flex gap-2">
              <input className={campo} value={senha} onChange={(e) => setSenha(e.target.value)} />
              <button type="button" className="btn mt-1" onClick={() => setSenha(gerar())}>Gerar</button>
            </div></label>
        </div>
        {msg && (
          <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm break-all ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.texto}</div>
        )}
        <div className="mt-5">
          <button type="button" className="btn btn-primary" disabled={aEnviar} onClick={() => void criar()}>Criar utilizador</button>
        </div>
      </Section>

      <div className="mt-4">
        <Section title={`Contas (${lista.length})`} subtitle="Utilizadores com acesso à plataforma">
          <ul className="divide-y divide-line/70">
            {lista.map((u) => (
              <li key={u.email} className="py-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
                <div>
                  <div className="font-medium">{u.nome ?? '—'} <span className="text-muted font-normal">· {u.email}</span></div>
                  <div className="text-xs text-muted">{nomePerfil(u.perfil)}{u.transportadora_id ? ` · ${u.transportadora_id}` : ''}</div>
                </div>
                <button type="button" className="btn" onClick={() => setReset({ email: u.email, senha: gerar() })}>Redefinir palavra-passe</button>
              </li>
            ))}
            {lista.length === 0 && <li className="py-3 text-[13px] text-muted">Sem contas para mostrar.</li>}
          </ul>
          {reset && (
            <div className="mt-4 rounded-lg border border-line bg-elevated/50 p-4">
              <div className="text-xs text-muted">Nova palavra-passe para {reset.email}</div>
              <div className="mt-2 flex gap-2">
                <input className={campo} value={reset.senha} onChange={(e) => setReset({ ...reset, senha: e.target.value })} />
                <button type="button" className="btn btn-primary mt-1" onClick={() => void redefinir()}>Confirmar</button>
                <button type="button" className="btn mt-1" onClick={() => setReset(null)}>Cancelar</button>
              </div>
            </div>
          )}
        </Section>
      </div>
    </>
  )
}