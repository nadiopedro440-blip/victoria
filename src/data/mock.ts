import type { Alerta, Operacao, Posto } from '@/types'

export let operacoes: Operacao[] = [
  { id: 'OP-2026-0412', matricula: 'LD-41-27-AC', transportadora: 'Kwanza Cargas, Lda', motorista: 'Manuel Tomás', combustivel: 'Gasóleo', litros: 30000, origem: 'Terminal de Luanda', destino: 'Depósito de Benguela', estado: 'em_transito', risco: 'baixo', progresso: 46, postosValidados: 1, postosTotal: 3, ultimaComunicacaoMin: 1 },
  { id: 'OP-2026-0413', matricula: 'LD-18-90-FD', transportadora: 'TransPetro Angola, Lda', motorista: 'Joaquim Neto', combustivel: 'Gasolina', litros: 20000, origem: 'Terminal de Luanda', destino: 'Depósito de Malanje', estado: 'com_anomalia', risco: 'elevado', progresso: 62, postosValidados: 1, postosTotal: 2, ultimaComunicacaoMin: 2 },
  { id: 'OP-2026-0414', matricula: 'BA-07-33-KL', transportadora: 'Atlântico Logística, SA', motorista: 'Domingos Paulo', combustivel: 'Gasóleo', litros: 25000, origem: 'Terminal do Lobito', destino: 'Depósito do Huambo', estado: 'em_fiscalizacao', risco: 'moderado', progresso: 71, postosValidados: 2, postosTotal: 3, ultimaComunicacaoMin: 1 },
  { id: 'OP-2026-0415', matricula: 'HU-22-14-MN', transportadora: 'Huíla Transportes, Lda', motorista: 'António Kapinala', combustivel: 'Petróleo iluminante', litros: 15000, origem: 'Terminal do Lobito', destino: 'Depósito do Lubango', estado: 'retida', risco: 'critico', progresso: 54, postosValidados: 1, postosTotal: 3, ultimaComunicacaoMin: 38 },
  { id: 'OP-2026-0416', matricula: 'LD-63-05-GH', transportadora: 'Kwanza Cargas, Lda', motorista: 'Fernando Dias', combustivel: 'Gasolina', litros: 30000, origem: 'Terminal de Luanda', destino: 'Depósito do Sumbe', estado: 'autorizada', risco: 'baixo', progresso: 4, postosValidados: 0, postosTotal: 2, ultimaComunicacaoMin: 1 },
  { id: 'OP-2026-0417', matricula: 'BA-31-76-PQ', transportadora: 'Cunene Fuel Transport, Lda', motorista: 'Pedro Samakuva', combustivel: 'Gasóleo', litros: 28000, origem: 'Terminal do Lobito', destino: 'Depósito de Benguela', estado: 'em_descarga', risco: 'baixo', progresso: 100, postosValidados: 1, postosTotal: 1, ultimaComunicacaoMin: 3 },
  { id: 'OP-2026-0418', matricula: 'LD-52-48-JB', transportadora: 'TransPetro Angola, Lda', motorista: 'Adelino Cassoma', combustivel: 'Gasóleo', litros: 32000, origem: 'Terminal de Luanda', destino: 'Depósito do Huambo', estado: 'em_transito', risco: 'moderado', progresso: 28, postosValidados: 1, postosTotal: 4, ultimaComunicacaoMin: 6 },
]

export let alertas: Alerta[] = [
  { id: 'AL-0931', tipo: 'viatura_nao_registada', titulo: 'Viatura não registada', detalhe: 'Matrícula sem operação nem equipamento associado.', matricula: 'LD-77-12-ZZ', risco: 'critico', minutosAtras: 9, estado: 'nova' },
  { id: 'AL-0930', tipo: 'perda_comunicacao', titulo: 'Perda de comunicação', detalhe: 'Equipamento sem transmitir há 38 minutos.', matricula: 'HU-22-14-MN', operacaoId: 'OP-2026-0415', risco: 'elevado', minutosAtras: 38, estado: 'em_analise' },
  { id: 'AL-0929', tipo: 'abertura_nao_autorizada', titulo: 'Abertura não prevista', detalhe: 'Compartimento 2 aberto durante o trânsito.', matricula: 'LD-18-90-FD', operacaoId: 'OP-2026-0413', risco: 'elevado', minutosAtras: 52, estado: 'em_analise' },
  { id: 'AL-0928', tipo: 'desvio_percurso', titulo: 'Desvio de percurso', detalhe: 'Afastamento de 3,2 km do corredor autorizado.', matricula: 'LD-18-90-FD', operacaoId: 'OP-2026-0413', risco: 'moderado', minutosAtras: 64, estado: 'encaminhada' },
  { id: 'AL-0927', tipo: 'posto_sem_validacao', titulo: 'Posto ultrapassado sem validação', detalhe: 'Passagem não validada no posto de Catumbela.', matricula: 'BA-07-33-KL', operacaoId: 'OP-2026-0414', risco: 'moderado', minutosAtras: 118, estado: 'nova' },
  { id: 'AL-0926', tipo: 'alteracao_peso', titulo: 'Alteração de peso', detalhe: 'Variação incompatível com o padrão esperado.', matricula: 'LD-52-48-JB', operacaoId: 'OP-2026-0418', risco: 'moderado', minutosAtras: 171, estado: 'em_analise' },
]

export let postos: Posto[] = [
  { codigo: 'PC-001', nome: 'Posto de Catete', lat: -9.1, lng: 13.7, estado: 'ativo', fiscalizacoesHoje: 24, fiscalDeServico: 'Sara Mendes' },
  { codigo: 'PC-002', nome: 'Posto do Sumbe', lat: -11.2, lng: 13.84, estado: 'ativo', fiscalizacoesHoje: 17, fiscalDeServico: 'Paulo Lourenço' },
  { codigo: 'PC-003', nome: 'Posto da Catumbela', lat: -12.43, lng: 13.55, estado: 'ativo', fiscalizacoesHoje: 21, fiscalDeServico: 'Helena Baptista' },
  { codigo: 'PC-004', nome: 'Posto de Benguela', lat: -12.58, lng: 13.41, estado: 'ativo', fiscalizacoesHoje: 13, fiscalDeServico: 'Rui Cardoso' },
  { codigo: 'PC-005', nome: 'Posto da Caála', lat: -12.85, lng: 15.56, estado: 'indisponivel', fiscalizacoesHoje: 0, fiscalDeServico: '—' },
  { codigo: 'PC-006', nome: 'Posto do Huambo', lat: -12.78, lng: 15.74, estado: 'ativo', fiscalizacoesHoje: 9, fiscalDeServico: 'Ana Quissanga' },
]

export const resumo = {
  transportadoras: 12,
  viaturas: 84,
  motoristas: 109,
  postosAtivos: postos.filter((p) => p.estado === 'ativo').length,
  postosTotal: postos.length,
  fiscalizacoesHoje: postos.reduce((s, p) => s + p.fiscalizacoesHoje, 0),
}

export const operacoesPorDia = [
  { dia: '22 Out', concluidas: 14, anomalias: 1 },
  { dia: '23 Out', concluidas: 17, anomalias: 2 },
  { dia: '24 Out', concluidas: 15, anomalias: 1 },
  { dia: '25 Out', concluidas: 11, anomalias: 0 },
  { dia: '26 Out', concluidas: 9, anomalias: 1 },
  { dia: '27 Out', concluidas: 18, anomalias: 3 },
  { dia: '28 Out', concluidas: 20, anomalias: 2 },
  { dia: '29 Out', concluidas: 19, anomalias: 2 },
  { dia: '30 Out', concluidas: 16, anomalias: 1 },
  { dia: '31 Out', concluidas: 21, anomalias: 4 },
  { dia: '01 Nov', concluidas: 12, anomalias: 1 },
  { dia: '02 Nov', concluidas: 10, anomalias: 0 },
  { dia: '03 Nov', concluidas: 19, anomalias: 3 },
  { dia: '04 Nov', concluidas: 8, anomalias: 2 },
]

export const distribuicaoRisco = [
  { nome: 'Baixo', valor: 18, cor: 'var(--color-ok)' },
  { nome: 'Moderado', valor: 7, cor: 'var(--color-warn)' },
  { nome: 'Elevado', valor: 3, cor: 'var(--color-brand)' },
  { nome: 'Crítico', valor: 1, cor: 'var(--color-danger)' },
]

export function _definirMock(d: { operacoes?: Operacao[]; alertas?: Alerta[]; postos?: Posto[] }) {
  if (d.operacoes) operacoes = d.operacoes
  if (d.alertas) alertas = d.alertas
  if (d.postos) postos = d.postos
}
