import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Download, Printer, Radar, RefreshCw, ScrollText, Search } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth'
import { Anel, Barras, Calor, Cartao, Empilhadas, Faisca, Legenda, Linhas, Vazio, compacto, n0 } from '@/components/GraficosRegulador'
import '@/regulador.css'

interface Dados {
  dias: number
  unidade: 'day' | 'week' | 'month'
  gerado_em: string
  kpi: Record<string, number | null>
  agora: { em_curso: number; retidas: number; alertas_abertos: number; criticos: number; estados: { nome: string; valor: number }[] }
  serie: { data: string; operacoes: number; com_alerta: number; alertas: number; fiscalizacoes: number; litros: number }[]
  combustivel: { nome: string; litros: number; operacoes: number }[]
  risco: Record<string, number>
  alertas_tipo: { nome: string; valor: number }[]
  postos: { nome: string; total: number; aprovada: number; observacoes: number; outras: number; retida: number }[]
  rotas: { nome: string; litros: number; operacoes: number }[]
  transportadoras: { id: string; nome: string; licenca: string; viaturas: number; operacoes: number; litros: number; com_risco: number; alertas: number; conformidade: number | null }[]
  calor: { dia: number; bloco: number; valor: number }[]
  recentes: { id: string; titulo: string; matricula: string; risco: string; criado_em: string }[]
}

const AZUL = '#257de0', LARANJA = '#f47230', VERDEAGUA = '#00b894'
const OK = 'var(--color-ok)', AVISO = '#e3a008', PERIGO = 'var(--color-danger)', CINZA = '#94a0ae'
const PERIODOS = [{ v: 7, l: '7 dias' }, { v: 30, l: '30 dias' }, { v: 90, l: '90 dias' }, { v: 365, l: '12 meses' }]
const RISCOS = [{ k: 'baixo', l: 'Baixo', cor: OK }, { k: 'moderado', l: 'Moderado', cor: AVISO }, { k: 'elevado', l: 'Elevado', cor: LARANJA }, { k: 'critico', l: 'Crítico', cor: PERIGO }]
const ATALHOS = [
  { to: '/sala-controlo', label: 'Sala de controlo', icon: Radar },
  { to: '/relatorios', label: 'Relatórios', icon: ClipboardList },
  { to: '/auditoria', label: 'Auditoria', icon: ScrollText },
  { to: '/consulta', label: 'Consulta', icon: Search },
]
const NOMES: Record<string, string> = {
  desvio_percurso: 'Desvio de percurso', alteracao_peso: 'Alteração de peso', perda_comunicacao: 'Perda de comunicação',
  paragem_nao_autorizada: 'Paragem não prevista', abertura_nao_autorizada: 'Abertura não autorizada', travagem_brusca: 'Travagem brusca',
  diferenca_entrega: 'Diferença na entrega', ocorrencia_motorista: 'Ocorrência do motorista', hardware_inconsistente: 'Equipamento inconsistente',
  viatura_nao_registada: 'Viatura não registada', gas_detetado: 'Gás detectado', tombamento: 'Possível tombamento',
}
const bonito = (s: string) => NOMES[s] ?? (s.charAt(0).toUpperCase() + s.slice(1)).replace(/_/g, ' ')
const dataCurta = (iso: string, unidade: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('pt-PT', unidade === 'month' ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: '2-digit' })

function Indicador({ rotulo, valor, unidade, atual, antes, bom, nota, faisca, cor }: {
  rotulo: string; valor: string; unidade?: string; atual: number | null; antes: number | null; bom: 'sobe' | 'desce' | 'neutro'; nota?: ReactNode; faisca?: number[]; cor: string
}) {
  let delta: ReactNode = <span className="rg-delta">sem período anterior</span>
  if (atual !== null && antes !== null && antes !== 0) {
    const pontos = unidade === '%'
    const dif = pontos ? atual - antes : ((atual - antes) / antes) * 100
    const sobe = dif > 0
    const tom = Math.abs(dif) < 0.05 || bom === 'neutro' ? '' : sobe === (bom === 'sobe') ? 'bom' : 'mau'
    delta = <span className={`rg-delta ${tom}`}>{sobe ? '▲' : dif < 0 ? '▼' : '='} {Math.abs(dif).toLocaleString('pt-PT', { maximumFractionDigits: 1 })}{pontos ? ' pp' : ' %'}</span>
  }
  return (
    <div className="card rg-ind">
      <div className="rg-ind-rotulo">{rotulo}</div>
      <div className="rg-ind-valor">{valor}{unidade && <small>{unidade}</small>}</div>
      <div className="rg-ind-pe">{delta}{nota && <span>{nota}</span>}</div>
      {faisca && <Faisca valores={faisca} cor={cor} />}
    </div>
  )
}

export default function PainelRegulador() {
  const { user } = useAuth()
  const [dias, setDias] = useState(30)
  const [d, setD] = useState<Dados | null>(null)
  const [erro, setErro] = useState('')
  const [aCarregar, setACarregar] = useState(true)
  const [ordem, setOrdem] = useState<'operacoes' | 'litros' | 'alertas' | 'conformidade'>('operacoes')

  const carregar = useCallback(async () => {
    setACarregar(true)
    const { data, error } = await supabase.rpc('regulador_painel', { p_dias: dias })
    if (error) setErro(error.message)
    else { setD(data as Dados); setErro('') }
    setACarregar(false)
  }, [dias])

  useEffect(() => {
    void carregar()
    const t = window.setInterval(() => void carregar(), 60000)
    return () => window.clearInterval(t)
  }, [carregar])

  if (!d) return <div className="card rg-vazio">{erro || 'A carregar indicadores…'}</div>

  const k = d.kpi
  const num = (c: string) => Number(k[c] ?? 0)
  const nulo = (c: string) => (k[c] === null || k[c] === undefined ? null : Number(k[c]))
  const periodo = PERIODOS.find((p) => p.v === d.dias)?.l ?? `${d.dias} dias`
  const rotulos = d.serie.map((s) => dataCurta(s.data, d.unidade))
  const porUnidade = d.unidade === 'day' ? 'por dia' : d.unidade === 'week' ? 'por semana' : 'por mês'
  const conf = nulo('conformidade')
  const totalRisco = RISCOS.reduce((s, r) => s + (d.risco[r.k] ?? 0), 0)
  const corComb = (n: string) => (/gas[óo]leo/i.test(n) ? AZUL : /gasolina/i.test(n) ? LARANJA : /petr/i.test(n) ? VERDEAGUA : CINZA)
  const empresas = [...d.transportadoras].sort((a, b) =>
    ordem === 'conformidade' ? (a.conformidade ?? 101) - (b.conformidade ?? 101) : b[ordem] - a[ordem])

  function exportar() {
    if (!d) return
    const linhas = [
      ['Transportadora', 'Licença', 'Viaturas', 'Operações', 'Litros declarados', 'Alertas', 'Operações com risco', 'Conformidade %'],
      ...empresas.map((t) => [t.nome, t.licenca, t.viaturas, t.operacoes, t.litros, t.alertas, t.com_risco, t.conformidade ?? '']),
      [], ['Período', periodo], ['Gerado em', new Date(d.gerado_em).toLocaleString('pt-PT')], ['Gerado por', user?.nome ?? ''],
    ]
    const csv = '\ufeff' + linhas.map((l) => l.map((c) => {
      const s = String(c ?? '')
      return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`
    }).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `supervisao-${d.dias}dias-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="rg">
      <div className="rg-topo">
        <div>
          <span className="rg-sobre">Entidade reguladora · supervisão nacional</span>
          <h2>Painel de supervisão</h2>
          <p>Actualizado às {new Date(d.gerado_em).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })} · últimos {periodo}{erro && ` · falha ao actualizar: ${erro}`}</p>
        </div>
        <div className="rg-agora">
          <div><b>{n0(d.agora.em_curso)}</b><span>em curso</span></div>
          <div><b>{n0(d.agora.retidas)}</b><span>retidas</span></div>
          <div><b>{n0(d.agora.alertas_abertos)}</b><span>alertas abertos</span></div>
          <div className={d.agora.criticos ? 'critico' : ''}><b>{n0(d.agora.criticos)}</b><span>críticos</span></div>
        </div>
      </div>

      <div className="rg-barra">
        <div className="rg-periodos" role="group" aria-label="Período">
          {PERIODOS.map((p) => <button key={p.v} className={dias === p.v ? 'ativo' : ''} onClick={() => setDias(p.v)}>{p.l}</button>)}
        </div>
        <div className="rg-accoes">
          {ATALHOS.map((a) => <Link key={a.to} to={a.to} className="btn"><a.icon className="size-4" /> {a.label}</Link>)}
          <button className="btn" onClick={() => void carregar()} disabled={aCarregar} aria-label="Actualizar"><RefreshCw className={`size-4 ${aCarregar ? 'animate-spin' : ''}`} /></button>
          <button className="btn" onClick={exportar}><Download className="size-4" /> CSV</button>
          <button className="btn btn-primary" onClick={() => window.print()}><Printer className="size-4" /> Imprimir / PDF</button>
        </div>
      </div>

      <div className="rg-inds" style={{ opacity: d.dias === dias ? 1 : 0.55 }}>
        <Indicador rotulo="Operações" valor={n0(num('operacoes'))} atual={num('operacoes')} antes={num('operacoes_ant')} bom="neutro" nota={`${n0(num('concluidas'))} concluídas`} faisca={d.serie.map((s) => s.operacoes)} cor={AZUL} />
        <Indicador rotulo="Volume declarado" valor={compacto(num('litros'))} unidade="L" atual={num('litros')} antes={num('litros_ant')} bom="neutro" faisca={d.serie.map((s) => s.litros)} cor={AZUL} />
        <Indicador rotulo="Alertas gerados" valor={n0(num('alertas'))} atual={num('alertas')} antes={num('alertas_ant')} bom="desce" faisca={d.serie.map((s) => s.alertas)} cor={LARANJA} />
        <Indicador rotulo="Fiscalizações" valor={n0(num('fiscalizacoes'))} atual={num('fiscalizacoes')} antes={num('fiscalizacoes_ant')} bom="sobe" faisca={d.serie.map((s) => s.fiscalizacoes)} cor={VERDEAGUA} />
      </div>

      <div className="rg-grelha">
        <Cartao className="c8" titulo={`Operações ${porUnidade}`} sub="Total registado e quantas geraram pelo menos um alerta" direita={<Legenda itens={[{ nome: 'Operações', cor: AZUL }, { nome: 'Com alerta', cor: LARANJA }]} />}>
          {num('operacoes') === 0 ? <Vazio /> : <Linhas rotulos={rotulos} series={[{ nome: 'Operações', cor: AZUL, valores: d.serie.map((s) => s.operacoes) }, { nome: 'Com alerta', cor: LARANJA, valores: d.serie.map((s) => s.com_alerta) }]} />}
        </Cartao>

        <Cartao className="c4" titulo="Conformidade" sub="Operações sem risco elevado ou crítico">
          {conf === null ? <Vazio /> : (
            <>
              <Anel centro={`${conf.toLocaleString('pt-PT')} %`} legendaCentro="conformes"
                partes={RISCOS.filter((r) => d.risco[r.k]).map((r) => ({ nome: r.l, cor: r.cor, valor: d.risco[r.k], nota: `${n0(d.risco[r.k])} de ${n0(totalRisco)}` }))} />
              {nulo('conformidade_ant') !== null && <p className="rg-nota">Período anterior: {nulo('conformidade_ant')!.toLocaleString('pt-PT')} %</p>}
            </>
          )}
        </Cartao>

        <Cartao className="c4" titulo="Volume por combustível" sub="Litros declarados">
          {d.combustivel.length === 0 ? <Vazio /> : <Anel centro={compacto(num('litros'))} legendaCentro="litros"
            partes={d.combustivel.map((c) => ({ nome: c.nome, valor: c.litros, cor: corComb(c.nome), nota: `${compacto(c.litros)} L · ${c.operacoes} op.` }))} />}
        </Cartao>

        <Cartao className="c4" titulo="Alertas por tipo" sub="Sete mais frequentes" direita={<Link to="/alertas" className="rg-link">Ver alertas</Link>}>
          {d.alertas_tipo.length === 0 ? <Vazio texto="Sem alertas neste período." /> : <Barras cor={LARANJA} itens={d.alertas_tipo.map((a) => ({ nome: bonito(a.nome), valor: a.valor }))} />}
        </Cartao>

        <Cartao className="c4" titulo="Principais rotas" sub="Por volume declarado">
          {d.rotas.length === 0 ? <Vazio /> : <Barras cor={AZUL} formato={(v) => `${compacto(v)} L`} itens={d.rotas.map((r) => ({ nome: r.nome, valor: r.litros, nota: `${r.operacoes} op.` }))} />}
        </Cartao>

        <Cartao className="c6" titulo="Fiscalizações por posto" sub="Resultado das fiscalizações do período">
          {d.postos.length === 0 ? <Vazio texto="Sem fiscalizações neste período." /> : <Empilhadas
            chaves={[{ nome: 'Aprovada', cor: OK }, { nome: 'Com observações', cor: AVISO }, { nome: 'Outro resultado', cor: CINZA }, { nome: 'Retida', cor: PERIGO }]}
            linhas={d.postos.map((p) => ({ nome: p.nome, total: p.total, valores: [p.aprovada, p.observacoes, p.outras, p.retida] }))} />}
        </Cartao>

        <Cartao className="c6" titulo="Quando surgem os alertas" sub="Dia da semana e hora (Luanda)">
          {d.calor.length === 0 ? <Vazio texto="Sem alertas neste período." /> : <Calor celulas={d.calor} />}
        </Cartao>

        <Cartao className="c12" titulo="Desempenho por transportadora" sub="Um alerta é um indício para verificação, não uma acusação"
          direita={<select className="rg-ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as typeof ordem)} aria-label="Ordenar por">
            <option value="operacoes">Mais operações</option><option value="litros">Mais volume</option><option value="alertas">Mais alertas</option><option value="conformidade">Menor conformidade</option>
          </select>}>
          <div className="rg-rolar">
            <table>
              <thead><tr><th>Transportadora</th><th className="n">Viaturas</th><th className="n">Operações</th><th className="n">Litros</th><th className="n">Alertas</th><th className="n">Com risco</th><th>Conformidade</th></tr></thead>
              <tbody>
                {empresas.length === 0 && <tr><td colSpan={7} className="rg-vazio">Ainda não há transportadoras.</td></tr>}
                {empresas.map((t) => (
                  <tr key={t.id}>
                    <td><b>{t.nome}</b>{t.licenca !== 'valida' && <span className="badge badge-warn">{t.licenca === 'suspensa' ? 'Suspensa' : 'Licença a expirar'}</span>}</td>
                    <td className="n">{n0(t.viaturas)}</td><td className="n">{n0(t.operacoes)}</td><td className="n">{n0(t.litros)}</td><td className="n">{n0(t.alertas)}</td><td className="n">{n0(t.com_risco)}</td>
                    <td>{t.conformidade === null ? <span className="rg-nota">sem operações</span> : (
                      <div className="rg-medidor"><div><div style={{ width: `${t.conformidade}%`, background: t.conformidade >= 85 ? OK : t.conformidade >= 70 ? AVISO : PERIGO }} /></div><em>{t.conformidade.toLocaleString('pt-PT')} %</em></div>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>

        <Cartao className="c8" titulo="Alertas abertos mais recentes" direita={<Link to="/alertas" className="rg-link">Ver todos</Link>}>
          {d.recentes.length === 0 ? <Vazio texto="Sem alertas abertos." /> : (
            <ul className="rg-lista">
              {d.recentes.map((a) => {
                const r = RISCOS.find((x) => x.k === a.risco)
                return <li key={a.id}><i style={{ background: r?.cor }} /><div><b>{a.titulo}</b><span>{a.matricula} · {new Date(a.criado_em).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div><em>{r?.l}</em></li>
              })}
            </ul>
          )}
        </Cartao>

        <Cartao className="c4" titulo="Entregas" sub="Diferença estimada entre saída e destino">
          {num('entregas_medidas') === 0 ? <Vazio texto="Sem entregas medidas neste período." /> : (
            <div className="rg-entregas">
              <b>{n0(num('diferenca_litros'))}<small>L</small></b>
              <span>em {n0(num('entregas_medidas'))} entregas medidas</span>
              <p>Valor calculado a partir do peso. Serve para orientar verificações e não prova desvio de combustível.</p>
            </div>
          )}
        </Cartao>
      </div>
    </div>
  )
}