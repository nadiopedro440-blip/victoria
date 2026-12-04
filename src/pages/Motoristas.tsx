import { useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { motoristas, type Motorista } from '@/data/cadastros'
import { useAuth } from '@/lib/auth'
import { carregarDados, useDados } from '@/lib/dados'
import { decidirMotorista, ligarContaMotorista } from '@/lib/acoes'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function Motoristas() {
  useDados()
  const { user } = useAuth()
  const admin = user?.perfil === 'admin'
  const gere = admin || user?.perfil === 'transportadora'
  const [mot, setMot] = useState('')
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const semConta = motoristas.filter((m) => m.aprovacao === 'aprovado' && !m.contaLigada)

  const ligar = async () => {
    if (!mot || !email.trim()) { setMsg({ ok: false, t: 'Seleccione o motorista e indique o email da conta.' }); return }
    setA(true)
    setMsg(null)
    const r = await ligarContaMotorista(mot, email)
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível ligar a conta.' }); return }
    setMsg({ ok: true, t: 'Conta ligada. O motorista já pode entrar com o seu email.' })
    setMot(''); setEmail('')
    await carregarDados(true)
  }

  const decidir = async (m: Motorista, d: string) => {
    setA(true)
    const r = await decidirMotorista(m.id, d)
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Motorista ${m.nome}: ${d === 'suspender' ? 'suspenso' : 'reativado'}.` } : { ok: false, t: r.erro ?? 'Não foi possível concluir.' })
    await carregarDados(true)
  }

  const colunas: Column<Motorista>[] = [
    { header: 'Motorista', cell: (m) => <div><div className="font-semibold">{m.nome}</div><div className="text-[11.5px] text-muted font-mono">{m.id}</div></div> },
    { header: 'Carta', cell: (m) => <span className="font-mono text-[12.5px]">{m.carta}</span> },
    { header: 'Viatura', cell: (m) => (m.viatura ? <span className="plate text-xs">{m.viatura}</span> : <span className="text-muted">Sem viatura</span>) },
    { header: 'Conta', cell: (m) => <Tag tom={m.contaLigada ? 'ok' : 'neutral'}>{m.contaLigada ? 'Ligada' : 'Por ligar'}</Tag> },
    {
      header: 'Estado',
      cell: (m) => m.aprovacao === 'pendente' ? <Tag tom="warn">Por aprovar</Tag>
        : m.aprovacao === 'rejeitado' ? <Tag tom="danger">Rejeitado</Tag>
        : <Tag tom={m.estado === 'autorizado' ? 'ok' : 'danger'}>{m.estado === 'autorizado' ? 'Autorizado' : 'Suspenso'}</Tag>,
    },
    ...(admin
      ? [{
          header: 'Controlo',
          cell: (m: Motorista) => m.aprovacao === 'aprovado' && m.estado === 'autorizado'
            ? <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(m, 'suspender')}>Suspender</button>
            : m.aprovacao === 'aprovado'
              ? <button className="btn !py-1.5 !px-2.5 text-xs" disabled={a} onClick={() => void decidir(m, 'reativar')}>Reativar</button>
              : null,
        } as Column<Motorista>]
      : []),
  ]

  return (
    <>
      <PageHeader title="Motoristas" subtitle="Cada motorista tem a sua conta e a sua viatura. A viatura atribui-se na página Viaturas." />
      <StatStrip
        items={[
          { label: 'Motoristas', value: motoristas.length },
          { label: 'Autorizados', value: motoristas.filter((m) => m.aprovacao === 'aprovado' && m.estado === 'autorizado').length },
          { label: 'Por aprovar', value: motoristas.filter((m) => m.aprovacao === 'pendente').length, tone: 'warn' },
        ]}
      />
      {gere && semConta.length > 0 && (
        <Section className="mb-4" title="Ligar conta de acesso" subtitle="O administrador cria a conta (perfil motorista). Aqui liga-a ao motorista pelo email.">
          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <label className="block">
              <span className="text-xs text-muted">Motorista</span>
              <select className={campo} value={mot} onChange={(e) => setMot(e.target.value)}>
                <option value="">Seleccionar…</option>
                {semConta.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
            </label>
            <label className="block"><span className="text-xs text-muted">Email da conta</span><input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <div><button className="btn btn-primary" disabled={a} onClick={() => void ligar()}>Ligar conta</button></div>
          </div>
        </Section>
      )}
      {msg && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      <DataTable
        rows={motoristas}
        columns={colunas}
        getKey={(m) => m.id}
        searchText={(m) => `${m.nome} ${m.carta} ${m.id} ${m.viatura ?? ''}`}
        searchPlaceholder="Pesquisar nome, carta ou matrícula…"
        empty="Ainda não há motoristas registados"
      />
    </>
  )
}