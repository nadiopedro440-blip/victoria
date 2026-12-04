import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import EstadoVazio from '@/components/ui/EstadoVazio'
import { EstadoBadge } from '@/components/ui/Badges'
import MapaViagem from '@/components/MapaViagem'
import { operacoes } from '@/data/mock'
import { viaturas } from '@/data/cadastros'
import { carregarDados, useDados } from '@/lib/dados'
import { litros } from '@/lib/format'
import { motoristaConfirmar } from '@/lib/acoes'

export default function MinhaViagem() {
  useDados()
  const op = operacoes.find((o) => o.estado !== 'concluida')
  const viatura = viaturas[0]
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const confirmar = async () => {
    if (!op) return
    setA(true)
    setMsg(null)
    const r = await motoristaConfirmar(op.id)
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível confirmar.' }); return }
    setMsg({ ok: true, t: 'Confirmado. Aguarde a autorização de partida do operador.' })
    await carregarDados(true)
  }

  if (!op) {
    return (
      <>
        <PageHeader title="A minha viagem" />
        <section className="card">
          <EstadoVazio
            titulo="Sem operação atribuída"
            texto={viatura ? `A sua viatura é ${viatura.matricula}. Quando a transportadora criar uma operação, aparece aqui.` : 'Ainda não tem viatura atribuída. Fale com a sua transportadora.'}
          />
        </section>
      </>
    )
  }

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

        {op.estado === 'autorizada' && !op.motoristaConfirmou && (
          <div className="mt-5 rounded-lg border border-warn/40 bg-warn/10 p-4">
            <div className="text-[13.5px] font-semibold">Confirme que é o condutor desta operação</div>
            <p className="mt-1 text-xs text-muted">A partida só pode ser autorizada depois da sua confirmação. Ao confirmar, declara que é o motorista registado para esta viatura.</p>
            <button className="btn btn-primary mt-3 !py-3" disabled={a} onClick={() => void confirmar()}><CheckCircle2 className="size-4" /> Sou o condutor desta operação</button>
          </div>
        )}
        {op.estado === 'autorizada' && op.motoristaConfirmou && (
          <div className="mt-5 flex items-center gap-2 text-[13px] text-ok"><CheckCircle2 className="size-4" /> Confirmado. A aguardar a autorização de partida.</div>
        )}
        {msg && <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      </Section>
      <MapaViagem id={op.id} />
    </>
  )
}