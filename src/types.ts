export type Risco = 'baixo' | 'moderado' | 'elevado' | 'critico'

export type EstadoOperacao =
  | 'autorizada'
  | 'em_transito'
  | 'em_fiscalizacao'
  | 'retida'
  | 'com_anomalia'
  | 'em_descarga'
  | 'concluida'

export type Combustivel = 'Gasolina' | 'Gasóleo' | 'Petróleo iluminante'

export interface Operacao {
  id: string
  matricula: string
  transportadora: string
  motorista: string
  combustivel: Combustivel
  litros: number
  origem: string
  destino: string
  estado: EstadoOperacao
  risco: Risco
  progresso: number
  postosValidados: number
  postosTotal: number
  ultimaComunicacaoMin: number
  pesoRefG?: number
  pesoAtualG?: number
  simulado?: boolean
  motoristaConfirmou?: boolean
  motoristaCarta?: string
}

export type TipoAlerta =
  | 'desvio_percurso'
  | 'abertura_nao_autorizada'
  | 'alteracao_peso'
  | 'perda_comunicacao'
  | 'posto_sem_validacao'
  | 'hardware_inconsistente'
  | 'viatura_nao_registada'
  | 'diferenca_entrega'

export interface Alerta {
  id: string
  tipo: TipoAlerta
  titulo: string
  detalhe: string
  matricula: string
  operacaoId?: string
  risco: Risco
  minutosAtras: number
  estado: 'nova' | 'em_analise' | 'encaminhada'
}

export interface Posto {
  codigo: string
  nome: string
  lat: number
  lng: number
  estado: 'ativo' | 'indisponivel'
  fiscalizacoesHoje: number
  fiscalDeServico: string
}