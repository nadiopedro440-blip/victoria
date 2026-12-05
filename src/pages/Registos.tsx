import { useEffect, useState } from 'react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import { transportadoras, dispositivos, viaturas } from '@/data/cadastros'
import { postos } from '@/data/mock'
import { useDados } from '@/lib/dados'
import * as A from '@/lib/acoes'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

type Opcao = { v: string; l: string }
interface Campo { k: string; label: string; tipo?: 'text' | 'number' | 'email' | 'password'; sel?: () => Opcao[]; obrig?: boolean }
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
  
  { v: 'transportadora', l: 'Transportadora' },
  { v: 'fiscal', l: 'Fiscal' },
  
  
  
  { v: 'motorista', l: 'Motorista' },
]
const num = (s: string | undefined) => Number((s ?? '').replace(',', '.'))

const BASE: Def[] = [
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
      { k: 'transportadora', label: 'Transportadora (se perfil transportadora ou motorista)', sel: optTransp },
    ],
    enviar: (v) => A.atribuirPerfil({ email: v.email ?? '', nome: v.nome ?? '', perfil: v.perfil ?? '', transportadora: v.transportadora ?? '' }),
  },
]

let ROTAS: Opcao[] = []
let LOCAIS: Opcao[] = []
const optLocal = (): Opcao[] => LOCAIS
const optRota = (): Opcao[] => ROTAS
const optViat = (): Opcao[] => viaturas.filter((v) => v.aprovacao === 'ativa' && v.motoristaId).map((v) => ({ v: v.matricula, l: `${v.matricula} · ${v.transportadora}` }))

const optTodosDisp = (): Opcao[] => dispositivos.map((d) => ({ v: d.id, l: d.matricula === '—' ? d.id : `${d.id} · ${d.matricula}` }))
const optComb = (): Opcao[] => ['Gasolina', 'Gasóleo', 'Petróleo iluminante'].map((c) => ({ v: c, l: c }))
const optTipoPonto = (): Opcao[] => [
  { v: 'origem', l: 'Origem (refinaria)' },
  { v: 'posto', l: 'Posto de controlo' },
  { v: 'bifurcacao', l: 'Bifurcação' },
  { v: 'desvio', l: 'Percurso de desvio' },
  { v: 'destino', l: 'Destino' },
  { v: 'outro', l: 'Outro' },
]

const NOVOS: Def[] = [
  {
    id: 'ponto', titulo: 'Ponto da pista',
    campos: [
      { k: 'tag', label: 'Etiqueta RFID (código)', obrig: true }, { k: 'nome', label: 'Nome', obrig: true },
      { k: 'tipo', label: 'Tipo', sel: optTipoPonto, obrig: true }, { k: 'posto', label: 'Posto de controlo (se tipo posto)', sel: optPosto },
    ],
    enviar: (v) => A.registarPontoPista({ tag: v.tag ?? '', nome: v.nome ?? '', tipo: v.tipo ?? '', posto: v.posto ?? '' }),
  },
  {
    id: 'rota', titulo: 'Rota autorizada',
    campos: [
      { k: 'nome', label: 'Nome da rota', obrig: true },
      { k: 'tags', label: 'Etiquetas por ordem, separadas por vírgula (origem primeiro, destino por último)', obrig: true },
    ],
    enviar: (v) => A.registarRota({ nome: v.nome ?? '', tags: v.tags ?? '' }),
  },
  {
    id: 'operacao', titulo: 'Operação de transporte',
    campos: [
      { k: 'matricula', label: 'Viatura (ativa, com motorista atribuído)', sel: optViat, obrig: true },
      { k: 'combustivel', label: 'Combustível', sel: optComb, obrig: true }, { k: 'litros', label: 'Quantidade declarada (litros)', tipo: 'number', obrig: true },
      { k: 'origem', label: 'Origem (local aprovado)', sel: optLocal, obrig: true }, { k: 'destino', label: 'Destino (local aprovado)', sel: optLocal, obrig: true },
      { k: 'rota', label: 'Rota autorizada', sel: optRota, obrig: true },
    ],
    enviar: (v) => A.criarOperacaoReal({
      matricula: v.matricula ?? '', combustivel: v.combustivel ?? '', litros: num(v.litros),
      origem: v.origem ?? '', destino: v.destino ?? '', rota: v.rota ?? '',
    }),
  },
  {
    id: 'chave', titulo: 'Chave do dispositivo',
    campos: [{ k: 'dispositivo', label: 'Dispositivo', sel: optTodosDisp, obrig: true }],
    enviar: (v) => A.gerarChaveDispositivo({ dispositivo: v.dispositivo ?? '' }),
  },
]

const PEDIDOS: Def[] = [
  {
    id: 'viatura_pedido', titulo: 'Nova viatura',
    campos: [
      { k: 'matricula', label: 'Matrícula', obrig: true }, { k: 'chassis', label: 'Chassis (VIN)', obrig: true },
      { k: 'marca', label: 'Marca' }, { k: 'modelo', label: 'Modelo' },
      { k: 'ano', label: 'Ano', tipo: 'number' }, { k: 'capacidade', label: 'Capacidade (litros)', tipo: 'number', obrig: true },
    ],
    enviar: (v) => A.pedirViatura({ matricula: v.matricula ?? '', chassis: v.chassis ?? '', marca: v.marca ?? '', modelo: v.modelo ?? '', ano: num(v.ano), capacidade: num(v.capacidade) }),
  },
  {
    id: 'motorista_pedido', titulo: 'Novo motorista',
    campos: [
      { k: 'nome', label: 'Nome', obrig: true }, { k: 'carta', label: 'Carta de condução', obrig: true }, { k: 'categoria', label: 'Categoria' },
    ],
    enviar: (v) => A.pedirMotorista({ nome: v.nome ?? '', carta: v.carta ?? '', categoria: v.categoria ?? '' }),
  },
]

const CONTA: Def[] = [
  {
    id: 'conta', titulo: 'Conta de acesso',
    campos: [
      { k: 'email', label: 'Email', tipo: 'email', obrig: true }, { k: 'nome', label: 'Nome', obrig: true },
      { k: 'perfil', label: 'Perfil', sel: optPerfil, obrig: true },
      { k: 'senha', label: 'Palavra-passe inicial (mínimo 10 caracteres)', tipo: 'password', obrig: true },
      { k: 'transportadora', label: 'Transportadora (para transportadora e motorista)', sel: optTransp },
    ],
    enviar: (v) => A.criarContaAcesso({ email: v.email ?? '', nome: v.nome ?? '', perfil: v.perfil ?? '', senha: v.senha ?? '', transportadora: v.transportadora ?? '' }),
  },
]

const SALA: Def[] = [
  {
    id: 'sala_codigo', titulo: 'Código da sala',
    campos: [{ k: 'email', label: 'Email do regulador', tipo: 'email', obrig: true }],
    enviar: (v) => A.gerarCodigoSala(v.email ?? ''),
  },
]

const DEFS: Def[] = [...BASE, ...NOVOS.filter((d) => d.id !== 'operacao'), ...PEDIDOS, ...CONTA, ...SALA].filter((d) => d.id !== 'posto')

const textoOk = (id: string, d: unknown): string => {
  if (id === 'viatura_pedido' && d && typeof d === 'object') {
    const x = d as { matricula: string; dispositivo: string; codigo: string }
    return `Viatura ${x.matricula} registada. ID da unidade: ${x.dispositivo}. Código de emparelhamento: ${x.codigo} — copie-o agora, só aparece uma vez. A viatura fica ativa quando o hardware comunicar e o administrador aprovar.`
  }
  if (id === 'sala_codigo') return `Código da sala: ${String(d)}. Entregue-o só ao titular: aparece uma vez e gerar outro invalida este.`
  if (id === 'motorista_pedido') return `Motorista ${String(d)} registado e autorizado. Crie a conta de acesso em Motoristas.`
  return d ? `Registado: ${String(d)}` : 'Registado.'
}
const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2.5 text-[13px] outline-none focus:border-brand'

export default function Registos() {
  useDados()
  const { user } = useAuth()
  const DISPONIVEIS = (user?.perfil === 'admin'
      ? DEFS.filter((d) => ['transportadora', 'sala_codigo'].includes(d.id))
      : user?.perfil === 'transportadora'
        ? DEFS.filter((d) => ['viatura_pedido', 'motorista_pedido'].includes(d.id))
        : DEFS.slice(0, 1)) as typeof DEFS
  const [aba, setAba] = useState(DISPONIVEIS[0]!.id)
  const [vals, setVals] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [, refrescar] = useState(0)
  useEffect(() => {
    void supabase.from('locais').select('id, nome').eq('aprovacao', 'aprovado').order('id').then(({ data }) => {
      LOCAIS = (data ?? []).map((r: { id: string; nome: string }) => ({ v: r.id, l: `${r.id} · ${r.nome}` }))
      refrescar((n) => n + 1)
    })
  }, [aba])
  useEffect(() => {
    void supabase.from('rota_modelos').select('id, nome').order('id').then(({ data }) => {
      ROTAS = (data ?? []).map((r: { id: string; nome: string }) => ({ v: r.id, l: `${r.id} · ${r.nome}` }))
      refrescar((n) => n + 1)
    })
  }, [aba])
  const def = DISPONIVEIS.find((d) => d.id === aba) ?? DISPONIVEIS[0]!

  const mudar = (id: string) => { setAba(id); setVals({}); setMsg(null) }

  const enviar = async () => {
    const falta = def.campos.find((c) => c.obrig && !(vals[c.k] ?? '').trim())
    if (falta) { setMsg({ ok: false, texto: `Preencha: ${falta.label}` }); return }
    setAEnviar(true)
    setMsg(null)
    const r = await def.enviar(vals)
    setAEnviar(false)
    if (r.ok) {
      setMsg({ ok: true, texto: textoOk(def.id, r.dados) })
      setVals({})
    } else {
      setMsg({ ok: false, texto: r.erro ?? 'Não foi possível registar.' })
    }
  }

  return (
    <>
      <PageHeader title="Registos" subtitle="Criar transportadoras, viaturas, motoristas, dispositivos, postos, fiscais e perfis. Cada registo fica na auditoria." />
      <div className="flex flex-wrap gap-2 mb-4">
        {DISPONIVEIS.map((d) => (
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