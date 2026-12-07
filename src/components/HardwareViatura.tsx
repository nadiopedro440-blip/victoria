import { useEffect, useState } from 'react'
import Section from '@/components/ui/Section'
import Tag from '@/components/ui/Tag'
import { supabase } from '@/lib/supabase'

interface Estado { rede: string | null; rssi: number | null; bateria_pct: number | null; satelites: number | null; gnss_ok: boolean | null; simulado: boolean; criado_em: string }
interface Hw {
  dispositivo: { id: string; firmware: string | null; ultima_comunicacao: string | null; sinal_gnss: boolean; integridade: string } | null
  estado: Estado | null
  historico_estado: Estado[]
  posicao_visivel: boolean
  posicoes: { lat: number; lng: number; simulado: boolean; criado_em: string }[]
  leituras: { tipo: string; valor: number; compartimento: number | null; simulado: boolean; criado_em: string }[]
  eventos: { tipo: string; tag: string | null; peso_g: number | null; simulado: boolean; detalhe: string | null; criado_em: string }[]
  alertas: { titulo: string; detalhe: string | null; risco: string; estado: string; criado_em: string }[]
}

const hora = (s: string) =>
  new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))
const UN: Record<string, string> = { temperatura: '°C', nivel: '%', valvula: '' }
const NOME: Record<string, string> = { temperatura: 'Temperatura', nivel: 'Nível', valvula: 'Válvula', carga: 'Carga registada', posto: 'Ponto da pista', peso: 'Peso', abertura: 'Abertura' }
const origem = (s: boolean) => <Tag tom={s ? 'warn' : 'ok'}>{s ? 'simulado' : 'medido'}</Tag>
const vazio = (t: string) => <div className="py-4 text-[13px] text-muted">{t}</div>

export default function HardwareViatura({ matricula }: { matricula: string }) {
  const [h, setH] = useState<Hw | null>(null)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!matricula) return
    let vivo = true
    const ler = () => void supabase.rpc('hardware_viatura', { p_matricula: matricula }).then(({ data, error }) => {
      if (!vivo) return
      if (error) { setErro(error.message); return }
      setErro(''); setH(data as Hw)
    })
    ler()
    const t = window.setInterval(ler, 10000)
    return () => { vivo = false; window.clearInterval(t) }
  }, [matricula])

  if (erro) return <div className="card p-5 text-sm text-danger">{erro}</div>
  if (!h) return <div className="card p-5 text-sm text-muted">A carregar o hardware…</div>
  if (!h.dispositivo) return <div className="card p-5 text-sm text-muted">Esta viatura ainda não tem unidade associada.</div>

  const d = h.dispositivo
  const min = d.ultima_comunicacao ? Math.round((Date.now() - Date.parse(d.ultima_comunicacao)) / 60000) : null
  const online = min !== null && min < 15
  const ult = (tipo: string) => h.leituras.find((l) => l.tipo === tipo)
  const cartoes: [string, string][] = [
    ['Unidade', `${d.id} · fw ${d.firmware ?? '—'}`],
    ['Última comunicação', d.ultima_comunicacao ? `${hora(d.ultima_comunicacao)} (há ${min} min)` : 'Nunca comunicou'],
    ['Rede', h.estado?.rede ? `${h.estado.rede.toUpperCase()}${h.estado.rssi != null ? ` · ${h.estado.rssi} dBm` : ''}` : '—'],
    ['Bateria', h.estado?.bateria_pct != null ? `${h.estado.bateria_pct}%` : '—'],
    ['GNSS', `${d.sinal_gnss ? 'Com sinal' : 'Sem sinal'}${h.estado?.satelites != null ? ` · ${h.estado.satelites} satélites` : ''}`],
    ['Integridade', d.integridade],
  ]

  return (
    <Section
      title={`Hardware · ${matricula}`}
      subtitle="Dados reportados pela unidade, actualizados de 10 em 10 segundos"
      right={<Tag tom={online ? 'ok' : 'danger'}>{online ? 'Online' : 'Sem comunicação'}</Tag>}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {cartoes.map(([l, v]) => (
          <div key={l} className="rounded-lg border border-line bg-elevated/50 p-3">
            <div className="text-xs text-muted">{l}</div>
            <div className="mt-1 text-[13.5px] font-semibold tnum">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {(['temperatura', 'nivel', 'valvula'] as const).map((t) => {
          const l = ult(t)
          return (
            <div key={t} className="rounded-lg border border-line bg-elevated/50 p-3">
              <div className="text-xs text-muted">{NOME[t]}</div>
              <div className="mt-1 text-lg font-semibold tnum">{l ? `${l.valor}${UN[t]}` : '—'}</div>
              {l && <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">{hora(l.criado_em)} {origem(l.simulado)}</div>}
            </div>
          )
        })}
      </div>

      <div className="mt-6 text-xs text-muted mb-1">Posição GPS</div>
      {!h.posicao_visivel ? vazio('A posição deste perfil consulta-se na Sala de controlo.')
        : h.posicoes.length === 0 ? vazio('Sem posições registadas.')
        : (
          <ul className="divide-y divide-line/70 text-[13px]">
            {h.posicoes.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2">
                <span className="font-mono">{p.lat.toFixed(5)}, {p.lng.toFixed(5)}</span>
                <span className="flex items-center gap-2 text-xs text-muted">{hora(p.criado_em)} {origem(p.simulado)}</span>
              </li>
            ))}
          </ul>
        )}

      <div className="mt-6 text-xs text-muted mb-1">Registos dos sensores</div>
      {h.leituras.length === 0 ? vazio('Ainda sem leituras.') : (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-[13px]">
            <tbody className="divide-y divide-line/70">
              {h.leituras.map((l, i) => (
                <tr key={i}>
                  <td className="py-2">{NOME[l.tipo] ?? l.tipo}{l.compartimento != null ? ` · comp. ${l.compartimento}` : ''}</td>
                  <td className="py-2 tnum text-right font-semibold">{l.valor}{UN[l.tipo] ?? ''}</td>
                  <td className="py-2 text-right text-xs text-muted">{hora(l.criado_em)}</td>
                  <td className="py-2 text-right">{origem(l.simulado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 text-xs text-muted mb-1">Eventos (peso, postos, abertura)</div>
      {h.eventos.length === 0 ? vazio('Ainda sem eventos.') : (
        <ul className="divide-y divide-line/70 text-[13px] max-h-72 overflow-auto">
          {h.eventos.map((e, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2">
              <span>{NOME[e.tipo] ?? e.tipo}{e.peso_g != null ? ` · ${e.peso_g} g` : ''}{e.tag ? ` · ${e.tag}` : ''}{e.detalhe ? <span className="text-muted"> · {e.detalhe}</span> : null}</span>
              <span className="flex items-center gap-2 text-xs text-muted">{hora(e.criado_em)} {origem(e.simulado)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 text-xs text-muted mb-1">Histórico da ligação</div>
      {h.historico_estado.length === 0 ? vazio('Sem registos de ligação.') : (
        <ul className="divide-y divide-line/70 text-[13px] max-h-56 overflow-auto">
          {h.historico_estado.map((e, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2">
              <span>{(e.rede ?? '—').toUpperCase()}{e.rssi != null ? ` · ${e.rssi} dBm` : ''}{e.bateria_pct != null ? ` · bat. ${e.bateria_pct}%` : ''}{e.satelites != null ? ` · ${e.satelites} sat.` : ''}</span>
              <span className="text-xs text-muted">{hora(e.criado_em)}</span>
            </li>
          ))}
        </ul>
      )}

      {h.alertas.length > 0 && (
        <>
          <div className="mt-6 text-xs text-muted mb-1">Alertas da viatura</div>
          <ul className="divide-y divide-line/70 text-[13px]">
            {h.alertas.map((a, i) => (
              <li key={i} className="py-2"><span className="font-semibold">{a.titulo}</span> <span className="text-muted">· {a.detalhe}</span> <span className="text-xs text-muted">{hora(a.criado_em)}</span></li>
            ))}
          </ul>
        </>
      )}
    </Section>
  )
}