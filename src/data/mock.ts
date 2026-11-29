import type { Alerta, Operacao, Posto } from '@/types'

export let operacoes: Operacao[] = []
export let alertas: Alerta[] = []
export let postos: Posto[] = []

export const resumo = {
  transportadoras: 0,
  viaturas: 0,
  motoristas: 0,
  postosAtivos: 0,
  postosTotal: 0,
  fiscalizacoesHoje: 0,
}

export let operacoesPorDia: { dia: string; concluidas: number; anomalias: number }[] = []

const NIVEIS = [
  { chave: 'baixo', nome: 'Baixo', cor: 'var(--color-ok)' },
  { chave: 'moderado', nome: 'Moderado', cor: 'var(--color-warn)' },
  { chave: 'elevado', nome: 'Elevado', cor: 'var(--color-brand)' },
  { chave: 'critico', nome: 'Crítico', cor: 'var(--color-danger)' },
] as const

function contarRisco(ops: Operacao[]) {
  return NIVEIS.map((n) => ({ nome: n.nome, valor: ops.filter((o) => o.risco === n.chave).length, cor: n.cor }))
}

export let distribuicaoRisco = contarRisco([])

export function _definirMock(d: { operacoes?: Operacao[]; alertas?: Alerta[]; postos?: Posto[] }) {
  if (d.operacoes) {
    operacoes = d.operacoes
    distribuicaoRisco = contarRisco(operacoes)
  }
  if (d.alertas) alertas = d.alertas
  if (d.postos) postos = d.postos
}