import { supabase } from '@/lib/supabase'
import { carregarDados } from '@/lib/dados'

export interface Resultado<T = string> {
  ok: boolean
  dados?: T
  erro?: string
}

function mensagem(msg: string): string {
  if (msg.includes('Sem permissao')) return 'Não tens permissão para esta acção.'
  if (msg.includes('JWT') || msg.includes('not authenticated')) return 'A sessão expirou. Entra de novo.'
  return msg
}

async function chamar<T>(funcao: string, args: Record<string, unknown>): Promise<Resultado<T>> {
  const { data, error } = await supabase.rpc(funcao, args)
  if (error) return { ok: false, erro: mensagem(error.message) }
  await carregarDados(true) // o ecrã actualiza logo, sem esperar pelo tempo real
  return { ok: true, dados: data as T }
}

export type ResultadoFiscalizacao = 'aprovada' | 'aprovada_obs' | 'retida' | 'encaminhada'

/** Fiscal (ou admin) regista uma fiscalização. Devolve o código RF-xxxxxx. */
export const registarFiscalizacao = (a: {
  matricula: string
  posto: string
  resultado: ResultadoFiscalizacao
  observacoes?: string
  fisica?: boolean
}) =>
  chamar<string>('registar_fiscalizacao', {
    p_matricula: a.matricula,
    p_posto: a.posto,
    p_resultado: a.resultado,
    p_observacoes: a.observacoes ?? '',
    p_fisica: a.fisica ?? false,
  })

/** Central (admin, regulador, operador) trata um alerta. */
export const tratarAlerta = (id: string, estado: 'em_analise' | 'encaminhada') =>
  chamar<null>('tratar_alerta', { p_id: id, p_estado: estado })

/** Transportadora (ou admin) cria uma operação autorizada. Devolve o código OP-2026-xxxx. */
export const criarOperacao = (a: {
  matricula: string
  motorista: string
  combustivel: 'Gasolina' | 'Gasóleo' | 'Petróleo iluminante'
  litros: number
  origem: string
  destino: string
  postosTotal?: number
}) =>
  chamar<string>('criar_operacao', {
    p_matricula: a.matricula,
    p_motorista: a.motorista,
    p_combustivel: a.combustivel,
    p_litros: a.litros,
    p_origem: a.origem,
    p_destino: a.destino,
    p_postos_total: a.postosTotal ?? 2,
  })