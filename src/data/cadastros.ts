export interface Transportadora {
  id: string; nome: string; nif: string; licenca: string
  estado: 'valida' | 'a_expirar' | 'suspensa'
  frota: number; operacoesMes: number; contacto: string
}
export interface Viatura {
  matricula: string; marca: string; modelo: string; ano: number
  chassis: string; capacidade: number; transportadora: string; dispositivo: string | null
}
export interface Motorista {
  id: string; nome: string; carta: string; categoria: string
  transportadora: string; estado: 'autorizado' | 'suspenso'; operacoes: number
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

export let transportadoras: Transportadora[] = [
  { id: 'TR-001', nome: 'Kwanza Cargas, Lda', nif: '5417002931', licenca: 'LIC-0192/2025', estado: 'valida', frota: 14, operacoesMes: 62, contacto: '+244 900 000 101' },
  { id: 'TR-002', nome: 'TransPetro Angola, Lda', nif: '5417008842', licenca: 'LIC-0233/2025', estado: 'valida', frota: 18, operacoesMes: 71, contacto: '+244 900 000 102' },
  { id: 'TR-003', nome: 'Atlântico Logística, SA', nif: '5417011570', licenca: 'LIC-0087/2024', estado: 'a_expirar', frota: 11, operacoesMes: 44, contacto: '+244 900 000 103' },
  { id: 'TR-004', nome: 'Huíla Transportes, Lda', nif: '5417015309', licenca: 'LIC-0310/2025', estado: 'suspensa', frota: 7, operacoesMes: 9, contacto: '+244 900 000 104' },
  { id: 'TR-005', nome: 'Cunene Fuel Transport, Lda', nif: '5417019984', licenca: 'LIC-0154/2025', estado: 'valida', frota: 9, operacoesMes: 33, contacto: '+244 900 000 105' },
  { id: 'TR-006', nome: 'Benguela Oil Logistics, Lda', nif: '5417023716', licenca: 'LIC-0276/2025', estado: 'valida', frota: 10, operacoesMes: 38, contacto: '+244 900 000 106' },
  { id: 'TR-007', nome: 'Malanje Combustíveis, Lda', nif: '5417027455', licenca: 'LIC-0121/2024', estado: 'a_expirar', frota: 6, operacoesMes: 19, contacto: '+244 900 000 107' },
  { id: 'TR-008', nome: 'Namibe Cargo, SA', nif: '5417031208', licenca: 'LIC-0348/2025', estado: 'valida', frota: 9, operacoesMes: 27, contacto: '+244 900 000 108' },
]

export let viaturas: Viatura[] = [
  { matricula: 'LD-41-27-AC', marca: 'Volvo', modelo: 'FH 460', ano: 2021, chassis: 'YV2A4C0A8LB412701', capacidade: 30000, transportadora: 'Kwanza Cargas, Lda', dispositivo: 'DV-1001' },
  { matricula: 'LD-18-90-FD', marca: 'Scania', modelo: 'R450', ano: 2020, chassis: 'YS2R4X20005189002', capacidade: 20000, transportadora: 'TransPetro Angola, Lda', dispositivo: 'DV-1002' },
  { matricula: 'BA-07-33-KL', marca: 'Mercedes-Benz', modelo: 'Actros 2646', ano: 2019, chassis: 'WDB9634031L073303', capacidade: 25000, transportadora: 'Atlântico Logística, SA', dispositivo: 'DV-1003' },
  { matricula: 'HU-22-14-MN', marca: 'MAN', modelo: 'TGS 26.440', ano: 2018, chassis: 'WMAN26ZZ5JY221404', capacidade: 15000, transportadora: 'Huíla Transportes, Lda', dispositivo: 'DV-1004' },
  { matricula: 'LD-63-05-GH', marca: 'DAF', modelo: 'XF 480', ano: 2022, chassis: 'XLRTE47MS0E630505', capacidade: 30000, transportadora: 'Kwanza Cargas, Lda', dispositivo: 'DV-1005' },
  { matricula: 'BA-31-76-PQ', marca: 'Iveco', modelo: 'Stralis 440', ano: 2019, chassis: 'ZCFC440C605317606', capacidade: 28000, transportadora: 'Cunene Fuel Transport, Lda', dispositivo: 'DV-1006' },
  { matricula: 'LD-52-48-JB', marca: 'Volvo', modelo: 'FM 440', ano: 2021, chassis: 'YV2XT40C9MA524808', capacidade: 32000, transportadora: 'TransPetro Angola, Lda', dispositivo: 'DV-1007' },
  { matricula: 'LD-09-61-RT', marca: 'Scania', modelo: 'G410', ano: 2017, chassis: 'YS2G4X20005096103', capacidade: 24000, transportadora: 'Benguela Oil Logistics, Lda', dispositivo: 'DV-1008' },
  { matricula: 'BA-12-44-UV', marca: 'MAN', modelo: 'TGX 26.480', ano: 2020, chassis: 'WMA26XZZ0LP124404', capacidade: 26000, transportadora: 'Malanje Combustíveis, Lda', dispositivo: null },
  { matricula: 'HU-55-02-XY', marca: 'Mercedes-Benz', modelo: 'Axor 2540', ano: 2016, chassis: 'WDB9402031L550202', capacidade: 18000, transportadora: 'Namibe Cargo, SA', dispositivo: 'DV-1009' },
]

export let motoristas: Motorista[] = [
  { id: 'MT-001', nome: 'Manuel Tomás', carta: 'CC-0012345', categoria: 'C+E', transportadora: 'Kwanza Cargas, Lda', estado: 'autorizado', operacoes: 38 },
  { id: 'MT-002', nome: 'Joaquim Neto', carta: 'CC-0012871', categoria: 'C+E', transportadora: 'TransPetro Angola, Lda', estado: 'autorizado', operacoes: 41 },
  { id: 'MT-003', nome: 'Domingos Paulo', carta: 'CC-0013306', categoria: 'C+E', transportadora: 'Atlântico Logística, SA', estado: 'autorizado', operacoes: 29 },
  { id: 'MT-004', nome: 'António Kapinala', carta: 'CC-0013952', categoria: 'C', transportadora: 'Huíla Transportes, Lda', estado: 'suspenso', operacoes: 12 },
  { id: 'MT-005', nome: 'Fernando Dias', carta: 'CC-0014418', categoria: 'C+E', transportadora: 'Kwanza Cargas, Lda', estado: 'autorizado', operacoes: 34 },
  { id: 'MT-006', nome: 'Pedro Samakuva', carta: 'CC-0014780', categoria: 'C+E', transportadora: 'Cunene Fuel Transport, Lda', estado: 'autorizado', operacoes: 22 },
  { id: 'MT-007', nome: 'Adelino Cassoma', carta: 'CC-0015129', categoria: 'C+E', transportadora: 'TransPetro Angola, Lda', estado: 'autorizado', operacoes: 27 },
  { id: 'MT-008', nome: 'Isabel Chipenda', carta: 'CC-0015563', categoria: 'C', transportadora: 'Benguela Oil Logistics, Lda', estado: 'autorizado', operacoes: 18 },
]

export let dispositivos: Dispositivo[] = [
  { id: 'DV-1001', matricula: 'LD-41-27-AC', firmware: '1.4.2', ultimaComunicacaoMin: 1, sinalGnss: true, integridade: 'integro' },
  { id: 'DV-1002', matricula: 'LD-18-90-FD', firmware: '1.4.2', ultimaComunicacaoMin: 2, sinalGnss: true, integridade: 'suspeito' },
  { id: 'DV-1003', matricula: 'BA-07-33-KL', firmware: '1.4.1', ultimaComunicacaoMin: 1, sinalGnss: true, integridade: 'integro' },
  { id: 'DV-1004', matricula: 'HU-22-14-MN', firmware: '1.3.9', ultimaComunicacaoMin: 38, sinalGnss: false, integridade: 'suspeito' },
  { id: 'DV-1005', matricula: 'LD-63-05-GH', firmware: '1.4.2', ultimaComunicacaoMin: 1, sinalGnss: true, integridade: 'integro' },
  { id: 'DV-1006', matricula: 'BA-31-76-PQ', firmware: '1.4.2', ultimaComunicacaoMin: 3, sinalGnss: true, integridade: 'integro' },
  { id: 'DV-1007', matricula: 'LD-52-48-JB', firmware: '1.4.1', ultimaComunicacaoMin: 6, sinalGnss: true, integridade: 'integro' },
  { id: 'DV-1008', matricula: 'LD-09-61-RT', firmware: '1.4.0', ultimaComunicacaoMin: 214, sinalGnss: false, integridade: 'integro' },
  { id: 'DV-1009', matricula: 'HU-55-02-XY', firmware: '1.3.9', ultimaComunicacaoMin: 95, sinalGnss: true, integridade: 'violado' },
]

export let fiscais: Fiscal[] = [
  { id: 'FS-01', nome: 'Sara Mendes', funcional: 'F-2031', instituicao: 'IRDP', posto: 'PC-001', turno: 'Manhã · 06h–14h', estado: 'ativo', fiscalizacoes: 412 },
  { id: 'FS-02', nome: 'Paulo Lourenço', funcional: 'F-2044', instituicao: 'IRDP', posto: 'PC-002', turno: 'Manhã · 06h–14h', estado: 'ativo', fiscalizacoes: 338 },
  { id: 'FS-03', nome: 'Helena Baptista', funcional: 'F-2058', instituicao: 'ANTT', posto: 'PC-003', turno: 'Manhã · 06h–14h', estado: 'ativo', fiscalizacoes: 377 },
  { id: 'FS-04', nome: 'Rui Cardoso', funcional: 'F-2067', instituicao: 'ANTT', posto: 'PC-004', turno: 'Tarde · 14h–22h', estado: 'ativo', fiscalizacoes: 291 },
  { id: 'FS-05', nome: 'Ana Quissanga', funcional: 'F-2073', instituicao: 'IRDP', posto: 'PC-006', turno: 'Manhã · 06h–14h', estado: 'ativo', fiscalizacoes: 254 },
  { id: 'FS-06', nome: 'Mário Kiala', funcional: 'F-2081', instituicao: 'ANTT', posto: 'PC-005', turno: 'Tarde · 14h–22h', estado: 'suspenso', fiscalizacoes: 133 },
  { id: 'FS-07', nome: 'Teresa Bento', funcional: 'F-2095', instituicao: 'IRDP', posto: 'PC-001', turno: 'Noite · 22h–06h', estado: 'ativo', fiscalizacoes: 188 },
]

export let fiscalizacoes: Fiscalizacao[] = [
  { id: 'RF-100231', operacaoId: 'OP-2026-0412', matricula: 'LD-41-27-AC', posto: 'PC-001 · Posto de Catete', fiscal: 'Sara Mendes', instituicao: 'IRDP', hora: '04 Nov 2026, 07:52', resultado: 'aprovada', observacoes: 'Sem observações. Selos e documentação conformes.', fisica: false, auditoria: 'AUD-8f21c0' },
  { id: 'RF-100232', operacaoId: 'OP-2026-0413', matricula: 'LD-18-90-FD', posto: 'PC-001 · Posto de Catete', fiscal: 'Teresa Bento', instituicao: 'IRDP', hora: '04 Nov 2026, 07:31', resultado: 'aprovada_obs', observacoes: 'Selo do compartimento 2 com marcas de desgaste. Registado para acompanhamento.', fisica: true, auditoria: 'AUD-3be9a7' },
  { id: 'RF-100233', operacaoId: 'OP-2026-0414', matricula: 'BA-07-33-KL', posto: 'PC-003 · Posto da Catumbela', fiscal: 'Helena Baptista', instituicao: 'ANTT', hora: '04 Nov 2026, 08:14', resultado: 'aprovada', observacoes: 'Conforme.', fisica: false, auditoria: 'AUD-d70412' },
  { id: 'RF-100234', operacaoId: 'OP-2026-0415', matricula: 'HU-22-14-MN', posto: 'PC-004 · Posto de Benguela', fiscal: 'Rui Cardoso', instituicao: 'ANTT', hora: '04 Nov 2026, 06:58', resultado: 'retida', observacoes: 'Equipamento sem comunicação. Viatura retida para inspecção física.', fisica: true, auditoria: 'AUD-61ac5e' },
  { id: 'RF-100235', operacaoId: 'OP-2026-0418', matricula: 'LD-52-48-JB', posto: 'PC-001 · Posto de Catete', fiscal: 'Sara Mendes', instituicao: 'IRDP', hora: '04 Nov 2026, 08:03', resultado: 'aprovada', observacoes: 'Conforme.', fisica: false, auditoria: 'AUD-c4472d' },
  { id: 'RF-100236', operacaoId: 'OP-2026-0417', matricula: 'BA-31-76-PQ', posto: 'PC-003 · Posto da Catumbela', fiscal: 'Helena Baptista', instituicao: 'ANTT', hora: '04 Nov 2026, 06:40', resultado: 'aprovada', observacoes: 'Conforme.', fisica: false, auditoria: 'AUD-92e0b8' },
  { id: 'RF-100237', operacaoId: 'OP-2026-0414', matricula: 'BA-07-33-KL', posto: 'PC-002 · Posto do Sumbe', fiscal: 'Paulo Lourenço', instituicao: 'IRDP', hora: '03 Nov 2026, 16:47', resultado: 'encaminhada', observacoes: 'Passagem anterior sem validação identificada. Ocorrência encaminhada à autoridade.', fisica: true, auditoria: 'AUD-57d3f1' },
]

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
