import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Item { k: string; estado: 'ok' | 'atencao' | 'critico' | 'nd'; titulo: string; detalhe: string }
interface Paragem {
  inicio: string; fim: string; minutos: number; lat: number; lng: number
  junto_a: string | null; distancia_km: number; justificada: boolean; suspeita: boolean; fora_rota: boolean
}
interface Alerta { id: string; tipo: string; titulo: string; detalhe: string | null; risco: string; estado: string; criado_em: string }
interface Conc {
  operacao: { id: string; matricula: string; transportadora: string | null; motorista: string | null; combustivel: string; litros: number; origem: string; destino: string; estado: string }
  veredito: 'conforme' | 'atencao' | 'critico'
  itens: Item[]
  paragens: Paragem[]
  trajeto: [number, number][]
  percorrido: [number, number, number][]
  alertas: Alerta[]
  ultima_posicao: { lat: number; lng: number; em: string; vel: number | null } | null
  tolerancia_km: number
  simulado: boolean
}

const COR: Record<string, string> = { ok: 'text-ok', atencao: 'text-warn', critico: 'text-danger', nd: 'text-muted' }
const PONTO: Record<string, string> = { ok: 'bg-ok', atencao: 'bg-warn', critico: 'bg-danger', nd: 'bg-line' }
const ROTULO: Record<string, string> = { ok: 'Conforme', atencao: 'Atenção', critico: 'Divergência', nd: 'Sem dados' }
const VEREDITO = {
  conforme: { t: 'Conforme com o declarado', c: 'border-ok/40 bg-ok/10 text-ok' },
  atencao: { t: 'Pontos de atenção', c: 'border-warn/40 bg-warn/10 text-warn' },
  critico: { t: 'Divergências face ao declarado', c: 'border-danger/40 bg-danger/10 text-danger' },
} as const

const hora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))

function Mapa({ c }: { c: Conc }) {
  const g = useMemo(() => {
    const pts: [number, number][] = [...c.trajeto, ...c.percorrido.map((p) => [p[0], p[1]] as [number, number])]
    if (pts.length < 2) return null
    const la = pts.map((p) => p[0]); const ln = pts.map((p) => p[1])
    const minLa = Math.min(...la), maxLa = Math.max(...la), minLn = Math.min(...ln), maxLn = Math.max(...ln)
    const k = Math.cos(((minLa + maxLa) / 2) * Math.PI / 180)
    const w = Math.max((maxLn - minLn) * k, 1e-5), h = Math.max(maxLa - minLa, 1e-5)
    const W = 420, H = 230, m = 16
    const esc = Math.min((W - 2 * m) / w, (H - 2 * m) / h)
    const ox = (W - w * esc) / 2, oy = (H - h * esc) / 2
    const P = (lat: number, lng: number): [number, number] => [ox + (lng - minLn) * k * esc, H - oy - (lat - minLa) * esc]
    return { P, W, H }
  }, [c])
  if (!g) return <div className="grid h-[230px] place-items-center rounded-lg border border-line text-xs text-muted">Sem rota ou posições para desenhar.</div>
  const pl = (arr: [number, number][]) => arr.map((p) => g.P(p[0], p[1]).join(',')).join(' ')
  const u = c.ultima_posicao
  return (
    <svg viewBox={`0 0 ${g.W} ${g.H}`} className="w-full rounded-lg border border-line bg-elevated/40" role="img" aria-label="Rota declarada e percurso real">
      {c.trajeto.length > 1 && <polyline points={pl(c.trajeto)} fill="none" stroke="currentColor" strokeOpacity="0.45" strokeWidth="3" strokeDasharray="7 5" className="text-muted" />}
      {c.percorrido.length > 1 && <polyline points={pl(c.percorrido.map((p) => [p[0], p[1]] as [number, number]))} fill="none" strokeWidth="2.2" className="stroke-brand" />}
      {c.percorrido.filter((p) => p[2] === 1).map((p, i) => { const [x, y] = g.P(p[0], p[1]); return <circle key={'f' + i} cx={x} cy={y} r="3.2" className="fill-danger" /> })}
      {c.paragens.map((p, i) => { const [x, y] = g.P(p.lat, p.lng); return (
        <g key={'p' + i}>
          <circle cx={x} cy={y} r="8" strokeWidth="2" className={p.suspeita ? 'fill-danger/30 stroke-danger' : p.justificada ? 'fill-ok/20 stroke-ok' : 'fill-warn/25 stroke-warn'} />
          <text x={x} y={y + 3} textAnchor="middle" fontSize="9" fontWeight="700" className="fill-current">P</text>
        </g>) })}
      {c.trajeto.length > 1 && (() => { const a = g.P(c.trajeto[0]![0], c.trajeto[0]![1]); const b = g.P(c.trajeto[c.trajeto.length - 1]![0], c.trajeto[c.trajeto.length - 1]![1]); return (
        <>
          <text x={a[0]} y={a[1] - 8} textAnchor="middle" fontSize="10" fontWeight="700" className="fill-current">Origem</text>
          <text x={b[0]} y={b[1] - 8} textAnchor="middle" fontSize="10" fontWeight="700" className="fill-current">Destino</text>
        </>) })()}
      {u && (() => { const [x, y] = g.P(u.lat, u.lng); return <circle cx={x} cy={y} r="6" strokeWidth="2.5" className="fill-brand stroke-white" /> })()}
    </svg>
  )
}

export default function ConciliacaoFiscal({ operacao }: { operacao: string }) {
  const [c, setC] = useState<Conc | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [a, setA] = useState(true)

  const carregar = async () => {
    setA(true)
    const { data, error } = await supabase.rpc('conciliacao_operacao', { p_alvo: operacao })
    if (error) { setErro(error.message); setC(null) } else { setErro(null); setC((data ?? null) as Conc | null) }
    setA(false)
  }
  useEffect(() => { void carregar() }, [operacao]) // eslint-disable-line react-hooks/exhaustive-deps

  if (a && !c) return <div className="mt-5 text-sm text-muted">A conciliar com o declarado…</div>
  if (erro) return <div className="mt-5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">Conciliação indisponível: {erro}</div>
  if (!c) return null
  const v = VEREDITO[c.veredito]
  return (
    <div className="mt-5 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Conciliação com o declarado</div>
          <div className="text-xs text-muted">{c.operacao.transportadora ?? '—'} · motorista {c.operacao.motorista ?? '—'} · {c.operacao.id}</div>
        </div>
        <div className="flex items-center gap-2">
          <span className={'rounded-full border px-3 py-1 text-xs font-semibold ' + v.c}>{v.t}</span>
          <button type="button" className="btn !py-1.5 !px-2.5 text-xs" onClick={() => void carregar()} disabled={a}>Atualizar</button>
        </div>
      </div>
      {c.simulado && <div className="mt-3 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">Parte destes dados é simulada (maquete). Não use como prova.</div>}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <Mapa c={c} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
            <span>┅ rota declarada</span><span className="text-brand">━ percurso real</span>
            <span className="text-danger">● fora da tolerância ({c.tolerancia_km} km)</span><span>P paragem</span>
          </div>
        </div>
        <ul className="space-y-2">
          {c.itens.map((i) => (
            <li key={i.k} className="rounded-lg border border-line bg-elevated/50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[13px] font-semibold"><span className={'size-2 rounded-full ' + PONTO[i.estado]} />{i.titulo}</span>
                <span className={'text-[11px] font-semibold ' + COR[i.estado]}>{ROTULO[i.estado]}</span>
              </div>
              <div className="mt-0.5 text-xs text-muted">{i.detalhe}</div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4">
        <div className="mb-2 text-xs text-muted">Paragens detetadas</div>
        {c.paragens.length === 0 ? <div className="text-[13px] text-muted">Sem paragens de 2 min ou mais.</div> : (
          <ul className="space-y-2">
            {c.paragens.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-elevated/50 px-3 py-2 text-[13px]">
                <span>{hora(p.inicio)}–{hora(p.fim)} · <strong>{p.minutos} min</strong> · a {p.distancia_km} km de {p.junto_a ?? '—'}{p.fora_rota ? ' · fora da rota' : ''}</span>
                <span className={'text-[11px] font-semibold ' + (p.suspeita ? 'text-danger' : p.justificada ? 'text-ok' : 'text-warn')}>
                  {p.suspeita ? 'Suspeita' : p.justificada ? 'Justificada (local conhecido)' : 'Fora de local conhecido'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {c.alertas.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-xs text-muted">Alertas da operação</div>
          <ul className="space-y-1.5">
            {c.alertas.slice(0, 6).map((al) => (
              <li key={al.id} className="rounded-lg border border-line bg-elevated/50 px-3 py-1.5 text-[12.5px]">
                <span className="font-semibold">{al.titulo}</span> <span className="text-muted">· {al.estado} · {al.risco}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted">Divergência não é prova de infração: justifica verificação física. A consulta fica na auditoria.</p>
    </div>
  )
}