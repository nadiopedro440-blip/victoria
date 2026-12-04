import { useState } from 'react'
import { registarInspecao } from '@/lib/acoes'

const ITENS = ['Condutor confere com o motorista da operação', 'Tampas e compartimentos', 'Válvulas de descarga', 'Caixa de ferramentas', 'Espaço sob o chassis', 'Cabine', 'Atrelado ou reboque', 'Matrícula e documentos']
type R = '' | 'ok' | 'irregular'
const campo = 'block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[13px]'

export default function ChecklistInspecao({ operacao }: { operacao: string }) {
  const [aberto, setAberto] = useState(false)
  const [res, setRes] = useState<R[]>(() => ITENS.map(() => ''))
  const [obs, setObs] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const enviar = async () => {
    if (res.includes('')) { setMsg({ ok: false, t: 'Responda a todos os itens.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarInspecao({ operacao, itens: ITENS.map((item, i) => ({ item, resultado: res[i] === 'ok' ? 'ok' : 'irregular' })), obs })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar a inspecção.' }); return }
    setMsg({ ok: true, t: r.dados?.conforme ? 'Inspecção registada: sem irregularidades.' : 'Inspecção registada com irregularidades. Alerta aberto.' })
    setRes(ITENS.map(() => ''))
    setObs('')
  }

  return (
    <div className="mt-5 pt-5 border-t border-line">
      <button className="btn" onClick={() => setAberto((v) => !v)}>{aberto ? 'Fechar inspecção física' : 'Inspecção física'}</button>
      {aberto && (
        <div className="mt-4 space-y-2.5">
          {ITENS.map((item, i) => (
            <div key={item} className="flex items-center justify-between gap-3">
              <span className="text-[13px]">{item}</span>
              <select className={campo + ' !w-48'} value={res[i]} onChange={(e) => setRes((x) => x.map((v, j) => (j === i ? (e.target.value as R) : v)))}>
                <option value="">Por verificar</option>
                <option value="ok">Sem irregularidades</option>
                <option value="irregular">Irregularidade</option>
              </select>
            </div>
          ))}
          <input className={campo} placeholder="Observações" value={obs} onChange={(e) => setObs(e.target.value)} />
          {msg && <div className={'rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
          <button className="btn btn-primary" disabled={a} onClick={() => void enviar()}>Registar inspecção</button>
        </div>
      )}
    </div>
  )
}