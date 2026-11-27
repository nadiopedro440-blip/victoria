import type { Operacao } from '@/types'
import { litros } from '@/lib/format'

export interface EventoTimeline {
  hora: string
  titulo: string
  detalhe: string
  tom: 'ok' | 'info' | 'warn' | 'danger'
}

const FISCAIS = ['Sara Mendes', 'Paulo Lourenço', 'Helena Baptista', 'Rui Cardoso']
const BASE = 6 * 60 + 10
const hh = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export function timelineDe(op: Operacao): EventoTimeline[] {
  const ev: EventoTimeline[] = [
    { hora: hh(BASE), titulo: 'Operação criada', detalhe: `${op.transportadora} registou a operação ${op.id}.`, tom: 'info' },
    { hora: hh(BASE + 22), titulo: 'Carregamento registado', detalhe: `${litros(op.litros)} de ${op.combustivel} em ${op.origem}.`, tom: 'info' },
    { hora: hh(BASE + 38), titulo: 'Manifesto digital emitido', detalhe: 'Autorização validada e percurso aprovado.', tom: 'ok' },
  ]
  if (op.estado !== 'autorizada') {
    ev.push({ hora: hh(BASE + 55), titulo: 'Saída da origem', detalhe: 'Monitorização iniciada. Equipamento embarcado online.', tom: 'ok' })
  }
  for (let i = 0; i < op.postosValidados; i++) {
    const f = FISCAIS[i % FISCAIS.length]
    ev.push({
      hora: hh(BASE + 120 + i * 110),
      titulo: `Posto ${i + 1} validado`,
      detalhe: `Fiscalização aprovada. Continuação autorizada por ${f}.`,
      tom: 'ok',
    })
  }
  const t = BASE + 120 + op.postosValidados * 110
  if (op.estado === 'com_anomalia') {
    ev.push({ hora: hh(t + 20), titulo: 'Desvio de percurso', detalhe: 'Afastamento de 3,2 km do corredor autorizado.', tom: 'warn' })
    ev.push({ hora: hh(t + 44), titulo: 'Abertura não prevista', detalhe: 'Compartimento 2 aberto durante o trânsito.', tom: 'danger' })
  }
  if (op.estado === 'retida') {
    ev.push({ hora: hh(t + 15), titulo: 'Perda de comunicação', detalhe: 'Equipamento deixou de transmitir. Último sinal GNSS registado.', tom: 'danger' })
    ev.push({ hora: hh(t + 40), titulo: 'Viatura retida para inspecção', detalhe: 'Decisão registada no posto com identificação do fiscal.', tom: 'danger' })
  }
  if (op.estado === 'em_fiscalizacao') {
    ev.push({ hora: hh(t + 10), titulo: 'Viatura detectada no posto', detalhe: 'Fiscalização em curso. A aguardar decisão do fiscal.', tom: 'info' })
  }
  if (op.estado === 'em_descarga' || op.estado === 'concluida') {
    ev.push({ hora: hh(t + 30), titulo: 'Chegada ao destino', detalhe: `Recepção em ${op.destino}.`, tom: 'ok' })
    ev.push({ hora: hh(t + 52), titulo: 'Descarga em curso', detalhe: 'Quantidade recebida a ser registada pelo responsável da instalação.', tom: 'info' })
  }
  return ev
}