import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Send } from 'lucide-react'
import clsx from 'clsx'
import PageHeader from '@/components/ui/PageHeader'
import { alertas, operacoes, postos } from '@/data/mock'
import { dispositivoDe, dispositivos, motoristas, transportadoras, viaturas } from '@/data/cadastros'
import { ago, litros } from '@/lib/format'

interface Linha { titulo: string; detalhe?: string; to?: string }
interface Resposta { texto: string; linhas?: Linha[] }
interface Msg { de: 'eu' | 'sistema'; r: Resposta }

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const SUGESTOES = [
  'Resumo da situação',
  'Viaturas sem comunicação',
  'Operações de risco crítico',
  'Alertas abertos',
  'Postos indisponíveis',
  'Transportadoras com licença em risco',
  'Equipamentos com manipulação',
  'LD-18-90-FD',
]

function responder(pergunta: string): Resposta {
  const q = norm(pergunta)
  const m = pergunta.toUpperCase().match(/[A-Z]{2}-\d{2}-\d{2}-[A-Z]{2}/)

  if (m) {
    const mat = m[0]
    const v = viaturas.find((x) => x.matricula === mat)
    if (!v) return { texto: `${mat}: VIATURA NÃO REGISTADA — TRANSPORTE NÃO CONFIRMADO. Não há transportadora, operação nem equipamento associados.` }
    const op = operacoes.find((o) => o.matricula === mat && o.estado !== 'concluida')
    const d = dispositivoDe(mat)
    const als = alertas.filter((a) => a.matricula === mat)
    const linhas: Linha[] = [
      { titulo: `${v.marca} ${v.modelo} · ${v.ano}`, detalhe: `${v.transportadora} · capacidade ${litros(v.capacidade)}` },
      op
        ? { titulo: `Operação ${op.id}`, detalhe: `${op.combustivel} · ${litros(op.litros)} · risco ${op.risco}`, to: `/operacoes/${op.id}` }
        : { titulo: 'Sem operação activa', detalhe: 'Operação não confirmada para a carga transportada.' },
      { titulo: d ? `Equipamento ${d.id}` : 'Sem equipamento', detalhe: d ? `última comunicação ${ago(d.ultimaComunicacaoMin)} · ${d.integridade}` : undefined },
      ...als.map((a) => ({ titulo: a.titulo, detalhe: a.detalhe, to: '/alertas' })),
    ]
    return { texto: `Resultado para ${mat}:`, linhas }
  }

  if (/sem comunicacao|sem sinal|offline|perdeu comunicacao/.test(q)) {
    const l = operacoes.filter((o) => o.ultimaComunicacaoMin >= 15)
    return { texto: `${l.length} viatura(s) sem comunicação há mais de 15 min:`, linhas: l.map((o) => ({ titulo: o.matricula, detalhe: `${o.transportadora} · ${ago(o.ultimaComunicacaoMin)}`, to: `/operacoes/${o.id}` })) }
  }
  if (/critic|elevad|risco/.test(q)) {
    const niveis = q.includes('critic') ? ['critico'] : q.includes('elevad') ? ['elevado'] : ['elevado', 'critico']
    const l = operacoes.filter((o) => niveis.includes(o.risco))
    return { texto: `${l.length} operação(ões) com risco ${niveis.join(' ou ')}:`, linhas: l.map((o) => ({ titulo: `${o.matricula} · ${o.id}`, detalhe: `${o.transportadora} · estado ${o.estado}`, to: `/operacoes/${o.id}` })) }
  }
  if (/retid/.test(q)) {
    const l = operacoes.filter((o) => o.estado === 'retida')
    return { texto: `${l.length} operação(ões) retida(s) para inspecção:`, linhas: l.map((o) => ({ titulo: o.matricula, detalhe: o.transportadora, to: `/operacoes/${o.id}` })) }
  }
  if (/alert|anomalia|ocorrencia/.test(q)) {
    return { texto: `${alertas.length} alerta(s) abertos:`, linhas: alertas.map((a) => ({ titulo: `${a.titulo} · ${a.matricula}`, detalhe: `${a.risco} · ${ago(a.minutosAtras)}`, to: '/alertas' })) }
  }
  if (/posto/.test(q)) {
    const fora = /indisponi|inativ|fora|encerrad/.test(q)
    const l = fora ? postos.filter((p) => p.estado !== 'ativo') : postos
    return { texto: fora ? `${l.length} posto(s) indisponível(eis):` : `${l.length} posto(s) de controlo:`, linhas: l.map((p) => ({ titulo: `${p.codigo} · ${p.nome}`, detalhe: `${p.estado === 'ativo' ? 'activo' : 'indisponível'} · fiscal ${p.fiscalDeServico} · ${p.fiscalizacoesHoje} hoje`, to: '/postos' })) }
  }
  if (/licenca|suspens|expirar|transportadora/.test(q)) {
    const l = transportadoras.filter((t) => t.estado !== 'valida')
    return { texto: `${l.length} transportadora(s) com licença a expirar ou suspensa:`, linhas: l.map((t) => ({ titulo: t.nome, detalhe: `${t.licenca} · ${t.estado === 'suspensa' ? 'suspensa' : 'a expirar'}`, to: '/transportadoras' })) }
  }
  if (/motorista/.test(q)) {
    const l = motoristas.filter((x) => x.estado === 'suspenso')
    return { texto: `${l.length} motorista(s) suspenso(s):`, linhas: l.map((x) => ({ titulo: x.nome, detalhe: `${x.transportadora} · carta ${x.carta}`, to: '/motoristas' })) }
  }
  if (/manipul|violad|integridade|equipamento|dispositivo/.test(q)) {
    const l = dispositivos.filter((d) => d.integridade !== 'integro')
    return { texto: `${l.length} equipamento(s) com integridade em risco:`, linhas: l.map((d) => ({ titulo: `${d.id} · ${d.matricula}`, detalhe: `${d.integridade} · última comunicação ${ago(d.ultimaComunicacaoMin)}`, to: '/dispositivos' })) }
  }
  if (/resumo|situacao|visao geral|ponto/.test(q)) {
    const emCurso = operacoes.filter((o) => o.estado !== 'concluida').length
    return {
      texto: `Ponto de situação: ${emCurso} operações em curso, ${operacoes.filter((o) => o.ultimaComunicacaoMin >= 15).length} sem comunicação, ${alertas.length} alertas abertos, ${operacoes.filter((o) => o.estado === 'retida').length} retida(s) e ${postos.filter((p) => p.estado !== 'ativo').length} posto(s) indisponível(eis).`,
    }
  }
  return { texto: 'Não percebi a pergunta. Experimente uma matrícula, "viaturas sem comunicação", "alertas abertos" ou "postos indisponíveis".' }
}

export default function Assistente() {
  const [msgs, setMsgs] = useState<Msg[]>([
    { de: 'sistema', r: { texto: 'Olá. Posso responder sobre viaturas, alertas, postos, transportadoras e equipamentos. Escreva uma pergunta ou toque numa sugestão.' } },
  ])
  const [q, setQ] = useState('')
  const fim = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs])

  const perguntar = (texto: string) => {
    const t = texto.trim()
    if (!t) return
    setMsgs((l) => [...l, { de: 'eu', r: { texto: t } }, { de: 'sistema', r: responder(t) }])
    setQ('')
  }

  return (
    <>
      <PageHeader
        title="Assistente"
        subtitle="Perguntas em português sobre os dados do sistema. Nesta fase usa regras locais. Com o backend, liga-se um modelo de linguagem à base de dados."
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <section className="card flex flex-col h-[calc(100vh-260px)] min-h-[480px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {msgs.map((m, i) => (
              <div key={i} className={clsx('flex gap-3', m.de === 'eu' && 'justify-end')}>
                {m.de === 'sistema' && <div className="size-8 shrink-0 rounded-lg bg-brand/15 text-brand grid place-items-center"><Bot className="size-4" /></div>}
                <div className={clsx('max-w-[80%] rounded-xl px-4 py-3 text-[13.5px]', m.de === 'eu' ? 'bg-brand text-white' : 'bg-elevated border border-line')}>
                  <div>{m.r.texto}</div>
                  {m.r.linhas && m.r.linhas.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {m.r.linhas.map((l, j) => (
                        <li key={j} className="rounded-lg border border-line bg-surface px-3 py-2">
                          {l.to ? <Link to={l.to} className="font-semibold text-brand hover:underline">{l.titulo}</Link> : <span className="font-semibold">{l.titulo}</span>}
                          {l.detalhe && <div className="text-xs text-muted mt-0.5">{l.detalhe}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            <div ref={fim} />
          </div>
          <form className="flex gap-2 p-4 border-t border-line" onSubmit={(e) => { e.preventDefault(); perguntar(q) }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pergunte algo… por exemplo, LD-41-27-AC" className="flex-1 rounded-lg border border-line bg-elevated px-4 py-3 text-[14px] outline-none focus:border-brand" />
            <button className="btn btn-primary" type="submit"><Send className="size-4" /> Enviar</button>
          </form>
        </section>

        <section className="card p-5 h-fit">
          <h3 className="text-[15px] font-semibold">Sugestões</h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGESTOES.map((s) => (
              <button key={s} className="btn !py-1.5 !text-xs" onClick={() => perguntar(s)}>{s}</button>
            ))}
          </div>
          <p className="mt-5 pt-4 border-t border-line text-[11.5px] text-muted">As respostas vêm dos dados do sistema. O assistente não qualifica ninguém como infractor.</p>
        </section>
      </div>
    </>
  )
}