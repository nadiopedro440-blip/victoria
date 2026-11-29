import { useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import { transportadoras, dispositivos } from '@/data/cadastros'
import { postos } from '@/data/mock'
import { useDados } from '@/lib/dados'
import * as A from '@/lib/acoes'

type Opcao = { v: string; l: string }
interface Campo { k: string; label: string; tipo?: 'text' | 'number' | 'email'; sel?: () => Opcao[]; obrig?: boolean }
interface Def {
  id: string
  titulo: string
  campos: Campo[]
  enviar: (v: Record<string, string>) => Promise<{ ok: boolean; dados?: unknown; erro?: string }>
}

const optTransp = (): Opcao[] => transportadoras.map((t) => ({ v: t.id, l: `${t.id} · ${t.nome}` }))
const optDisp = (): Opcao[] => dispositivos.filter((d) => d.matricula === '—').map((d) => ({ v: d.id, l: d.id }))
const optPosto = (): Opcao[] => postos.map((p) => ({ v: p.codigo, l: `${p.codigo} · ${p.nome}` }))
const optPerfil = (): Opcao[] => [
  { v: 'admin', l: 'Administrador central' },
  { v: 'regulador', l: 'Entidade reguladora' },
  { v: 'operador', l: 'Operador da central' },
  { v: 'transportadora', l: 'Transportadora' },
  { v: 'fiscal', l: 'Fiscal' },
]
const num = (s: string | undefined) => Number((s ?? '').replace(',', '.'))

const DEFS: Def[] = [
  {
    id: 'transportadora', titulo: 'Transportadora',
    campos: [
      { k: 'nome', label: 'Nome', obrig: true }, { k: 'nif', label: 'NIF', obrig: true },
      { k: 'licenca', label: 'Licença' }, { k: 'contacto', label: 'Contacto' },
    ],
    enviar: (v) => A.registarTransportadora({ nome: v.nome ?? '', nif: v.nif ?? '', licenca: v.licenca ?? '', contacto: v.contacto ?? '' }),
  },
  {
    id: 'dispositivo', titulo: 'Dispositivo IoT',
    campos: [{ k: 'firmware', label: 'Versão do firmware' }],
    enviar: (v) => A.registarDispositivo({ firmware: v.firmware ?? '' }),
  },
  {
    id: 'viatura', titulo: 'Viatura',
    campos: [
      { k: 'matricula', label: 'Matrícula', obrig: true }, { k: 'chassis', label: 'Chassis (VIN)', obrig: true },
      { k: 'marca', label: 'Marca' }, { k: 'modelo', label: 'Modelo' },
      { k: 'ano', label: 'Ano', tipo: 'number' }, { k: 'capacidade', label: 'Capacidade (litros)', tipo: 'number', obrig: true },
      { k: 'transportadora', label: 'Transportadora', sel: optTransp, obrig: true },
      { k: 'dispositivo', label: 'Dispositivo (livre)', sel: optDisp },
    ],
    enviar: (v) => A.registarViatura({
      matricula: v.matricula ?? '', marca: v.marca ?? '', modelo: v.modelo ?? '', ano: num(v.ano), chassis: v.chassis ?? '',
      capacidade: num(v.capacidade), transportadora: v.transportadora ?? '', dispositivo: v.dispositivo ?? '',
    }),
  },
  {
    id: 'motorista', titulo: 'Motorista',
    campos: [
      { k: 'nome', label: 'Nome', obrig: true }, { k: 'carta', label: 'Carta de condução', obrig: true },
      { k: 'categoria', label: 'Categoria' }, { k: 'transportadora', label: 'Transportadora', sel: optTransp, obrig: true },
    ],
    enviar: (v) => A.registarMotorista({ nome: v.nome ?? '', carta: v.carta ?? '', categoria: v.categoria ?? '', transportadora: v.transportadora ?? '' }),
  },
  {
    id: 'posto', titulo: 'Posto de controlo',
    campos: [
      { k: 'nome', label: 'Nome', obrig: true },
      { k: 'lat', label: 'Latitude', tipo: 'number', obrig: true }, { k: 'lng', label: 'Longitude', tipo: 'number', obrig: true },
    ],
    enviar: (v) => A.registarPosto({ nome: v.nome ?? '', lat: num(v.lat), lng: num(v.lng) }),
  },
  {
    id: 'fiscal', titulo: 'Fiscal',
    campos: [
      { k: 'nome', label: 'Nome', obrig: true }, { k: 'funcional', label: 'Nº funcional', obrig: true },
      { k: 'instituicao', label: 'Instituição', obrig: true }, { k: 'posto', label: 'Posto', sel: optPosto },
      { k: 'turno', label: 'Turno' }, { k: 'email', label: 'Email da conta (opcional)', tipo: 'email' },
    ],
    enviar: (v) => A.registarFiscal({
      nome: v.nome ?? '', funcional: v.funcional ?? '', instituicao: v.instituicao ?? '',
      posto: v.posto ?? '', turno: v.turno ?? '', email: v.email ?? '',
    }),
  },
  {
    id: 'perfil', titulo: 'Perfil de utilizador',
    campos: [
      { k: 'email', label: 'Email da conta', tipo: 'email', obrig: true }, { k: 'nome', label: 'Nome', obrig: true },
      { k: 'perfil', label: 'Perfil', sel: optPerfil, obrig: true },
      { k: 'transportadora', label: 'Transportadora (se perfil transportadora)', sel: optTransp },
    ],
    enviar: (v) => A.atribuirPerfil({ email: v.email ?? '', nome: v.nome ?? '', perfil: v.perfil ?? '', transportadora: v.transportadora ?? '' }),
  },
]

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand'

export default function Registos() {
  useDados()
  const [aba, setAba] = useState(DEFS[0]!.id)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const def = DEFS.find((d) => d.id === aba) ?? DEFS[0]!

  const mudar = (id: string) => { setAba(id); setVals({}); setMsg(null) }

  const enviar = async () => {
    const falta = def.campos.find((c) => c.obrig && !(vals[c.k] ?? '').trim())
    if (falta) { setMsg({ ok: false, texto: `Preencha: ${falta.label}` }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await def.enviar(vals)
    setAEnviar(false)
    if (r.ok) {
      setMsg({ ok: true, texto: r.dados ? `Registado: ${String(r.dados)}` : 'Registado.' })
      setVals({})
    } else {
      setMsg({ ok: false, texto: r.erro ?? 'Não foi possível registar.' })
    }
  }

  return (
    <>
      <PageHeader title="Registos" subtitle="Criar transportadoras, viaturas, motoristas, dispositivos, postos, fiscais e perfis. Cada registo fica na auditoria." />
      <div className="flex flex-wrap gap-2 mb-4">
        {DEFS.map((d) => (
          <button key={d.id} type="button" onClick={() => mudar(d.id)} className={d.id === aba ? 'btn btn-primary' : 'btn'}>{d.titulo}</button>
        ))}
      </div>
      <Section title={def.titulo} subtitle="Os campos com * são obrigatórios">
        <div className="grid gap-4 sm:grid-cols-2">
          {def.campos.map((c) => (
            <label key={def.id + c.k} className="block">
              <span className="text-xs text-muted">{c.label}{c.obrig ? ' *' : ''}</span>
              {c.sel ? (
                <select className={campo} value={vals[c.k] ?? ''} onChange={(e) => setVals({ ...vals, [c.k]: e.target.value })}>
                  <option value="">Seleccionar…</option>
                  {c.sel().map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
                </select>
              ) : (
                <input
                  className={campo} type={c.tipo ?? 'text'} step={c.tipo === 'number' ? 'any' : undefined}
                  value={vals[c.k] ?? ''} onChange={(e) => setVals({ ...vals, [c.k]: e.target.value })}
                />
              )}
            </label>
          ))}
        </div>
        {msg && (
          <div className={'mt-4 rounded-lg border px-3.5 py-2.5 text-sm ' + (msg.ok ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger')}>{msg.texto}</div>
        )}
        <div className="mt-5">
          <button type="button" className="btn btn-primary" disabled={aEnviar} onClick={() => void enviar()}>Registar</button>
        </div>
      </Section>
    </>
  )
}