/* eslint-disable @typescript-eslint/no-explicit-any */
import { useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabase'
import { _definirMock, resumo } from '@/data/mock'
import { _definirCad } from '@/data/cadastros'
import type { Dispositivo, Fiscal, Fiscalizacao, Motorista, Transportadora, Viatura } from '@/data/cadastros'
import type { Alerta, Operacao, Posto } from '@/types'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const p2 = (n: number) => String(n).padStart(2, '0')

// Angola: UTC+1 (sem hora de verão)
function hora(ts: string): string {
  const d = new Date(Date.parse(ts) + 3600000)
  return `${p2(d.getUTCDate())} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`
}

const minAtras = (ts: string | null | undefined): number =>
  ts ? Math.max(0, Math.round((Date.now() - Date.parse(ts)) / 60000)) : 9999

// ---- notificação para o React voltar a desenhar as páginas ----
let versao = 0
const ouvintes = new Set<() => void>()
function notificar() {
  versao++
  ouvintes.forEach((f) => f())
}
const subscrever = (f: () => void) => {
  ouvintes.add(f)
  return () => {
    ouvintes.delete(f)
  }
}
/** Chamar uma vez no App: faz a aplicação voltar a desenhar quando os dados mudam. */
export function useDados(): number {
  return useSyncExternalStore(subscrever, () => versao)
}

async function ler(tabela: string, col: string, asc: boolean): Promise<any[]> {
  const { data, error } = await supabase.from(tabela).select('*').order(col, { ascending: asc })
  if (error) throw new Error(`${tabela}: ${error.message}`)
  return data ?? []
}

let ultimoHash = ''

export function limparDados() {
  _definirMock({ operacoes: [], alertas: [], postos: [] })
  _definirCad({ transportadoras: [], viaturas: [], motoristas: [], dispositivos: [], fiscais: [], fiscalizacoes: [] })
  resumo.transportadoras = 0
  resumo.viaturas = 0
  resumo.motoristas = 0
  resumo.postosAtivos = 0
  resumo.postosTotal = 0
  resumo.fiscalizacoesHoje = 0
  ultimoHash = ''
  pararTempoReal()
  notificar()
}

// devolve null se correu bem, ou a mensagem de erro
export async function carregarDados(silencioso = false): Promise<string | null> {
  try {
    await supabase.rpc('verificar_comunicacao')
    const [tr, vi, mo, di, fi, po, op, al, fz] = await Promise.all([
      ler('transportadoras', 'id', true),
      ler('viaturas', 'matricula', true),
      ler('motoristas', 'id', true),
      ler('dispositivos', 'id', true),
      ler('fiscais', 'id', true),
      ler('postos', 'codigo', true),
      ler('operacoes', 'id', true),
      ler('alertas', 'criado_em', false),
      ler('fiscalizacoes', 'criado_em', false),
    ])

    const hash = JSON.stringify([tr, vi, mo, di, fi, po, op, al, fz])
    if (silencioso && hash === ultimoHash) return null

    const nomeTr = new Map<string, string>(tr.map((r) => [r.id, r.nome]))
    const nomeMt = new Map<string, string>(mo.map((r) => [r.id, r.nome]))
    const cartaMt = new Map<string, string>(mo.map((r) => [r.id, r.carta]))
    const nomePo = new Map<string, string>(po.map((r) => [r.codigo, r.nome]))
    const fiscalPor = new Map<string, any>(fi.map((r) => [r.id, r]))
    const dispPorId = new Map<string, any>(di.map((r) => [r.id, r]))
    const comDisp = vi.filter((v) => v.dispositivo_id)
    const dispDaMatricula = new Map<string, string>(comDisp.map((v) => [v.matricula, v.dispositivo_id]))
    const matriculaDoDisp = new Map<string, string>(comDisp.map((v) => [v.dispositivo_id, v.matricula]))
    const viaturaDoMotorista = new Map<string, string>(vi.filter((v) => v.motorista_id).map((v) => [v.motorista_id, v.matricula]))

    _definirCad({
      transportadoras: tr.map((r) => ({
        id: r.id, nome: r.nome, nif: r.nif, licenca: r.licenca, estado: r.estado,
        frota: r.frota, operacoesMes: r.operacoes_mes, contacto: r.contacto ?? '',
      })) as Transportadora[],
      viaturas: vi.map((r) => ({
        matricula: r.matricula, marca: r.marca, modelo: r.modelo, ano: r.ano, chassis: r.chassis,
        capacidade: r.capacidade, transportadora: nomeTr.get(r.transportadora_id) ?? '—',
        dispositivo: r.dispositivo_id ?? null,
        aprovacao: r.aprovacao ?? 'ativa', motoristaId: r.motorista_id ?? null,
      })) as Viatura[],
      motoristas: mo.map((r) => ({
        id: r.id, nome: r.nome, carta: r.carta, categoria: r.categoria,
        transportadora: nomeTr.get(r.transportadora_id) ?? '—', estado: r.estado, operacoes: r.operacoes,
        aprovacao: r.aprovacao ?? 'aprovado', viatura: viaturaDoMotorista.get(r.id) ?? null, contaLigada: Boolean(r.user_id),
      })) as Motorista[],
      dispositivos: di.map((r) => ({
        id: r.id, matricula: matriculaDoDisp.get(r.id) ?? '—', firmware: r.firmware,
        ultimaComunicacaoMin: minAtras(r.ultima_comunicacao), sinalGnss: r.sinal_gnss, integridade: r.integridade,
      })) as Dispositivo[],
      fiscais: fi.map((r) => ({
        id: r.id, nome: r.nome, funcional: r.funcional, instituicao: r.instituicao,
        posto: r.posto_codigo ?? '—', turno: r.turno, estado: r.estado, fiscalizacoes: r.fiscalizacoes,
      })) as Fiscal[],
      fiscalizacoes: fz.map((r) => ({
        id: r.id, operacaoId: r.operacao_id ?? '', matricula: r.matricula,
        posto: `${r.posto_codigo} · ${nomePo.get(r.posto_codigo) ?? ''}`,
        fiscal: fiscalPor.get(r.fiscal_id)?.nome ?? '—', instituicao: fiscalPor.get(r.fiscal_id)?.instituicao ?? '—',
        hora: hora(r.criado_em), resultado: r.resultado, observacoes: r.observacoes ?? '',
        fisica: r.fisica, auditoria: r.auditoria_hash ?? '—',
      })) as Fiscalizacao[],
    })

    _definirMock({
      postos: po.map((r) => ({
        codigo: r.codigo, nome: r.nome, lat: r.lat, lng: r.lng, estado: r.estado,
        fiscalizacoesHoje: r.fiscalizacoes_hoje, fiscalDeServico: r.fiscal_de_servico ?? '—',
      })) as Posto[],
      operacoes: op.map((r) => ({
        id: r.id, matricula: r.matricula, transportadora: nomeTr.get(r.transportadora_id) ?? '—',
        motorista: nomeMt.get(r.motorista_id) ?? '—', combustivel: r.combustivel, litros: r.litros,
        origem: r.origem, destino: r.destino, estado: r.estado, risco: r.risco,
        progresso: Number(r.progresso), postosValidados: r.postos_validados, postosTotal: r.postos_total,
        ...(r.peso_ref_g != null ? { pesoRefG: Number(r.peso_ref_g) } : {}),
        ...(r.peso_atual_g != null ? { pesoAtualG: Number(r.peso_atual_g) } : {}),
        simulado: Boolean(r.dados_simulados),
        motoristaConfirmou: Boolean(r.motorista_confirmou_em), motoristaCarta: cartaMt.get(r.motorista_id) ?? '',
        ultimaComunicacaoMin: minAtras(dispPorId.get(dispDaMatricula.get(r.matricula) ?? '')?.ultima_comunicacao),
      })) as Operacao[],
      alertas: al.map((r) => ({
        id: r.id, tipo: r.tipo, titulo: r.titulo, detalhe: r.detalhe ?? '', matricula: r.matricula,
        ...(r.operacao_id ? { operacaoId: r.operacao_id } : {}),
        risco: r.risco, minutosAtras: minAtras(r.criado_em), estado: r.estado,
      })) as Alerta[],
    })

    resumo.transportadoras = tr.length
    resumo.viaturas = vi.length
    resumo.motoristas = mo.length
    resumo.postosAtivos = po.filter((r) => r.estado === 'ativo').length
    resumo.postosTotal = po.length
    resumo.fiscalizacoesHoje = po.reduce((s, r) => s + (r.fiscalizacoes_hoje ?? 0), 0)

    ultimoHash = hash
    notificar()
    iniciarTempoReal()
    return null
  } catch (e) {
    console.error('Falha ao carregar dados', e)
    if (silencioso) return 'Falha ao actualizar os dados.'
    limparDados()
    return 'Não foi possível carregar os dados da base de dados.'
  }
}

// ---- tempo real: eventos do servidor + verificação de 30 s como reforço ----
let canal: ReturnType<typeof supabase.channel> | null = null
let temporizador: number | undefined
let agendado: number | undefined

function pedirActualizacao() {
  window.clearTimeout(agendado)
  agendado = window.setTimeout(() => {
    void carregarDados(true)
  }, 1500)
}

export function iniciarTempoReal() {
  if (canal) return
  const c = supabase.channel('v360-tempo-real')
  for (const tabela of ['operacoes', 'alertas', 'telemetria']) {
    c.on('postgres_changes', { event: '*', schema: 'public', table: tabela }, pedirActualizacao)
  }
  c.subscribe()
  canal = c
  temporizador = window.setInterval(() => {
    void carregarDados(true)
  }, 30000)
}

export function pararTempoReal() {
  if (canal) {
    void supabase.removeChannel(canal)
    canal = null
  }
  window.clearInterval(temporizador)
  window.clearTimeout(agendado)
}

// chamado uma vez, antes de a aplicação arrancar
export async function iniciarDados() {
  try {
    const { data } = await supabase.auth.getSession()
    if (data.session) await carregarDados()
    else limparDados()
  } catch (e) {
    console.error(e)
  }
}