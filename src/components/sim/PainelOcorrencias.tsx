import { useState } from 'react'
import clsx from 'clsx'
import { ChevronDown, Shuffle, X } from 'lucide-react'
import Section from '@/components/ui/Section'
import type { Config, ParamOc, Simulador, Snap, TipoOcorrencia } from '@/lib/simulacao/motor'

type Sev = 'moderado' | 'elevado' | 'critico'
type Campo = 'comp' | 'litros' | 'minutos' | 'km'

interface Def {
  tipo: TipoOcorrencia
  nome: string
  sev: Sev
  mov?: boolean
  campos: Campo[]
  base: Partial<ParamOc>
  mede: string
  regra: string
}

const SEV: Record<Sev, { txt: string; cor: string }> = {
  moderado: { txt: 'Moderado', cor: 'bg-amber-600' },
  elevado: { txt: 'Elevado', cor: 'bg-orange-600' },
  critico: { txt: 'Crítico', cor: 'bg-red-700' },
}
const NIVEIS = ['Ligeira', 'Moderada', 'Grave']
const MULT = [0.5, 1, 2.5]
const ROTULO: Record<Campo, string> = { comp: 'Compartimento', litros: 'Volume (L)', minutos: 'Duração (min)', km: 'Distância da rota (km)' }

const grupos = (c: Config): { titulo: string; itens: Def[] }[] => [
  {
    titulo: 'Rota e condução',
    itens: [
      { tipo: 'desvio', nome: 'Desvio de rota', sev: 'elevado', mov: true, campos: ['km', 'minutos'], base: { km: 6, minutos: 25 },
        mede: 'O GNSS afasta-se do trajeto declarado de forma contínua.', regra: `Alerta quando a distância à rota excede ${c.desvioKm} km.` },
      { tipo: 'paragem', nome: 'Paragem fora de ponto', sev: 'moderado', mov: true, campos: ['minutos'], base: { minutos: 25 },
        mede: 'Velocidade nula com GNSS fixo, fora de um ponto autorizado.', regra: `Alerta após ${c.paragemMin} min parado fora de local autorizado.` },
      { tipo: 'frenagem', nome: 'Travagem brusca', sev: 'moderado', mov: true, campos: [], base: {},
        mede: 'O sensor inercial regista uma desaceleração longitudinal forte.', regra: `Alerta quando a desaceleração excede ${c.travagemG} g.` },
      { tipo: 'tombamento', nome: 'Tombamento', sev: 'critico', mov: true, campos: ['minutos'], base: { minutos: 15 },
        mede: 'A viatura fica inclinada de forma sustentada.', regra: `Alerta crítico acima de ${c.inclinacaoGraus}° de inclinação.` },
    ],
  },
  {
    titulo: 'Carga e volume',
    itens: [
      { tipo: 'queda', nome: 'Retirada de combustível', sev: 'critico', campos: ['comp', 'litros'], base: { comp: 1, litros: 400 },
        mede: 'A sonda de nível do compartimento desce a cerca de 3 L/s.', regra: `Alerta quando a diferença ao volume declarado excede ${c.tolVolPct}%.` },
      { tipo: 'aumento', nome: 'Acréscimo de combustível', sev: 'elevado', campos: ['comp', 'litros'], base: { comp: 1, litros: 400 },
        mede: 'A sonda de nível sobe sem enchimento autorizado.', regra: `Alerta quando a diferença ao volume declarado excede ${c.tolVolPct}%.` },
      { tipo: 'tampa', nome: 'Abertura de tampa', sev: 'elevado', campos: ['comp', 'minutos'], base: { comp: 1, minutos: 15 },
        mede: 'O sensor da tampa do compartimento passa a aberto.', regra: 'Alerta de abertura, com compartimento, hora e posição.' },
      { tipo: 'valvula', nome: 'Abertura da válvula', sev: 'elevado', campos: ['minutos'], base: { minutos: 10 },
        mede: 'O sensor da válvula de descarga passa a aberto.', regra: 'Alerta de válvula aberta fora do destino.' },
      { tipo: 'gas', nome: 'Vapores de combustível', sev: 'critico', campos: ['minutos'], base: { minutos: 10 },
        mede: 'O sensor de gás sobe acima do nível normal da cabine.', regra: `Alerta quando acima de ${c.gasLel}% do limite inferior de explosividade.` },
    ],
  },
  {
    titulo: 'Integridade e fraude',
    itens: [
      { tipo: 'selo', nome: 'Selo QR rasgado', sev: 'critico', campos: ['comp'], base: { comp: 1 },
        mede: 'O selo é rasgado fisicamente. O equipamento não o deteta.', regra: 'Só é detetado pelo fiscal, na leitura do QR no posto.' },
    ],
  },
  {
    titulo: 'Equipamento e comunicações',
    itens: [
      { tipo: 'comunicacao', nome: 'Perda de comunicação', sev: 'elevado', campos: ['minutos'], base: { minutos: 10 },
        mede: 'A rede 4G deixa de estar disponível; os dados ficam em fila no equipamento.', regra: `Alerta após ${c.semComMin} min sem comunicação; os dados seguem quando a rede volta.` },
      { tipo: 'gps', nome: 'Interferência GPS', sev: 'elevado', campos: ['minutos'], base: { minutos: 10 },
        mede: 'O sinal GNSS degrada-se ou perde-se.', regra: 'Alerta de perda de sinal GNSS.' },
      { tipo: 'energia', nome: 'Corte de energia', sev: 'elevado', campos: ['minutos'], base: { minutos: 15 },
        mede: 'A alimentação externa é cortada; o equipamento passa à bateria interna.', regra: 'Alerta de corte de alimentação externa.' },
      { tipo: 'vibracao', nome: 'Vibração anormal', sev: 'moderado', campos: ['minutos'], base: { minutos: 10 },
        mede: 'O sensor inercial regista vibração acima do normal.', regra: 'Alerta de vibração anormal.' },
    ],
  },
]

const calc = (d: Def, nivel: number): ParamOc => {
  const m = MULT[nivel] ?? 1
  const b = d.base
  return {
    comp: b.comp ?? 1,
    litros: Math.round(((b.litros ?? 300) * m) / 10) * 10,
    minutos: Math.max(1, Math.round((b.minutos ?? 10) * m)),
    km: Math.max(1, Math.round((b.km ?? 5) * m)),
  }
}
const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const campoCls = 'mt-1 block w-full rounded-md border border-line bg-elevated px-2.5 py-1.5 text-[13px]'

interface Props {
  simRef: { current: Simulador | null }
  snap: Snap | null
  cfg: Config
  ativa: boolean
}

export default function PainelOcorrencias({ simRef, snap, cfg, ativa }: Props) {
  const [aberto, setAberto] = useState<TipoOcorrencia | null>(null)
  const [nivel, setNivel] = useState(1)
  const [p, setP] = useState<ParamOc>({ comp: 1, litros: 400, minutos: 20, km: 5 })
  const [ultima, setUltima] = useState('')
  const gs = grupos(cfg)
  const todas = gs.flatMap((g) => g.itens)
  const emMovimento = (snap?.v ?? 0) > 1
  const motivo = (d: Def) => (!ativa ? 'Disponível durante a operação' : d.mov && !emMovimento ? 'Requer a viatura em movimento' : '')
  const ativas = ativa ? simRef.current?.detalheAtivas() ?? [] : []

  const abrir = (d: Def) => {
    if (aberto === d.tipo) { setAberto(null); return }
    setAberto(d.tipo)
    setP(calc(d, nivel))
  }
  const mudarNivel = (d: Def, n: number) => { setNivel(n); setP(calc(d, n)) }
  const aplicar = (d: Def, par: ParamOc) => {
    simRef.current?.injetar(d.tipo, par)
    const det = d.campos.map((c) => (c === 'comp' ? `compartimento ${par.comp}` : c === 'litros' ? `${par.litros} L` : c === 'km' ? `${par.km} km` : `${par.minutos} min`))
    setUltima(`${d.nome}${det.length ? ' · ' + det.join(' · ') : ''}`)
  }
  const sugerir = () => {
    const ok = todas.filter((d) => !motivo(d))
    if (!ok.length) return
    const d = ok[Math.floor(Math.random() * ok.length)]!
    const n = Math.floor(Math.random() * 3)
    const par = calc(d, n)
    par.comp = 1 + Math.floor(Math.random() * Math.max(1, cfg.ncomp))
    aplicar(d, par)
  }

  return (
    <div className="space-y-4">
      <Section title="Em curso" subtitle="Ocorrências ativas agora; cada uma termina sozinha ou à sua ordem">
        {ativas.length === 0 ? (
          <p className="text-[13px] text-muted">Operação sem ocorrências. O equipamento mede valores normais.</p>
        ) : (
          <ul className="divide-y divide-line">
            {ativas.map((a) => (
              <li key={a.chave} className="flex items-center gap-3 py-2">
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-orange-600" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-medium">{a.nome}</div>
                  {a.info && <div className="truncate text-xs text-muted">{a.info}</div>}
                </div>
                <span className="font-mono text-xs tabular-nums text-muted">{mmss(a.resta)}</span>
                <button type="button" title="Terminar esta ocorrência" className="rounded-md p-1 text-muted hover:bg-black/5" onClick={() => simRef.current?.terminarUma(a.chave)}>
                  <X size={15} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn text-xs" disabled={!ativa} onClick={sugerir}>
            <Shuffle size={13} className="mr-1.5 inline" />Ocorrência plausível
          </button>
          <button type="button" className="btn text-xs" disabled={!ativa || ativas.length === 0} onClick={() => simRef.current?.terminarOcorrencias()}>Terminar todas</button>
          {snap?.aguarda && <button type="button" className="btn btn-primary text-xs" onClick={() => simRef.current?.autorizar()}>Fiscal autoriza a continuação</button>}
        </div>
        {ultima && <p className="mt-2 text-xs text-muted">Última aplicada: {ultima}</p>}
      </Section>

      {gs.map((g) => (
        <Section key={g.titulo} title={g.titulo} bodyClassName="p-0">
          <ul className="divide-y divide-line">
            {g.itens.map((d) => {
              const bloq = motivo(d)
              const est = aberto === d.tipo
              return (
                <li key={d.tipo}>
                  <button type="button" onClick={() => abrir(d)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-black/[0.03]">
                    <span className={clsx('h-6 w-1 shrink-0 rounded-full', SEV[d.sev].cor)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium">{d.nome}</span>
                      <span className="block truncate text-xs text-muted">{bloq || d.mede}</span>
                    </span>
                    <span className="text-[11px] uppercase tracking-wide text-muted">{SEV[d.sev].txt}</span>
                    <ChevronDown size={15} className={clsx('shrink-0 text-muted transition-transform', est && 'rotate-180')} />
                  </button>
                  {est && (
                    <div className="space-y-3 border-t border-line bg-black/[0.02] px-5 py-4">
                      <dl className="grid gap-2 text-xs sm:grid-cols-2">
                        <div><dt className="text-muted">O que o equipamento mede</dt><dd className="mt-0.5">{d.mede}</dd></div>
                        <div><dt className="text-muted">Reação esperada da plataforma</dt><dd className="mt-0.5">{d.regra}</dd></div>
                      </dl>
                      {d.campos.length > 0 && (
                        <>
                          <div>
                            <span className="text-xs text-muted">Intensidade</span>
                            <div className="mt-1 inline-flex overflow-hidden rounded-md border border-line">
                              {NIVEIS.map((n, i) => (
                                <button key={n} type="button" onClick={() => mudarNivel(d, i)}
                                  className={clsx('px-3 py-1 text-xs', nivel === i ? 'bg-slate-800 text-white' : 'bg-elevated text-muted hover:text-slate-900')}>{n}</button>
                              ))}
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            {d.campos.map((c) => (
                              <label key={c} className="block">
                                <span className="text-xs text-muted">{ROTULO[c]}</span>
                                {c === 'comp' ? (
                                  <select className={campoCls} value={p.comp} onChange={(e) => setP((o) => ({ ...o, comp: Number(e.target.value) }))}>
                                    {Array.from({ length: cfg.ncomp }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                                  </select>
                                ) : (
                                  <input className={campoCls} inputMode="decimal" value={p[c]}
                                    onChange={(e) => { const n = Number(e.target.value.replace(',', '.')); setP((o) => ({ ...o, [c]: Number.isFinite(n) ? n : 0 })) }} />
                                )}
                              </label>
                            ))}
                          </div>
                        </>
                      )}
                      <button type="button" className="btn btn-primary text-xs" disabled={!!bloq} onClick={() => aplicar(d, p)}>Aplicar ocorrência</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Section>
      ))}
    </div>
  )
}