import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import { supabase } from '@/lib/supabase'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function ContaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [nova, setNova] = useState('')
  const [conf, setConf] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const fechar = () => { setNova(''); setConf(''); setMsg(null); onClose() }

  const guardar = async () => {
    if (nova.length < 10) { setMsg({ ok: false, t: 'A palavra-passe deve ter pelo menos 10 caracteres.' }); return }
    if (nova !== conf) { setMsg({ ok: false, t: 'As duas palavras-passe não coincidem.' }); return }
    setA(true)
    setMsg(null)
    const { error } = await supabase.auth.updateUser({ password: nova })
    setA(false)
    if (error) { setMsg({ ok: false, t: error.message }); return }
    setNova('')
    setConf('')
    setMsg({ ok: true, t: 'Palavra-passe alterada.' })
  }

  return (
    <Modal
      open={open}
      onClose={fechar}
      title="A minha conta"
      footer={
        <>
          <button className="btn" onClick={fechar}>Fechar</button>
          <button className="btn btn-primary" disabled={a} onClick={() => void guardar()}>Alterar palavra-passe</button>
        </>
      }
    >
      <div className="space-y-4 max-w-sm">
        <label className="block">
          <span className="text-xs text-muted">Nova palavra-passe</span>
          <input type="password" autoComplete="new-password" className={campo} value={nova} onChange={(e) => setNova(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-xs text-muted">Repetir a nova palavra-passe</span>
          <input type="password" autoComplete="new-password" className={campo} value={conf} onChange={(e) => setConf(e.target.value)} />
        </label>
        {msg && (
          <div className={'rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>
        )}
      </div>
    </Modal>
  )
}