import { useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { motoristas, type Motorista } from '@/data/cadastros'
import { useAuth } from '@/lib/auth'
import { carregarDados, useDados } from '@/lib/dados'
import { criarContaMotorista, decidirMotorista, eliminarMotorista, redefinirSenhaMotorista } from '@/lib/acoes'
import { gerarSenha } from '@/lib/senha'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'
const btn = 'btn !py-1.5 !px-2.5 text-xs'

export default function Motoristas() {
  useDados()
  const { user } = useAuth()
  const gere = user?.perfil === 'admin' || user?.perfil === 'transportadora'
  const [mot, setMot] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)

  const semConta = motoristas.filter((m) => m.aprovacao === 'aprovado' && !m.contaLigada)

  const criarConta = async () => {
    if (!mot || !email.trim() || !senha) { setMsg({ ok: false, t: 'Seleccione o motorista e indique o email e a palavra-passe.' }); return }
    setA(true); setMsg(null)
    const r = await criarContaMotorista({ motorista: mot, email, senha })
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível criar a conta.' }); return }
    setMsg({ ok: true, t: `Conta criada: ${String(r.dados)} · palavra-passe: ${senha} (copie agora; não volta a ser mostrada).` })
    setMot(''); setEmail(''); setSenha('')
    await carregarDados(true)
  }

  const redefinir = async (m: Motorista) => {
    const nova = gerarSenha()
    setA(true); setMsg(null)
    const r = await redefinirSenhaMotorista({ motorista: m.id, senha: nova })
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Nova palavra-passe de ${m.nome}: ${nova} (copie agora; não volta a ser mostrada).` } : { ok: false, t: r.erro ?? 'Não foi possível redefinir.' })
  }

  const eliminar = async (m: Motorista) => {
    if (!window.confirm(`Eliminar o motorista ${m.nome}? A conta de acesso também é apagada. Isto não se pode desfazer.`)) return
    setA(true); setMsg(null)
    const r = await eliminarMotorista(m.id)
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Motorista ${m.nome} eliminado.` } : { ok: false, t: r.erro ?? 'Não foi possível eliminar.' })
    await carregarDados(true)
  }

  const decidir = async (m: Motorista, d: string, texto: string) => {
    setA(true); setMsg(null)
    const r = await decidirMotorista(m.id, d)
    setA(false)
    setMsg(r.ok ? { ok: true, t: `Motorista ${m.nome}: ${texto}.` } : { ok: false, t: r.erro ?? 'Não foi possível concluir.' })
    await carregarDados(true)
  }

  const colunas: Column<Motorista>[] = [
    { header: 'Motorista', cell: (m) => <div><div className="font-semibold">{m.nome}</div><div className="text-[11.5px] text-muted font-mono">{m.id}</div></div> },
    { header: 'Carta', cell: (m) => <span className="font-mono text-[12.5px]">{m.carta}</span> },
    { header: 'Viatura', cell: (m) => (m.viatura ? <span className="plate text-xs">{m.viatura}</span> : <span className="text-muted">Sem viatura</span>) },
    { header: 'Conta', cell: (m) => <Tag tom={m.contaLigada ? 'ok' : 'neutral'}>{m.contaLigada ? 'Com acesso' : 'Sem conta'}</Tag> },
    {
      header: 'Estado',
      cell: (m) => m.aprovacao === 'pendente' ? <Tag tom="warn">Por aprovar</Tag>
        : m.aprovacao === 'rejeitado' ? <Tag tom="danger">Rejeitado</Tag>
        : <Tag tom={m.estado === 'autorizado' ? 'ok' : 'danger'}>{m.estado === 'autorizado' ? 'Autorizado' : 'Suspenso'}</Tag>,
    },
    ...(gere
      ? [{
          header: 'Acções',
          cell: (m: Motorista) => (
            <div className="flex flex-wrap gap-2">
              {m.aprovacao === 'pendente' && <button className={btn + ' btn-primary'} disabled={a} onClick={() => void decidir(m, 'aprovar', 'aprovado')}>Aprovar</button>}
              {m.aprovacao === 'pendente' && <button className={btn} disabled={a} onClick={() => void decidir(m, 'rejeitar', 'rejeitado')}>Rejeitar</button>}
              {m.aprovacao === 'aprovado' && m.estado === 'autorizado' && <button className={btn} disabled={a} onClick={() => void decidir(m, 'suspender', 'suspenso')}>Suspender</button>}
              {m.aprovacao === 'aprovado' && m.estado === 'suspenso' && <button className={btn} disabled={a} onClick={() => void decidir(m, 'reativar', 'reativado')}>Reativar</button>}
              {m.contaLigada && <button className={btn} disabled={a} onClick={() => void redefinir(m)}>Redefinir palavra-passe</button>}
              <button className={btn} disabled={a} onClick={() => void eliminar(m)}>Eliminar</button>
            </div>
          ),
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
          { label: 'Sem conta de acesso', value: semConta.length, tone: 'warn' },
        ]}
      />
      {gere && semConta.length > 0 && (
        <Section className="mb-4" title="Criar conta de acesso" subtitle="O motorista entra com este email e esta palavra-passe e pode confirmar as suas operações no telemóvel.">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs text-muted">Motorista</span>
              <select className={campo} value={mot} onChange={(e) => setMot(e.target.value)}>
                <option value="">Seleccionar…</option>
                {semConta.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </select>
            </label>
            <label className="block"><span className="text-xs text-muted">Email *</span><input className={campo} type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="block sm:col-span-2">
              <span className="text-xs text-muted">Palavra-passe inicial * (mínimo 10 caracteres)</span>
              <div className="flex gap-2"><input className={campo} value={senha} onChange={(e) => setSenha(e.target.value)} /><button type="button" className="btn mt-1" onClick={() => setSenha(gerarSenha())}>Gerar</button></div>
            </label>
          </div>
          <div className="mt-4"><button className="btn btn-primary" disabled={a} onClick={() => void criarConta()}>Criar conta</button></div>
        </Section>
      )}
      {msg && <div className={'mb-4 break-all rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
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