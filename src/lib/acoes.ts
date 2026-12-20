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
// ---- cadastros (so administrador) ----
export const registarTransportadora = (a: { nome: string; nif: string; licenca: string; contacto: string }) =>
  chamar<string>('registar_transportadora', { p_nome: a.nome, p_nif: a.nif, p_licenca: a.licenca, p_contacto: a.contacto })

export const registarDispositivo = (a: { firmware: string }) =>
  chamar<string>('registar_dispositivo', { p_firmware: a.firmware })

export const registarViatura = (a: {
  matricula: string; marca: string; modelo: string; ano: number; chassis: string
  capacidade: number; transportadora: string; dispositivo: string
}) =>
  chamar<string>('registar_viatura', {
    p_matricula: a.matricula, p_marca: a.marca, p_modelo: a.modelo, p_ano: a.ano, p_chassis: a.chassis,
    p_capacidade: a.capacidade, p_transportadora: a.transportadora, p_dispositivo: a.dispositivo || null,
  })

export const registarMotorista = (a: { nome: string; carta: string; categoria: string; transportadora: string }) =>
  chamar<string>('registar_motorista', { p_nome: a.nome, p_carta: a.carta, p_categoria: a.categoria, p_transportadora: a.transportadora })

export const registarPosto = (a: { nome: string; lat: number; lng: number }) =>
  chamar<string>('registar_posto', { p_nome: a.nome, p_lat: a.lat, p_lng: a.lng })

export const registarFiscal = (a: { nome: string; funcional: string; instituicao: string; posto: string; turno: string; email: string }) =>
  chamar<string>('registar_fiscal', {
    p_nome: a.nome, p_funcional: a.funcional, p_instituicao: a.instituicao,
    p_posto: a.posto, p_turno: a.turno, p_email: a.email,
  })

export const atribuirPerfil = (a: { email: string; nome: string; perfil: string; transportadora: string }) =>
  chamar<null>('atribuir_perfil', { p_email: a.email, p_nome: a.nome, p_perfil: a.perfil, p_transportadora: a.transportadora })
// ---- utilizadores (so administrador) ----
export interface UtilizadorLinha {
  email: string; nome: string | null; perfil: string | null
  entidade: string | null; transportadora_id: string | null; criado: string
}
export const criarUtilizador = (a: { email: string; nome: string; perfil: string; senha: string; transportadora: string }) =>
  chamar<string>('criar_utilizador', {
    p_email: a.email, p_nome: a.nome, p_perfil: a.perfil, p_senha: a.senha, p_transportadora: a.transportadora,
  })

export const redefinirSenha = (a: { email: string; senha: string }) =>
  chamar<null>('redefinir_senha_utilizador', { p_email: a.email, p_senha: a.senha })

export const listarUtilizadores = () => chamar<UtilizadorLinha[]>('listar_utilizadores', {})
// ---- maquete ----
export const registarPontoPista = (a: { tag: string; nome: string; tipo: string; posto: string }) =>
  chamar<string>('registar_ponto_pista', { p_tag: a.tag, p_nome: a.nome, p_tipo: a.tipo, p_posto: a.posto })

export const registarRota = (a: { nome: string; tags: string }) =>
  chamar<string>('registar_rota_modelo', { p_nome: a.nome, p_tags: a.tags })

export const criarOperacaoMaquete = (a: {
  matricula: string; motorista: string; combustivel: string; litros: number; origem: string; destino: string; rota: string
}) =>
  chamar<string>('criar_operacao_maquete', {
    p_matricula: a.matricula, p_motorista: a.motorista, p_combustivel: a.combustivel, p_litros: a.litros,
    p_origem: a.origem, p_destino: a.destino, p_rota: a.rota,
  })

export const gerarChaveDispositivo = (a: { dispositivo: string }) =>
  chamar<string>('gerar_chave_dispositivo', { p_dispositivo: a.dispositivo })

export const autorizarPartida = (id: string) => chamar<null>('autorizar_partida', { p_operacao: id })
export const confirmarEntrega = (id: string, observacoes: string) =>
  chamar<{ alerta: boolean; diferenca_pct: number | null; litros_recebidos: number | null }>('confirmar_entrega', {
    p_operacao: id, p_observacoes: observacoes,
  })
// ---- nucleo: pesagens, selos, inspecao, parametros, consultas ----
export const registarPesagem = (a: { operacao: string; tipo: string; local: string; peso: number; obs: string }) =>
  chamar<{ id: string; diferenca_pct: number | null; alerta: boolean }>('registar_pesagem', {
    p_operacao: a.operacao, p_tipo: a.tipo, p_local: a.local, p_obs: a.obs,
  })

export const aplicarSelos = (a: { operacao: string; pontos: string }) =>
  chamar<{ codigo: string; ponto: string }[]>('aplicar_selos', { p_operacao: a.operacao, p_pontos: a.pontos })

export const verificarSelo = (a: { codigo: string; resultado: 'intacto' | 'violado'; posto: string; obs: string }) =>
  chamar<{ operacao: string; ponto: string; resultado: string }>('verificar_selo', {
    p_codigo: a.codigo, p_resultado: a.resultado, p_posto: a.posto, p_obs: a.obs,
  })

export const registarInspecao = (a: { operacao: string; itens: { item: string; resultado: 'ok' | 'irregular' }[]; obs: string }) =>
  chamar<{ id: number; conforme: boolean }>('registar_inspecao', { p_operacao: a.operacao, p_itens: a.itens, p_obs: a.obs })

export const definirParametro = (chave: string, valor: number) =>
  chamar<null>('definir_parametro', { p_chave: chave, p_valor: valor })

export const consultarOperacao = (alvo: string) => chamar<unknown>('consultar_operacao', { p_alvo: alvo })

export const listarActivas = () =>
  chamar<{ id: string; matricula: string; estado: string; risco: string; origem: string; destino: string }[]>('listar_activas', {})
// ---- autonomia da transportadora, emparelhamento e aprovacoes ----
export const pedirViatura = (a: { matricula: string; chassis: string; marca: string; modelo: string; ano: number; capacidade: number }) =>
  chamar<{ matricula: string; dispositivo: string; codigo: string }>('pedir_viatura', {
    p_matricula: a.matricula, p_chassis: a.chassis, p_marca: a.marca, p_modelo: a.modelo, p_ano: a.ano, p_capacidade: a.capacidade,
  })

export const novoCodigo = (matricula: string) =>
  chamar<{ matricula: string; dispositivo: string; codigo: string }>('novo_codigo_emparelhamento', { p_matricula: matricula })

export const decidirViatura = (matricula: string, decisao: string, obs: string) =>
  chamar<null>('decidir_viatura', { p_matricula: matricula, p_decisao: decisao, p_obs: obs })

export const pedirMotorista = (a: { nome: string; carta: string; categoria: string }) =>
  chamar<string>('pedir_motorista', { p_nome: a.nome, p_carta: a.carta, p_categoria: a.categoria })

export const decidirMotorista = (id: string, decisao: string) =>
  chamar<null>('decidir_motorista', { p_id: id, p_decisao: decisao })
// ---- operacao real: locais, trajetos, motorista por viatura, conta ----
export const registarLocal = (a: { nome: string; tipo: string; lat: number; lng: number; morada: string; contacto?: string; telefone?: string; nif?: string }) =>
  chamar<string>('registar_local', { p_nome: a.nome, p_tipo: a.tipo, p_lat: a.lat, p_lng: a.lng, p_morada: a.morada, p_contacto: a.contacto ?? '', p_telefone: a.telefone ?? '', p_nif: a.nif ?? '' })

export const decidirLocal = (id: string, decisao: string) => chamar<null>('decidir_local', { p_id: id, p_decisao: decisao })

export const registarTrajeto = (a: { nome: string; origem: string; destino: string; pontos: [number, number][] }) =>
  chamar<string>('registar_trajeto', { p_nome: a.nome, p_origem: a.origem, p_destino: a.destino, p_pontos: a.pontos })

export const atribuirMotorista = (matricula: string, motorista: string) =>
  chamar<null>('atribuir_motorista', { p_matricula: matricula, p_motorista: motorista })

export const ligarContaMotorista = (motorista: string, email: string) =>
  chamar<null>('ligar_conta_motorista', { p_motorista: motorista, p_email: email })

export const motoristaConfirmar = (operacao: string) => chamar<null>('motorista_confirmar', { p_operacao: operacao })

export const criarOperacaoReal = (a: { matricula: string; combustivel: string; litros: number; origem: string; destino: string; rota: string }) =>
  chamar<string>('criar_operacao_maquete', {
    p_matricula: a.matricula, p_combustivel: a.combustivel, p_litros: a.litros,
    p_origem_id: a.origem, p_destino_id: a.destino, p_rota: a.rota,
  })

export const criarContaAcesso = (a: { email: string; nome: string; perfil: string; senha: string; transportadora: string }) =>
  chamar<string>('criar_utilizador', { p_email: a.email, p_nome: a.nome, p_perfil: a.perfil, p_senha: a.senha, p_transportadora: a.transportadora })
// ---- autonomia total: operacao com rota escolhida, codigo de entrega ----
export const criarOperacaoCompleta = (a: {
  matricula: string; combustivel: string; litros: number; origem: string; destino: string
  rota: string; trajeto: [number, number][] | null; nomeRota: string
}) =>
  chamar<{ id: string; hardware_ativo: boolean }>('criar_operacao_estimada', {
    p_matricula: a.matricula, p_combustivel: a.combustivel, p_litros: a.litros,
    p_origem_id: a.origem, p_destino_id: a.destino, p_rota: a.rota, p_trajeto: a.trajeto, p_nome_rota: a.nomeRota,
  })

export const verCodigoEntrega = (operacao: string, regenerar = false) =>
  chamar<{ codigo: string; tentativas: number }>('ver_codigo_entrega', { p_operacao: operacao, p_regenerar: regenerar })

export const motoristaChegou = (operacao: string, lat: number, lng: number) =>
  chamar<{ ok: boolean }>('motorista_chegou', { p_operacao: operacao, p_lat: lat, p_lng: lng })

export const motoristaConfirmarEntrega = (operacao: string, codigo: string, lat: number, lng: number) =>
  chamar<{ ok: boolean; erro?: string; alerta?: boolean }>('motorista_confirmar_entrega', {
    p_operacao: operacao, p_codigo: codigo, p_lat: lat, p_lng: lng,
  })
// ---- motoristas autonomos e link do recetor ----
export const criarContaMotorista = (a: { motorista: string; email: string; senha: string }) =>
  chamar<string>('criar_conta_motorista', { p_motorista: a.motorista, p_email: a.email, p_senha: a.senha })

export const redefinirSenhaMotorista = (a: { motorista: string; senha: string }) =>
  chamar<null>('redefinir_senha_motorista', { p_motorista: a.motorista, p_senha: a.senha })

export const gerarLinkEntrega = (operacao: string, telefone: string) =>
  chamar<{ token: string; telefone: string | null }>('gerar_link_entrega', { p_operacao: operacao, p_telefone: telefone })
// ---- eliminar motorista, iniciar viagem ----
export const eliminarMotorista = (id: string) => chamar<null>('eliminar_motorista', { p_id: id })

export const motoristaIniciarViagem = (operacao: string, lat: number, lng: number) =>
  chamar<{ ok: boolean }>('motorista_iniciar_viagem', { p_operacao: operacao, p_lat: lat, p_lng: lng })
// ---- sala de controlo ----
export const gerarCodigoSala = (email: string) => chamar<string>('gerar_codigo_sala', { p_email: email })
export const declararCarga = (operacao: string, peso: number) => chamar<string>('declarar_carga', { p_operacao: operacao, p_peso_kg: peso })

// ---- alertas: so o fiscal trata ----
export const alertaAcao = (id: string, acao: 'assumir' | 'encaminhar' | 'fechar', detalhe = '', nota = '') =>
  chamar<null>('alerta_acao', { p_id: id, p_acao: acao, p_detalhe: detalhe, p_nota: nota })
// ---- escala dos fiscais e entrada ----
export const escalarFiscais = (a: { fiscais: string[]; posto: string; datas: string[]; turno: string }) =>
  chamar<number>('central_escalar', { p_fiscais: a.fiscais, p_posto: a.posto, p_datas: a.datas, p_turno: a.turno })

export const removerEscala = (id: number) => chamar<null>('central_remover_escala', { p_id: id })

export const registarEntrada = () =>
  chamar<{ posto: string; turno: string; data: string; entrada_em: string; atraso_min: number }>('fiscal_registar_entrada', {})
// ---- escalas: criar primeiro, atribuir fiscais depois ----
export const criarEscala = (a: { nome: string; posto: string; inicio: string; fim: string; datas: string[] }) =>
  chamar<number>('central_criar_escala', { p_nome: a.nome, p_posto: a.posto, p_inicio: a.inicio, p_fim: a.fim, p_datas: a.datas })

export const atribuirEscala = (escala: number, fiscais: string[]) =>
  chamar<{ atribuidas: number; ja: number; conflitos: string[] }>('central_atribuir_escala', { p_escala: escala, p_fiscais: fiscais })

export const retirarFiscalEscala = (escala: number, fiscal: string) =>
  chamar<number>('central_retirar_fiscal_escala', { p_escala: escala, p_fiscal: fiscal })

export const apagarEscala = (escala: number) => chamar<null>('central_apagar_escala', { p_escala: escala })
export const editarTransportadora = (a: { id: string; nome: string; nif: string; licenca: string; estado: string; contacto: string }) =>
  chamar<null>('editar_transportadora', { p_id: a.id, p_nome: a.nome, p_nif: a.nif, p_licenca: a.licenca, p_estado: a.estado, p_contacto: a.contacto })
// ---- codigo do hardware: ver outra vez ----
export interface CodigoHw {
  matricula: string
  dispositivo: string
  transportadora: string | null
  aprovacao: string
  associada: boolean
  estado: 'nenhum' | 'usado' | 'valido' | 'expirado'
  codigo: string | null
  expira_em: string | null
  usado_em: string | null
}
export const listarCodigosHardware = () => chamar<CodigoHw[]>('codigos_hardware', {})
export const gerarNovoCodigoHardware = (matricula: string) =>
  chamar<{ codigo: string }>('novo_codigo_emparelhamento', { p_matricula: matricula })
export const regenerarCodigoHardware = (matricula: string) =>
  chamar<{ codigo: string }>('novo_codigo_emparelhamento', { p_matricula: matricula, p_regenerar: true })
// ---- manutencao remota da unidade (so admin) ----
export interface ManutRemota {
  matricula: string
  dispositivo: string
  ultima_comunicacao: string | null
  operacao: string | null
  cmd_id: number | null
  cmd_estado: 'pendente' | 'entregue' | 'executado' | 'falhou' | 'cancelado' | 'expirado' | null
  cmd_expira_em: string | null
  cmd_resultado: string | null
  rede: string | null
  cmd_tipo: string | null
  cmd_entrou_em: string | null
}
export const listarManutencaoRemota = () => chamar<ManutRemota[]>('manutencao_remota_lista', {})
export const pedirManutencaoRemota = (matricula: string, motivo: string, forcar: boolean) =>
  chamar<{ id: number; expira_em: string }>('pedir_manutencao_remota', { p_matricula: matricula, p_motivo: motivo, p_forcar: forcar })
export const cancelarManutencaoRemota = (id: number) => chamar<null>('cancelar_manutencao_remota', { p_id: id })
export const pedirReconfiguracaoRemota = (matricula: string, motivo: string, forcar: boolean) =>
  chamar<{ id: number; expira_em: string }>('pedir_reconfiguracao_remota', { p_matricula: matricula, p_motivo: motivo, p_forcar: forcar })