import { useCallback, useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { cancelarManutencaoRemota, listarManutencaoRemota, pedirManutencaoRemota, pedirReconfiguracaoRemota, type ManutRemota } from '@/lib/acoes'
import { useAuth } from '@/lib/auth'

const campo = 'rounded-lg border border-line bg-elevated px-3 py-2 text-[13px]'
const ESTADO: Record<string, { l: string; tom: 'ok' | 'warn' | 'info' | 'danger' | 'neutral' }> = {
  pendente: { l: 'A aguardar a unidade (até 60 s)', tom: 'warn' },
  entregue: { l: 'Entregue: a abrir', tom: 'info' },
  executado: { l: 'Ponto de acesso aberto', tom: 'ok' },
  falhou: { l: 'Falhou', tom: 'danger' },
  cancelado: { l: 'Cancelado', tom: 'neutral' },
  expirado: { l: 'Expirado', tom: 'neutral' },
}
const TIPO: Record<string, string> = { abrir_manutencao: 'Manutenção', desbloquear_reconfig: 'Reconfiguração' }
const hora = (s: string | null) =>
  s ? new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s)) : 'nunca'

type Acao = 'manut' | 'reconf'

export default function ManutencaoRemota() {
  const { user } = useAuth()
  const ativo = user?.perfil === 'admin'
  const [lista, setLista] = useState<ManutRemota[]>([])
  const [motivo, setMotivo] = useState<Record<string, string>>({})
  const [confirmar, setConfirmar] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const carregar = useCallback(async () => {
    const r = await listarManutencaoRemota()
    if (r.ok) setLista(r.dados ?? [])
    else setMsg({ ok: false, t: r.erro ?? 'Não foi possível carregar.' })
  }, [])

  useEffect(() => {
    if (!ativo) return
    void carregar()
    const t = window.setInterval(() => void carregar(), 8000)
    return () => window.clearInterval(t)
  }, [ativo, carregar])

  if (!ativo) return null

  const pedir = async (r: ManutRemota, tipo: Acao) => {
    const m = (motivo[r.matricula] ?? '').trim()
    if (!m) { setMsg({ ok: false, t: 'Indique o motivo.' }); return }
    const chave = r.matricula + tipo
    if (r.operacao && confirmar !== chave) { setConfirmar(chave); return }
    setA(true); setMsg(null)
    const x = tipo === 'manut'
      ? await pedirManutencaoRemota(r.matricula, m, Boolean(r.operacao))
      : await pedirReconfiguracaoRemota(r.matricula, m, Boolean(r.operacao))
    setA(false); setConfirmar(null)
    if (!x.ok) { setMsg({ ok: false, t: x.erro ?? 'Não foi possível pedir.' }); return }
    setMsg({ ok: true, t: `Pedido enviado para ${r.matricula}. A unidade vê-o no próximo contacto (até 60 s).` })
    setMotivo((v) => ({ ...v, [r.matricula]: '' }))
    await carregar()
  }

  const cancelar = async (id: number) => {
    setA(true)
    const x = await cancelarManutencaoRemota(id)
    setA(false)
    setMsg(x.ok ? { ok: true, t: 'Pedido cancelado.' } : { ok: false, t: x.erro ?? 'Não foi possível cancelar.' })
    await carregar()
  }

  return (
    <Section className="mt-4 mb-4" title="Manutenção e reconfiguração remotas"
      subtitle="Abre o ponto de acesso da unidade durante 15 min. A manutenção só é permitida com a unidade em rede móvel. Mudar de rede, desassociar ou repor exige «Desbloquear reconfiguração»."
      bodyClassName="p-0">
      {msg && <div className={'m-5 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      {lista.length === 0 && <div className="p-5 text-[13px] text-muted">Sem unidades associadas.</div>}
      <ul>
        {lista.map((r) => {
          const e = r.cmd_estado ? ESTADO[r.cmd_estado] : null
          const aberto = r.cmd_estado === 'pendente' || r.cmd_estado === 'entregue'
          const movel = r.rede === '4g'
          return (
            <li key={r.matricula} className="border-t border-line/70 px-5 py-3.5 first:border-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[13.5px] font-semibold">{r.matricula} <span className="font-mono text-[11px] font-normal text-muted">{r.dispositivo}</span></div>
                  <div className="text-xs text-muted">Última comunicação: {hora(r.ultima_comunicacao)}</div>
                  {r.operacao && <div className="text-xs text-warn">Operação em curso: {r.operacao}</div>}
                </div>
                <div className="flex items-center gap-2">
                  <Tag tom={movel ? 'ok' : 'warn'}>{r.rede === '4g' ? 'Rede móvel' : r.rede === 'wifi' ? 'Wi-Fi' : 'Rede desconhecida'}</Tag>
                  {e && <Tag tom={e.tom}>{(r.cmd_tipo ? TIPO[r.cmd_tipo] + ': ' : '') + (r.cmd_estado === 'executado' && r.cmd_entrou_em ? 'Técnico entrou às ' + hora(r.cmd_entrou_em) : e.l)}</Tag>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input className={campo + ' min-w-[240px] flex-1'} placeholder="Motivo (obrigatório)" value={motivo[r.matricula] ?? ''}
                  onChange={(ev) => setMotivo((v) => ({ ...v, [r.matricula]: ev.target.value }))} />
                {aberto && r.cmd_id != null && <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void cancelar(r.cmd_id as number)}>Cancelar pedido</button>}
                {confirmar?.startsWith(r.matricula) && <button className="btn !py-1.5 !px-2.5 text-xs" onClick={() => setConfirmar(null)}>Voltar</button>}
                <button className="btn btn-primary !py-1.5 !px-2.5 text-xs" disabled={a || aberto} onClick={() => void pedir(r, 'manut')}>
                  {confirmar === r.matricula + 'manut' ? 'Confirmar: operação em curso' : 'Abrir manutenção'}
                </button>
                <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a || aberto} onClick={() => void pedir(r, 'reconf')}>
                  {confirmar === r.matricula + 'reconf' ? 'Confirmar: operação em curso' : 'Desbloquear reconfiguração'}
                </button>
              </div>
              {!movel && <div className="mt-2 text-xs text-muted">A manutenção remota fica recusada enquanto a unidade não reportar rede móvel.</div>}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}