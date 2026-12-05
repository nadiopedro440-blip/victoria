import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Navigation, Phone } from 'lucide-react'
import Section from '@/components/ui/Section'
import QrOperacao from '@/components/QrOperacao'
import { supabase } from '@/lib/supabase'
import { litros } from '@/lib/format'

interface Ponto { nome: string; lat: number; lng: number; contacto?: string | null; telefone?: string | null }
interface Painel { origem: Ponto | null; destino: Ponto | null; historico: { id: string; origem: string; destino: string; litros: number; criado_em: string }[] }

const TIPOS = [['avaria', 'Avaria'], ['acidente', 'Acidente'], ['paragem', 'Paragem forçada'], ['estrada', 'Estrada cortada'], ['seguranca', 'Segurança']] as const

const onde = () => new Promise<GeolocationPosition | null>((res) => {
  if (!navigator.geolocation) { res(null); return }
  navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: true, timeout: 10000 })
})

export default function FerramentasMotorista({ id, estado }: { id?: string; estado?: string }) {
  const [p, setP] = useState<Painel | null>(null)
  const [erro, setErro] = useState('')
  const [gps, setGps] = useState('')
  const [detalhe, setDetalhe] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const emViagem = estado === 'em_transito' || estado === 'com_anomalia'

  useEffect(() => {
    let vivo = true
    void supabase.rpc('motorista_painel').then((r) => {
      if (!vivo) return
      if (r.error) setErro(r.error.message)
      else setP(r.data as Painel)
    })
    return () => { vivo = false }
  }, [id, estado])

  const enviarPosicao = useCallback(async () => {
    if (!id) return
    const pos = await onde()
    if (!pos) { setGps('Sem GPS: ative a localização.'); return }
    const r = await supabase.rpc('motorista_posicao', { p_operacao: id, p_lat: pos.coords.latitude, p_lng: pos.coords.longitude })
    setGps(r.error ? `Posição não enviada: ${r.error.message}` : `Última posição enviada às ${new Date().toLocaleTimeString('pt-PT')}`)
  }, [id])

  useEffect(() => {
    if (!emViagem) return
    void enviarPosicao()
    const t = window.setInterval(() => void enviarPosicao(), 30000)
    return () => window.clearInterval(t)
  }, [emViagem, enviarPosicao])

  const reportar = async (tipo: string, nome: string) => {
    if (!id || !window.confirm(`Enviar a ocorrência "${nome}"?`)) return
    setA(true); setMsg(null)
    const pos = await onde()
    const r = await supabase.rpc('motorista_ocorrencia', { p_operacao: id, p_tipo: tipo, p_detalhe: detalhe, p_lat: pos?.coords.latitude ?? null, p_lng: pos?.coords.longitude ?? null })
    setA(false)
    if (r.error) { setMsg({ ok: false, t: r.error.message }); return }
    setDetalhe(''); setMsg({ ok: true, t: 'Ocorrência enviada. Fica nos alertas.' })
  }

  const alvo = estado === 'autorizada' ? p?.origem : p?.destino

  return (
    <div className="mb-4 space-y-4">
      {erro && <div className="text-sm text-danger">{erro}</div>}
      {id && (
        <>
          <Section title="Na estrada" subtitle={emViagem ? (gps || 'A enviar a posição…') : undefined}>
            <div className="flex flex-wrap gap-2">
              {alvo && <a className="btn btn-primary !py-3" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${alvo.lat},${alvo.lng}&travelmode=driving`}><Navigation className="size-4" /> Navegar até {alvo.nome}</a>}
              {p?.destino?.telefone && <a className="btn !py-3" href={`tel:${p.destino.telefone}`}><Phone className="size-4" /> Ligar ao recetor{p.destino.contacto ? ` (${p.destino.contacto})` : ''}</a>}
              <a className="btn !py-3" href="tel:111"><Phone className="size-4" /> Polícia 111</a>
              <a className="btn !py-3" href="tel:115"><Phone className="size-4" /> Bombeiros 115</a>
            </div>
            {emViagem && <p className="mt-3 text-xs text-muted">Mantenha esta página aberta e o ecrã ligado para a posição continuar a ser enviada.</p>}
          </Section>
          <Section title="Reportar ocorrência" subtitle="Fica registada nos alertas, com a sua posição">
            <input className="block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]" maxLength={300} placeholder="O que aconteceu? (opcional)" value={detalhe} onChange={(e) => setDetalhe(e.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              {TIPOS.map(([k, nome]) => <button key={k} className="btn !py-3" disabled={a} onClick={() => void reportar(k, nome)}><AlertTriangle className="size-4" /> {nome}</button>)}
            </div>
            {msg && <div className={'mt-3 text-sm ' + (msg.ok ? 'text-ok' : 'text-danger')}>{msg.t}</div>}
          </Section>
          <Section title="QR para o fiscal" subtitle="Mostre este código no posto de controlo">
            <div className="flex items-center gap-4"><QrOperacao valor={id} tamanho={160} /><span className="font-mono text-sm">{id}</span></div>
          </Section>
        </>
      )}
      <Section title="Viagens concluídas" subtitle="As últimas 10">
        {!p?.historico.length ? <div className="text-[13px] text-muted">Ainda não há viagens concluídas.</div> : (
          <ul>
            {p.historico.map((h) => (
              <li key={h.id} className="flex justify-between gap-3 border-t border-line/70 py-2 text-[13px] first:border-0">
                <span><span className="font-mono">{h.id}</span> · {h.origem} → {h.destino}</span>
                <span className="shrink-0 text-muted">{litros(h.litros)} · {new Date(h.criado_em).toLocaleDateString('pt-PT')}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  )
}