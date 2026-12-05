import { useState } from 'react'
import { MapPin, Play } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge } from '@/components/ui/Badges'
import MapaViagem from '@/components/MapaViagem'
import FerramentasMotorista from '@/components/FerramentasMotorista'
import { operacoes } from '@/data/mock'
import { viaturas } from '@/data/cadastros'
import { carregarDados, useDados } from '@/lib/dados'
import { litros } from '@/lib/format'
import { motoristaChegou, motoristaConfirmarEntrega, motoristaIniciarViagem } from '@/lib/acoes'

const posicao = () =>
  new Promise<{ lat: number; lng: number }>((res, rej) => {
    if (!navigator.geolocation) { rej(new Error('Este telemóvel não dá a localização.')); return }
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => rej(new Error('Não foi possível obter a localização. Ative o GPS e permita o acesso.')),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  })

export default function MinhaViagem() {
  useDados()
  const op = operacoes.find((o) => o.estado !== 'concluida')
  const viatura = viaturas[0]
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [codigo, setCodigo] = useState('')
  const [a, setA] = useState(false)

  const iniciar = async () => {
    if (!op) return
    setA(true); setMsg(null)
    try {
      const p = await posicao()
      const r = await motoristaIniciarViagem(op.id, p.lat, p.lng)
      if (!r.ok) setMsg({ ok: false, t: r.erro ?? 'Não foi possível iniciar a viagem.' })
      else { setMsg({ ok: true, t: 'Viagem iniciada. A transportadora foi notificada. Boa viagem!' }); await carregarDados(true) }
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }) }
    setA(false)
  }

  const cheguei = async () => {
    if (!op) return
    setA(true); setMsg(null)
    try {
      const p = await posicao()
      const r = await motoristaChegou(op.id, p.lat, p.lng)
      if (!r.ok) setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar a chegada.' })
      else { setMsg({ ok: true, t: 'Chegada registada. Peça o código de entrega ao recetor.' }); await carregarDados(true) }
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }) }
    setA(false)
  }

  const entregar = async () => {
    if (!op || !codigo.trim()) { setMsg({ ok: false, t: 'Escreva o código de entrega.' }); return }
    setA(true); setMsg(null)
    try {
      const p = await posicao()
      const r = await motoristaConfirmarEntrega(op.id, codigo.trim(), p.lat, p.lng)
      if (!r.ok) setMsg({ ok: false, t: r.erro ?? 'Não foi possível confirmar.' })
      else if (r.dados && r.dados.ok === false) setMsg({ ok: false, t: r.dados.erro ?? 'Código incorreto.' })
      else { setMsg({ ok: true, t: 'Entrega confirmada. Operação encerrada.' }); setCodigo(''); await carregarDados(true) }
    } catch (e) { setMsg({ ok: false, t: (e as Error).message }) }
    setA(false)
  }

  if (!op) {
    return (
      <>
        <PageHeader title="A minha viagem" />
        <FerramentasMotorista />
        <section className="card">
          <EstadoVazio titulo="Sem operação atribuída" texto={viatura ? `A sua viatura é ${viatura.matricula}. Quando a transportadora criar uma operação, aparece aqui.` : 'Ainda não tem viatura atribuída. Fale com a sua transportadora.'} />
        </section>
      </>
    )
  }

  const emViagem = op.estado === 'em_transito' || op.estado === 'com_anomalia'

  return (
    <>
      <PageHeader title="A minha viagem" subtitle="A sua operação, o trajeto e o percurso em tempo real." />
      <Section className="mb-4" title={op.id} right={<EstadoBadge estado={op.estado} />}>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4 text-[13.5px]">
          <div><div className="text-xs text-muted">Viatura</div><div className="mt-1"><span className="plate text-xs">{op.matricula}</span></div></div>
          <div><div className="text-xs text-muted">Origem</div><div className="mt-1 font-medium">{op.origem}</div></div>
          <div><div className="text-xs text-muted">Destino</div><div className="mt-1 font-medium">{op.destino}</div></div>
          <div><div className="text-xs text-muted">Carga</div><div className="mt-1 font-medium">{op.combustivel} · {litros(op.litros)}</div></div>
        </div>

        {op.estado === 'autorizada' && (
          <div className="mt-5 rounded-lg border border-line bg-elevated/50 p-4">
            <button className="btn btn-primary w-full !py-4 !text-[15px]" disabled={a} onClick={() => void iniciar()}><Play className="size-5" /> Iniciar viagem</button>
            <p className="mt-3 text-xs text-muted">Ao iniciar, declara que é o condutor desta operação. Só funciona junto da origem, com o GPS do telemóvel ligado. A transportadora é notificada.</p>
          </div>
        )}

        {emViagem && (
          <div className="mt-5">
            <button className="btn !py-3" disabled={a} onClick={() => void cheguei()}><MapPin className="size-4" /> Cheguei ao destino</button>
            <p className="mt-2 text-xs text-muted">Só funciona a menos de 500 m do destino, com o GPS do telemóvel ligado.</p>
          </div>
        )}

        {op.estado === 'em_descarga' && (
          <div className="mt-5 rounded-lg border border-line bg-elevated/50 p-4">
            <div className="text-[13.5px] font-semibold">Confirmar a entrega</div>
            <p className="mt-1 text-xs text-muted">Peça o código de 6 dígitos ao recetor e escreva-o aqui. Só é aceite no local da entrega.</p>
            <div className="mt-3 flex gap-2">
              <input className="block w-40 rounded-lg border border-line bg-elevated px-3 py-3 text-center font-mono text-xl tracking-[0.3em]" inputMode="numeric" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
              <button className="btn btn-primary !py-3" disabled={a} onClick={() => void entregar()}>Confirmar entrega</button>
            </div>
          </div>
        )}
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      </Section>
      <FerramentasMotorista id={op.id} estado={op.estado} />
      <MapaViagem id={op.id} />
    </>
  )
}