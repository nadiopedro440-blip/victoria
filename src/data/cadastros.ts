export interface Transportadora {
  id: string; nome: string; nif: string; licenca: string
  estado: 'valida' | 'a_expirar' | 'suspensa'
  frota: number; operacoesMes: number; contacto: string
}
export interface Viatura {
  matricula: string; marca: string; modelo: string; ano: number
  chassis: string; capacidade: number; transportadora: string; dispositivo: string | null
  aprovacao: string; motoristaId: string | null
}
export interface Motorista {
  id: string; nome: string; carta: string; categoria: string
  transportadora: string; estado: 'autorizado' | 'suspenso'; operacoes: number
  aprovacao: string; viatura: string | null; contaLigada: boolean
}
export interface Dispositivo {
  id: string; matricula: string; firmware: string; ultimaComunicacaoMin: number
  sinalGnss: boolean; integridade: 'integro' | 'suspeito' | 'violado'
}
export interface Fiscal {
  id: string; nome: string; funcional: string; instituicao: string
  posto: string; turno: string; estado: 'ativo' | 'suspenso'; fiscalizacoes: number
}
export interface Fiscalizacao {
  id: string; operacaoId: string; matricula: string; posto: string; fiscal: string
  instituicao: string; hora: string
  resultado: 'aprovada' | 'aprovada_obs' | 'retida' | 'encaminhada'
  observacoes: string; fisica: boolean; auditoria: string
}

export let transportadoras: Transportadora[] = []

export let viaturas: Viatura[] = []

export let motoristas: Motorista[] = []

export let dispositivos: Dispositivo[] = []

export let fiscais: Fiscal[] = []

export let fiscalizacoes: Fiscalizacao[] = []

export const dispositivoDe = (matricula: string): Dispositivo | undefined =>
  dispositivos.find((d) => d.matricula === matricula)

export function _definirCad(d: {
  transportadoras?: Transportadora[]
  viaturas?: Viatura[]
  motoristas?: Motorista[]
  dispositivos?: Dispositivo[]
  fiscais?: Fiscal[]
  fiscalizacoes?: Fiscalizacao[]
}) {
  if (d.transportadoras) transportadoras = d.transportadoras
  if (d.viaturas) viaturas = d.viaturas
  if (d.motoristas) motoristas = d.motoristas
  if (d.dispositivos) dispositivos = d.dispositivos
  if (d.fiscais) fiscais = d.fiscais
  if (d.fiscalizacoes) fiscalizacoes = d.fiscalizacoes
}
