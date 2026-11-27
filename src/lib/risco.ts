import type { Risco } from '@/types'

export type Nivel = Risco

export interface Sinais {
  desvioKm: number
  semComunicacaoMin: number
  aberturas: number
  variacaoPesoPct: number
  postoSemValidacao: boolean
  hardwareInconsistente: boolean
  viaturaNaoRegistada: boolean
  diferencaEntregaPct: number
  integridade: 'integro' | 'suspeito' | 'violado'
}

export const SINAIS_BASE: Sinais = {
  desvioKm: 0,
  semComunicacaoMin: 0,
  aberturas: 0,
  variacaoPesoPct: 0,
  postoSemValidacao: false,
  hardwareInconsistente: false,
  viaturaNaoRegistada: false,
  diferencaEntregaPct: 0,
  integridade: 'integro',
}

export interface Contribuicao {
  id: string
  regra: string
  pontos: number
  max: number
  explicacao: string
}

export interface Avaliacao {
  score: number
  nivel: Nivel
  contribuicoes: Contribuicao[]
  acao: string
}

export const COR_NIVEL: Record<Nivel, string> = {
  baixo: 'var(--color-ok)',
  moderado: 'var(--color-warn)',
  elevado: 'var(--color-brand)',
  critico: 'var(--color-danger)',
}

const fmt = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',')

export function avaliar(s: Sinais): Avaliacao {
  const c: Contribuicao[] = [
    {
      id: 'desvio', regra: 'Desvio de percurso', max: 15,
      pontos: s.desvioKm < 1 ? 0 : Math.round(Math.min(15, s.desvioKm * 3)),
      explicacao: s.desvioKm < 1 ? 'Dentro da tolerância do corredor.' : `Afastamento de ${fmt(s.desvioKm)} km do corredor autorizado.`,
    },
    {
      id: 'comunicacao', regra: 'Perda de comunicação', max: 15,
      pontos: s.semComunicacaoMin < 5 ? 0 : Math.round(Math.min(15, s.semComunicacaoMin / 4)),
      explicacao: s.semComunicacaoMin < 5 ? 'Equipamento a transmitir normalmente.' : `Sem transmissão há ${Math.round(s.semComunicacaoMin)} min.`,
    },
    {
      id: 'abertura', regra: 'Abertura não prevista', max: 20,
      pontos: Math.min(20, s.aberturas * 10),
      explicacao: s.aberturas === 0 ? 'Compartimentos fechados.' : `${s.aberturas} abertura(s) durante o trânsito.`,
    },
    {
      id: 'peso', regra: 'Alteração de peso', max: 15,
      pontos: s.variacaoPesoPct < 0.5 ? 0 : Math.round(Math.min(15, s.variacaoPesoPct * 5)),
      explicacao: s.variacaoPesoPct < 0.5 ? 'Variação dentro do ruído do sensor.' : `Variação de ${fmt(s.variacaoPesoPct)}% incompatível com o padrão esperado.`,
    },
    {
      id: 'posto', regra: 'Posto ultrapassado sem validação', max: 15,
      pontos: s.postoSemValidacao ? 15 : 0,
      explicacao: s.postoSemValidacao ? 'Posto obrigatório sem registo de fiscalização.' : 'Postos validados.',
    },
    {
      id: 'hardware', regra: 'Matrícula e equipamento inconsistentes', max: 20,
      pontos: s.hardwareInconsistente ? 20 : 0,
      explicacao: s.hardwareInconsistente ? 'O equipamento que transmite está associado a outra viatura.' : 'Associação coerente.',
    },
    {
      id: 'registo', regra: 'Viatura não registada', max: 25,
      pontos: s.viaturaNaoRegistada ? 25 : 0,
      explicacao: s.viaturaNaoRegistada ? 'Sem transportadora, operação ou equipamento associados.' : 'Viatura cadastrada.',
    },
    {
      id: 'entrega', regra: 'Diferença na entrega', max: 10,
      pontos: s.diferencaEntregaPct <= 0.5 ? 0 : Math.round(Math.min(10, (s.diferencaEntregaPct - 0.5) * 6.7)),
      explicacao: s.diferencaEntregaPct <= 0.5 ? 'Dentro da tolerância técnica.' : `Diferença de ${fmt(s.diferencaEntregaPct)}% entre carregado e recebido.`,
    },
    {
      id: 'integridade', regra: 'Integridade do equipamento', max: 20,
      pontos: s.integridade === 'violado' ? 20 : s.integridade === 'suspeito' ? 8 : 0,
      explicacao: s.integridade === 'violado' ? 'Indícios de manipulação do equipamento.' : s.integridade === 'suspeito' ? 'Comportamento suspeito do equipamento.' : 'Equipamento íntegro.',
    },
  ]

  const ativas = c.filter((x) => x.pontos > 0).length
  c.push({
    id: 'correlacao', regra: 'Correlação de sinais', max: 10,
    pontos: ativas >= 3 ? 10 : ativas === 2 ? 5 : 0,
    explicacao: ativas >= 2 ? `${ativas} sinais em simultâneo reforçam a necessidade de verificação.` : 'Sem sinais em simultâneo.',
  })

  const score = Math.min(100, c.reduce((t, x) => t + x.pontos, 0))
  const nivel: Nivel = score < 20 ? 'baixo' : score < 45 ? 'moderado' : score < 70 ? 'elevado' : 'critico'
  const acao: Record<Nivel, string> = {
    baixo: 'Sem acção. Manter a monitorização normal.',
    moderado: 'Acompanhar. Prioridade média no próximo posto de controlo.',
    elevado: 'Fiscalização reforçada no próximo posto e verificação física da carga.',
    critico: 'Intervenção prioritária: notificar a central e a autoridade competente.',
  }
  return { score, nivel, contribuicoes: c, acao: acao[nivel] }
}