import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import { supabase } from '@/lib/supabase'

interface F { id: string; nome: string; nip: string | null; funcional: string | null; telefone: string | null; patente: string | null; unidade: string | null; instituicao: string | null; posto_codigo: string | null; turno: string | null; perfil_completo: boolean }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function PerfilFiscal() {
  const [f, setF] = useState<F | null>(null)
  const [nip, setNip] = useState(''); const [func, setFunc] = useState(''); const [tel, setTel] = useState('')
  const [pat, setPat] = useState(''); const [uni, setUni] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const ler = () => void supabase.rpc('meu_perfil_fiscal').then(({ data }) => {
    const x = data as F | null
    setF(x)
    if (x) { setFunc(x.funcional ?? ''); setTel(x.telefone ?? ''); setPat(x.patente ?? ''); setUni(x.unidade ?? ''); setNip(x.nip ?? '') }
  })
  useEffect(ler, [])

  const guardar = async () => {
    setA(true); setMsg(null)
    const r = await supabase.rpc('fiscal_completar_perfil', { p_nip: nip, p_funcional: func, p_telefone: tel, p_patente: pat, p_unidade: uni })
    setA(false)
    if (r.error) { setMsg({ ok: false, t: r.error.message }); return }
    setMsg({ ok: true, t: 'Perfil guardado. Já pode fiscalizar.' }); ler()
  }

  if (!f) return <PageHeader title="O meu perfil" subtitle="A carregar…" />
  return (
    <>
      <PageHeader title="O meu perfil" subtitle={f.perfil_completo ? `${f.nome} · ${f.instituicao ?? ''}` : 'Complete os seus dados para poder fiscalizar. Até lá, as funções de fiscalização estão bloqueadas.'} />
      <Section title="Dados do agente" subtitle={f.posto_codigo ? `Posto ${f.posto_codigo}${f.turno ? ' · turno ' + f.turno : ''}` : 'Ainda sem posto atribuído pela central'}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="text-xs text-muted">NIP *{f.nip ? ' (só a central o altera)' : ''}</span><input className={campo} disabled={!!f.nip} value={nip} onChange={(e) => setNip(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Nº funcional *</span><input className={campo} value={func} onChange={(e) => setFunc(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Telefone *</span><input className={campo} inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} /></label>
          <label className="block"><span className="text-xs text-muted">Patente / categoria *</span><input className={campo} value={pat} onChange={(e) => setPat(e.target.value)} /></label>
          <label className="block sm:col-span-2"><span className="text-xs text-muted">Unidade *</span><input className={campo} value={uni} onChange={(e) => setUni(e.target.value)} /></label>
        </div>
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
        <div className="mt-5"><button className="btn btn-primary" disabled={a} onClick={() => void guardar()}>Guardar perfil</button></div>
      </Section>
    </>
  )
}