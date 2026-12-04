import { useEffect, useState } from 'react'
import { OctagonX, ShieldCheck } from 'lucide-react'
import Section from '@/components/ui/Section'
import { operacoes } from '@/data/mock'
import { supabase } from '@/lib/supabase'
import { verificarSelo } from '@/lib/acoes'

interface Selo { operacao_id: string; ponto: string; estado: string }
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function VerificarSelo({ codigo, posto, onFim }: { codigo: string; posto: string; onFim: () => void }) {
  const [selo, setSelo] = useState<Selo | null | undefined>(undefined)
  const [conf, setConf] = useState(false)
  const [obs, setObs] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  useEffect(() => {
    let vivo = true
    void supabase.from('selos').select('operacao_id, ponto, estado').eq('codigo', codigo).maybeSingle()
      .then(({ data }) => { if (vivo) setSelo((data as Selo | null) ?? null) })
    return () => { vivo = false }
  }, [codigo])

  const op = selo ? operacoes.find((o) => o.id === selo.operacao_id) : undefined

  const enviar = async (resultado: 'intacto' | 'violado') => {
    setA(true)
    setMsg(null)
    const r = await verificarSelo({ codigo, resultado, posto, obs })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar.' }); return }
    setMsg({ ok: true, t: resultado === 'intacto' ? 'Selo registado como intacto.' : 'Selo registado como violado. Alerta crítico aberto.' })
  }

  return (
    <Section title="Verificação de selo" subtitle={codigo}>
      {selo === undefined && <div className="text-sm text-muted">A procurar…</div>}
      {selo === null && <div className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">Selo desconhecido. Uma etiqueta que não existe na plataforma é suspeita.</div>}
      {selo && (
        <>
          <div className="grid gap-4 sm:grid-cols-3 text-[13px]">
            <div><div className="text-xs text-muted">Ponto</div><div className="mt-1 font-semibold">{selo.ponto}</div></div>
            <div><div className="text-xs text-muted">Operação</div><div className="mt-1 font-mono">{selo.operacao_id}</div></div>
            <div><div className="text-xs text-muted">Viatura</div><div className="mt-1">{op ? <span className="plate text-xs">{op.matricula}</span> : '—'}</div></div>
          </div>
          <label className="mt-4 flex items-start gap-2 text-[13px]">
            <input type="checkbox" checked={conf} onChange={(e) => setConf(e.target.checked)} className="mt-0.5 size-4" />
            <span>Confirmo que a etiqueta está colada neste ponto{op ? ` do veículo ${op.matricula}` : ''}.</span>
          </label>
          <label className="mt-3 block">
            <span className="text-xs text-muted">Observações</span>
            <input className={campo} value={obs} onChange={(e) => setObs(e.target.value)} />
          </label>
          {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="btn btn-primary !py-3" disabled={a || !conf} onClick={() => void enviar('intacto')}><ShieldCheck className="size-4" /> Selo intacto</button>
            <button className="btn !py-3" disabled={a || !conf} onClick={() => void enviar('violado')}><OctagonX className="size-4" /> Selo violado ou rasgado</button>
          </div>
        </>
      )}
      <div className="mt-4"><button className="btn" onClick={onFim}>Fechar</button></div>
    </Section>
  )
}