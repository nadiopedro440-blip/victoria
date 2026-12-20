import { useState } from 'react'
import { Building2, Download, ShieldCheck, TriangleAlert, Truck } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import StatStrip from '@/components/ui/StatStrip'
import Section from '@/components/ui/Section'
import DataTable, { type Column } from '@/components/ui/DataTable'
import Tag from '@/components/ui/Tag'
import { transportadoras, type Transportadora } from '@/data/cadastros'
import { exportCsv } from '@/lib/csv'
import { useAuth } from '@/lib/auth'
import { carregarDados, useDados } from '@/lib/dados'
import { editarTransportadora, registarTransportadora } from '@/lib/acoes'

const LIC = {
  valida: { tom: 'ok', label: 'Válida' },
  a_expirar: { tom: 'warn', label: 'A expirar' },
  suspensa: { tom: 'danger', label: 'Suspensa' },
} as const
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px]'

export default function Transportadoras() {
  useDados()
  const { user } = useAuth()
  const admin = user?.perfil === 'admin'
  const [ed, setEd] = useState<{ id: string; nome: string; nif: string; licenca: string; estado: string; contacto: string } | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  const [a, setA] = useState(false)
  const [nova, setNova] = useState<{ nome: string; nif: string; licenca: string; contacto: string } | null>(null)
  const criar = async () => {
    if (!nova) return
    if (!nova.nome.trim() || !nova.nif.trim()) { setMsg({ ok: false, t: 'Preencha o nome e o NIF.' }); return }
    setA(true)
    setMsg(null)
    const r = await registarTransportadora(nova)
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível registar.' }); return }
    setMsg({ ok: true, t: 'Transportadora ' + String(r.dados ?? '') + ' registada.' })
    setNova(null)
    await carregarDados(true)
  }

  const abrir = (t: Transportadora) => {
    setMsg(null)
    setEd({ id: t.id, nome: t.nome, nif: t.nif, licenca: t.licenca === '—' ? '' : (t.licenca ?? ''), estado: t.estado, contacto: t.contacto === '—' ? '' : (t.contacto ?? '') })
  }
  const guardar = async () => {
    if (!ed) return
    setA(true)
    setMsg(null)
    const r = await editarTransportadora(ed)
    setA(false)
    if (!r.ok) { setMsg({ ok: false, t: r.erro ?? 'Não foi possível guardar.' }); return }
    setMsg({ ok: true, t: `Transportadora ${ed.id} atualizada.` })
    setEd(null)
    await carregarDados(true)
  }

  const columns: Column<Transportadora>[] = [
    { header: 'Transportadora', cell: (t) => (<div><div className="font-semibold">{t.nome}</div><div className="text-[11.5px] text-muted font-mono">{t.id}</div></div>) },
    { header: 'NIF', cell: (t) => <span className="font-mono text-[12.5px]">{t.nif}</span> },
    { header: 'Licença', cell: (t) => <span className="font-mono text-[12.5px]">{t.licenca}</span> },
    { header: 'Situação', cell: (t) => <Tag tom={LIC[t.estado].tom}>{LIC[t.estado].label}</Tag> },
    { header: 'Frota', cell: (t) => <span className="tnum">{t.frota} viaturas</span> },
    { header: 'Operações/mês', cell: (t) => <span className="tnum">{t.operacoesMes}</span> },
    { header: 'Contacto', cell: (t) => <span className="text-muted">{t.contacto}</span> },
    ...(admin ? [{ header: 'Acções', cell: (t: Transportadora) => <button className="btn !py-1.5 !px-2.5 text-xs" onClick={() => abrir(t)}>Editar</button> } as Column<Transportadora>] : []),
  ]

  return (
    <>
      <PageHeader
        title="Transportadoras"
        subtitle="Cadastro central das empresas autorizadas a operar no transporte de combustíveis."
        actions={<button className="btn" onClick={() => exportCsv('transportadoras.csv', transportadoras)}><Download className="size-4" /> Exportar CSV</button>}
      />
      <StatStrip
        items={[
          { label: 'Transportadoras', value: transportadoras.length, icon: Building2, tone: 'info' },
          { label: 'Licença válida', value: transportadoras.filter((t) => t.estado === 'valida').length, icon: ShieldCheck, tone: 'ok' },
          { label: 'A expirar / suspensas', value: transportadoras.filter((t) => t.estado !== 'valida').length, icon: TriangleAlert, tone: 'warn' },
          { label: 'Frota total', value: transportadoras.reduce((s, t) => s + t.frota, 0), icon: Truck, tone: 'brand' },
        ]}
      />
      {msg && <div className={'mb-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.t}</div>}
      {admin && !ed && (nova ? (
        <Section className="mb-4" title="Nova transportadora" subtitle="Cria uma transportadora nova, com um ID novo. Não altera as existentes.">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">NIF *</span><input className={campo} value={nova.nif} onChange={(e) => setNova({ ...nova, nif: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">Licença</span><input className={campo} value={nova.licenca} onChange={(e) => setNova({ ...nova, licenca: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">Contacto</span><input className={campo} value={nova.contacto} onChange={(e) => setNova({ ...nova, contacto: e.target.value })} /></label>
          </div>
          <div className="mt-4 flex gap-2"><button className="btn btn-primary" disabled={a} onClick={() => void criar()}>Registar</button><button className="btn" onClick={() => setNova(null)}>Cancelar</button></div>
        </Section>
      ) : (
        <div className="mb-4"><button className="btn btn-primary" onClick={() => { setMsg(null); setNova({ nome: '', nif: '', licenca: '', contacto: '' }) }}>Nova transportadora</button></div>
      ))}
      {admin && ed && (
        <Section className="mb-4" title={`Editar ${ed.id}`} subtitle="As alterações ficam na auditoria.">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="text-xs text-muted">Nome *</span><input className={campo} value={ed.nome} onChange={(e) => setEd({ ...ed, nome: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">NIF *</span><input className={campo} value={ed.nif} onChange={(e) => setEd({ ...ed, nif: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">Licença</span><input className={campo} value={ed.licenca} onChange={(e) => setEd({ ...ed, licenca: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">Contacto</span><input className={campo} value={ed.contacto} onChange={(e) => setEd({ ...ed, contacto: e.target.value })} /></label>
            <label className="block"><span className="text-xs text-muted">Situação da licença</span>
              <select className={campo} value={ed.estado} onChange={(e) => setEd({ ...ed, estado: e.target.value })}>
                <option value="valida">Válida</option><option value="a_expirar">A expirar</option><option value="suspensa">Suspensa</option>
              </select></label>
          </div>
          <div className="mt-4 flex gap-2"><button className="btn btn-primary" disabled={a} onClick={() => void guardar()}>Guardar</button><button className="btn" onClick={() => setEd(null)}>Cancelar</button></div>
        </Section>
      )}
      <DataTable
        rows={transportadoras}
        columns={columns}
        getKey={(t) => t.id}
        searchText={(t) => `${t.nome} ${t.nif} ${t.licenca} ${t.id}`}
        searchPlaceholder="Pesquisar nome, NIF ou licença…"
        empty="Ainda não há transportadoras registadas"
      />
    </>
  )
}