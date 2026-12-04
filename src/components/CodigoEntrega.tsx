import { useState } from 'react'
import { Copy, MessageSquare } from 'lucide-react'
import Section from '@/components/ui/Section'
import EstadoSms from '@/components/EstadoSms'
import { gerarLinkEntrega, verCodigoEntrega } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

const campo = 'block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

// numeros angolanos de 9 digitos (comecam por 9) ganham o indicativo +244
const normalizar = (s: string) => {
  const d = s.replace(/[^\d+]/g, '')
  if (/^9\d{8}$/.test(d)) return '+244' + d
  if (/^244\d{9}$/.test(d)) return '+' + d
  return d
}

export default function CodigoEntrega({ operacao, matricula }: { operacao: string; matricula: string }) {
  const { user } = useAuth()
  const central = user?.perfil === 'admin' || user?.perfil === 'operador'
  const [tel, setTel] = useState('')
  const [link, setLink] = useState('')
  const [cod, setCod] = useState<{ codigo: string; tentativas: number } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const numero = normalizar(tel)
  const texto = `VICTORIA360: o camião ${matricula} chegou. Abra o link para ver o código de entrega: ${link}`

  const gerar = async () => {
    setA(true)
    setMsg(null)
    const r = await gerarLinkEntrega(operacao, numero)
    setA(false)
    if (!r.ok || !r.dados) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível gerar o link.' }); return }
    setLink(`${window.location.origin}/entrega/${r.dados.token}`)
  }

  const copiar = async () => {
    try { await navigator.clipboard.writeText(link); setMsg({ ok: true, t: 'Link copiado.' }) } catch { setMsg({ ok: false, t: 'Não foi possível copiar. Seleccione o link e copie à mão.' }) }
  }

  const ver = async (regenerar: boolean) => {
    setMsg(null)
    const r = await verCodigoEntrega(operacao, regenerar)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível obter o código.' }); return }
    setCod(r.dados ?? null)
  }

  return (
    <Section title="Confirmação de entrega" subtitle="O veículo chegou. Envie o link ao recetor: o código aparece só no telemóvel dele.">
      <label className="block max-w-sm">
        <span className="text-xs text-muted">Telefone do recetor</span>
        <input className={campo + ' mt-1'} inputMode="tel" placeholder="9xx xxx xxx ou +244…" value={tel} onChange={(e) => setTel(e.target.value)} />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={a} onClick={() => void gerar()}>{link ? 'Gerar novo link' : 'Gerar link do recetor'}</button>
        {link && (
          <>
            <a className="btn" href={`sms:${numero}?body=${encodeURIComponent(texto)}`}><MessageSquare className="size-4" /> Enviar por SMS</a>
            <a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/${numero.replace('+', '')}?text=${encodeURIComponent(texto)}`}>WhatsApp</a>
            <button className="btn" onClick={() => void copiar()}><Copy className="size-4" /> Copiar link</button>
          </>
        )}
      </div>
      {link && <p className="mt-3 text-xs text-muted break-all">{link}</p>}
      <EstadoSms operacao={operacao} />
      <p className="mt-3 text-xs text-muted">O link vale 24 horas. Envie-o ao recetor, nunca ao motorista. Gerar um novo link invalida o anterior.</p>

      {central && (
        <div className="mt-4 pt-4 border-t border-line">
          {cod ? (
            <div>
              <div className="font-mono text-3xl font-bold tracking-[0.3em]">{cod.codigo}</div>
              <div className="mt-1 text-xs text-muted">Tentativas erradas: {cod.tentativas} de 5.</div>
              <button className="btn mt-3" onClick={() => void ver(true)}>Gerar novo código</button>
            </div>
          ) : (
            <button className="btn" onClick={() => void ver(false)}>Ver código (apoio da central)</button>
          )}
        </div>
      )}
      {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
    </Section>
  )
}