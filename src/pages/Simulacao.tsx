import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { Maximize2, Minimize2, Pause, Play, RotateCcw } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Section from '@/components/ui/Section'
import MapaSim, { type ModoClique } from '@/components/sim/MapaSim'
import HardwareSim from '@/components/sim/HardwareSim'
import GraficosSim from '@/components/sim/GraficosSim'
import PainelOcorrencias from '@/components/sim/PainelOcorrencias'
import BarraOcorrencias from '@/components/sim/BarraOcorrencias'
import AutorizacaoPosto from '@/components/sim/AutorizacaoPosto'
import EscolhaPonto, { type LocalReg, type Ponto } from '@/components/sim/EscolhaPonto'
import type { Camara } from '@/components/sim/Cena3D'
import {
  CENARIOS, CONFIG_BASE, PRODUTOS, Simulador, em, linhaReta, prepararRota, projetar, rarefazer, visDe, visInicial,
  type Amost, type Config, type LatLng, type Snap, type Vis,
} from '@/lib/simulacao/motor'
import { viaturas, motoristas } from '@/data/cadastros'
import type { Rota } from '@/lib/simulacao/motor'
import { supabase } from '@/lib/supabase'

// Estrada ilustrativa do 3D: curva suave e fixa, independente da rota real.
const ESTRADA_ILUS: Rota = (() => {
  const pts: LatLng[] = []
  for (let i = 0; i <= 80; i++) {
    const x = i * 25
    const y = 140 * Math.sin(x / 320) + 60 * Math.sin(x / 130 + 1)
    pts.push([y / 110574, x / 111320])
  }
  return prepararRota(pts)
})()

const Cena3D = lazy(() => import('@/components/sim/Cena3D'))

type Vista = 'mapa' | '3d' | 'duplo'
type Aba = 'operacao' | 'hardware' | 'ocorrencias' | 'registo'

const campo = 'mt-1 block w-full rounded-lg border border-line bg-elevated px-3 py-2 text-[13px]'
const FASES: Record<string, string> = {
  pronto: 'Pronto', carregamento: 'Carregamento no terminal', transito: 'Em trânsito', posto: 'Fiscalização no posto',
  retida: 'No posto: aguarda autorização', descarga: 'Descarga no destino', concluida: 'Concluída',
}
const EXEMPLOS: { nome: string; o: Ponto; d: Ponto }[] = [
  { nome: 'Luanda → Catete', o: { nome: 'Luanda', lat: -8.8383, lng: 13.2344 }, d: { nome: 'Catete', lat: -9.1, lng: 13.7 } },
  { nome: 'Luanda → Caxito', o: { nome: 'Luanda', lat: -8.8383, lng: 13.2344 }, d: { nome: 'Caxito', lat: -8.5786, lng: 13.6644 } },
]

const num = (s: string, d = 0) => { const n = Number(s.replace(',', '.')); return Number.isFinite(n) ? n : d }
const p2 = (n: number) => String(n).padStart(2, '0')
const fmtDur = (s: number) => `${p2(Math.floor(s / 3600))}:${p2(Math.floor((s % 3600) / 60))}:${p2(Math.floor(s % 60))}`
const fmtHora = (h: number) => `${p2(Math.floor(h))}:${p2(Math.floor((h % 1) * 60))}`
const f0 = (x: number) => Math.round(x).toLocaleString('pt-PT')
const f1 = (x: number) => x.toFixed(1).replace('.', ',')
const uniformes = (n: number) => Array.from({ length: n }, (_, i) => (i + 1) / (n + 1))

function Campo({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-xs text-muted">{label}</span>{children}</label>
}

export default function Simulacao() {
  const caixa = useRef<HTMLDivElement>(null)
  const simRef = useRef<Simulador | null>(null)
  const visRef = useRef<Vis>(visInicial(CONFIG_BASE.ncomp, CONFIG_BASE.horaPartida))
  const snapRef = useRef<Snap | null>(null)
  const posRef = useRef<LatLng | null>(null)
  const lentoRef = useRef(0)
  const ocRef = useRef<string[]>([])
  const visCenaRef = useRef<Vis>(visInicial(CONFIG_BASE.ncomp, CONFIG_BASE.horaPartida))
  const kRef = useRef(1)
  const velRef = useRef(60)
  const pausaRef = useRef(false)

  const [cfg, setCfg] = useState<Config>(CONFIG_BASE)
  const [origem, setOrigem] = useState<Ponto | null>(null)
  const [destino, setDestino] = useState<Ponto | null>(null)
  const [rota, setRota] = useState<LatLng[] | null>(null)
  const [fonteRota, setFonteRota] = useState<'estrada' | 'reta'>('estrada')
  const [calc, setCalc] = useState(false)
  const [nPostos, setNPostos] = useState(2)
  const [postosF, setPostosF] = useState<number[]>(uniformes(2))
  const [modo, setModo] = useState<ModoClique>('nenhum')
  const [locais, setLocais] = useState<LocalReg[]>([])
  const [vista, setVista] = useState<Vista>('duplo')
  const [camara, setCamara] = useState<Camara>('seguir')
  const [seguirMapa, setSeguirMapa] = useState(true)
  const [aba, setAba] = useState<Aba>('operacao')
  const [iniciada, setIniciada] = useState(false)
  const [pausado, setPausado] = useState(false)
  const [vel, setVel] = useState(60)
  const [snap, setSnap] = useState<Snap | null>(null)
  const [graf, setGraf] = useState<Amost[]>([])
  const [relatorio, setRelatorio] = useState(false)
  const [fs, setFs] = useState(false)


  const prod = PRODUTOS.find((p) => p.nome === cfg.produto) ?? PRODUTOS[0]!
  const rotaPrep = useMemo(() => (rota && rota.length > 1 ? prepararRota(rota) : null), [rota])
  const origemLL = useMemo<LatLng | null>(() => (origem ? [origem.lat, origem.lng] : null), [origem])
  const destinoLL = useMemo<LatLng | null>(() => (destino ? [destino.lat, destino.lng] : null), [destino])
  const postosPos = useMemo(
    () => (rotaPrep ? postosF.map((f) => { const a = em(rotaPrep, f * rotaPrep.total); return { lat: a.lat, lng: a.lng } }) : []),
    [rotaPrep, postosF],
  )
  const postosD = useMemo(() => (rotaPrep ? postosF.map((f) => f * rotaPrep.total) : []), [rotaPrep, postosF])
  // 3D: estrada ilustrativa curta (cerca de 2 km). O camião avança na mesma proporção do percurso real.
  kRef.current = rotaPrep ? ESTRADA_ILUS.total / rotaPrep.total : 1
  const rotaCena = ESTRADA_ILUS
  const postosDCena = useMemo(() => postosF.map((f) => f * ESTRADA_ILUS.total), [postosF])
  useEffect(() => {
    if (!rotaPrep || iniciada) return
    const v = Math.max(1, Math.min(3000, Math.round(rotaPrep.total / (cfg.velMedia / 3.6) / 120)))
    setVel(v)
    velRef.current = v
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rotaPrep, cfg.velMedia])

  // locais registados
  useEffect(() => {
    let vivo = true
    void supabase.from('locais').select('id, nome, lat, lng').eq('aprovacao', 'aprovado').order('id').then(({ data }) => {
      if (vivo) setLocais((data ?? []) as LocalReg[])
    })
    return () => { vivo = false }
  }, [])

  // rota por estrada (OSRM) com recurso a linha reta
  useEffect(() => {
    if (!origem || !destino) { setRota(null); return }
    const ac = new AbortController()
    setCalc(true)
    const u = `https://router.project-osrm.org/route/v1/driving/${origem.lng},${origem.lat};${destino.lng},${destino.lat}?overview=full&geometries=geojson`
    fetch(u, { signal: ac.signal })
      .then((r) => r.json())
      .then((j: { routes?: { geometry: { coordinates: [number, number][] } }[] }) => {
        const rt = j.routes?.[0]
        if (!rt) throw new Error('sem rota')
        setRota(rarefazer(rt.geometry.coordinates.map(([lng, lat]): LatLng => [lat, lng]), 8))
        setFonteRota('estrada')
      })
      .catch(() => {
        if (ac.signal.aborted) return
        setRota(linhaReta([origem.lat, origem.lng], [destino.lat, destino.lng], 200))
        setFonteRota('reta')
      })
      .finally(() => { if (!ac.signal.aborted) setCalc(false) })
    return () => ac.abort()
  }, [origem, destino])

  useEffect(() => {
    if (!iniciada) { visRef.current = visInicial(cfg.ncomp, cfg.horaPartida); visCenaRef.current = visRef.current }
  }, [iniciada, cfg.ncomp, cfg.horaPartida])

  // motor: avanca a cada fotograma; a interface atualiza 4 vezes por segundo
  useEffect(() => {
    let raf = 0
    let ult = performance.now()
    const loop = (agora: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min((agora - ult) / 1000, 0.05)
      ult = agora
      const s = simRef.current
      if (s && !pausaRef.current) { s.avancar(Math.min(dt * (s.fase === 'retida' ? 5 : Date.now() < lentoRef.current ? Math.min(velRef.current, 15) : s.fase === 'carregamento' ? Math.max(velRef.current, 120) : (s.fase === 'posto' || s.fase === 'descarga') ? Math.max(velRef.current, 60) : velRef.current), 600)); const vv = visDe(s); visRef.current = vv; if ((vv.oc ?? []).some((k) => !ocRef.current.includes(k))) lentoRef.current = Date.now() + 8000; ocRef.current = vv.oc ?? []; visCenaRef.current = { ...vv, d: vv.d * kRef.current, off: Math.max(-30, Math.min(30, vv.off * kRef.current)), ax: vv.ax * 0.3 }; posRef.current = s.pos }
    }
    raf = requestAnimationFrame(loop)
    const t1 = window.setInterval(() => {
      const s = simRef.current
      if (!s) return
      const sn = s.snap()
      snapRef.current = sn
      setSnap(sn)
    }, 400)
    const t2 = window.setInterval(() => { const s = simRef.current; if (s) setGraf(s.hist.slice()) }, 2500)
    return () => { cancelAnimationFrame(raf); window.clearInterval(t1); window.clearInterval(t2) }
  }, [])

  useEffect(() => { if (snap?.resumo) setRelatorio(true) }, [snap?.resumo])

  useEffect(() => {
    const f = () => setFs(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  const ecraInteiro = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void caixa.current?.requestFullscreen()
  }

  const aoClicar = (lat: number, lng: number) => {
    if (iniciada) return
    if (modo === 'origem') { setOrigem({ nome: 'Ponto marcado no mapa', lat, lng }); setModo('nenhum') }
    else if (modo === 'destino') { setDestino({ nome: 'Ponto marcado no mapa', lat, lng }); setModo('nenhum') }
    else if (modo === 'posto' && rotaPrep) {
      const p = projetar(rotaPrep, lat, lng)
      const f = Math.max(0.03, Math.min(0.97, p.d / rotaPrep.total))
      setPostosF((ps) => (ps.some((x) => Math.abs(x - f) < 0.02) ? ps : [...ps, f].sort((a, b) => a - b)))
    }
  }

  const iniciar = () => {
    if (!rotaPrep || !origem || !destino || rotaPrep.total < 500) return
    const c: Config = { ...cfg, postos: postosF }
    const s = new Simulador(c, rotaPrep)
    s.iniciar()
    simRef.current = s
    visRef.current = visDe(s)
    const sn = s.snap()
    snapRef.current = sn
    setSnap(sn)
    setGraf([])
    pausaRef.current = false
    setPausado(false)
    setModo('nenhum')
    setIniciada(true)
    setRelatorio(false)
    setAba('hardware')
  }

  const reiniciar = () => {
    simRef.current = null
    snapRef.current = null
    setSnap(null)
    setGraf([])
    pausaRef.current = false
    setPausado(false)
    setIniciada(false)
    setRelatorio(false)
    setAba('operacao')
  }

  const carregarLimites = async () => {
    const { data } = await supabase.from('parametros').select('chave, valor')
    const m: Record<string, number> = {}
    for (const r of (data ?? []) as { chave: string; valor: number }[]) m[r.chave] = Number(r.valor)
    setCfg((c) => ({
      ...c,
      desvioKm: m.desvio_km ?? c.desvioKm, travagemG: m.limite_travagem_g ?? c.travagemG,
      inclinacaoGraus: m.limite_inclinacao_graus ?? c.inclinacaoGraus, paragemMin: m.paragem_max_min ?? c.paragemMin,
      gasLel: m.limite_gas_lel ?? c.gasLel,
    }))
  }

  const exportarCsv = () => {
    if (!snap) return
    const esc = (x: string) => `"${x.replace(/"/g, '""')}"`
    const linhas = ['hora_simulada;decorrido;tipo;nivel;titulo;detalhe']
    for (const e of snap.eventos) {
      linhas.push([fmtHora(cfg.horaPartida + e.t / 3600), fmtDur(e.t), e.tipo, e.nivel ?? '', esc(e.titulo), esc(e.detalhe)].join(';'))
    }
    const blob = new Blob(['\ufeff' + linhas.join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `simulacao-${cfg.matricula}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const ativa = iniciada && snap !== null && snap.fase !== 'concluida' && snap.fase !== 'pronto'
  const pr = snap && snap.total > 0 ? (snap.d / snap.total) * 100 : 0
  const alturaCena = fs ? 'h-[calc(100vh-230px)]' : 'h-[580px]'

  const mapaEl = (
    <MapaSim rota={rota} origem={origemLL} destino={destinoLL} postos={postosPos} modo={modo} onClick={aoClicar} snapRef={snapRef} posRef={posRef} seguir={seguirMapa && iniciada} />
  )
  const cenaEl = rotaPrep ? (
    <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-sm text-white/70">A carregar o 3D…</div>}>
      <Cena3D rota={rotaCena ?? rotaPrep} visRef={visCenaRef} ncomp={cfg.ncomp} onu={prod.onu} perigo={prod.perigo} postosD={postosDCena} camara={camara} />
    </Suspense>
  ) : (
    <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-white/70">Defina a origem e o destino para ver a viatura e o percurso em 3D.</div>
  )

  const cfgBloq = iniciada
  const setN = (k: keyof Config, v: number) => setCfg((c) => ({ ...c, [k]: v }))
  const hhmm = `${p2(Math.floor(cfg.horaPartida))}:${p2(Math.floor((cfg.horaPartida % 1) * 60))}`

  return (
    <div ref={caixa} className={clsx('bg-canvas', fs && 'h-screen overflow-auto p-4')}>
      <PageHeader
        title="Simulação operacional"
        subtitle="Operação simulada com o equipamento a medir e a plataforma a gerar os alertas. Os dados são simulados: não são gravados e não afetam as operações reais."
      />

      <div className="card mb-4 flex flex-wrap items-center gap-2 p-3">
        {!iniciada ? (
          <button type="button" className="btn btn-primary" disabled={!rotaPrep || calc} onClick={iniciar}><Play className="size-4" /> Iniciar operação</button>
        ) : (
          <>
            <button type="button" className="btn" disabled={snap?.fase === 'concluida'} onClick={() => { pausaRef.current = !pausaRef.current; setPausado(pausaRef.current) }}>
              {pausado ? <Play className="size-4" /> : <Pause className="size-4" />} {pausado ? 'Retomar' : 'Pausar'}
            </button>
            <button type="button" className="btn" onClick={reiniciar}><RotateCcw className="size-4" /> Nova simulação</button>
          </>
        )}
        <label className="flex items-center gap-1.5 text-xs text-muted">Velocidade
          <select className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-[13px] text-ink" value={vel} onChange={(e) => { const v = Number(e.target.value); setVel(v); velRef.current = v }}>
            {Array.from(new Set([1, 10, 30, 60, 120, 300, 600, 1200, 3000, vel])).sort((a, b) => a - b).map((x) => <option key={x} value={x}>{x}×</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">Ver a operação em
          <select className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-[13px] text-ink" value="" disabled={!rotaPrep}
            onChange={(e) => {
              const alvo = Number(e.target.value)
              if (!alvo || !rotaPrep) return
              const tViagem = rotaPrep.total / (cfg.velMedia / 3.6)
              const v = Math.max(1, Math.min(3000, Math.round(tViagem / alvo)))
              setVel(v); velRef.current = v
            }}>
            <option value="">escolher…</option>
            <option value={30}>30 s</option><option value={60}>1 min</option><option value={120}>2 min</option><option value={300}>5 min</option>
          </select>
        </label>
        {snap?.fase === 'carregamento' && <button type="button" className="btn btn-primary" onClick={() => simRef.current?.partirJa()}>Partir já</button>}
        <label className="flex items-center gap-1.5 text-xs text-muted">Vista
          <select className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-[13px] text-ink" value={vista} onChange={(e) => setVista(e.target.value as Vista)}>
            <option value="duplo">Mapa e 3D</option><option value="mapa">Só mapa</option><option value="3d">Só 3D</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">Câmara 3D
          <select className="rounded-lg border border-line bg-elevated px-2 py-1.5 text-[13px] text-ink" value={camara} onChange={(e) => setCamara(e.target.value as Camara)}>
            <option value="seguir">Seguir</option><option value="lateral">Lateral</option><option value="aerea">Aérea</option><option value="livre">Livre</option>
          </select>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={seguirMapa} onChange={(e) => setSeguirMapa(e.target.checked)} /> Mapa segue a viatura
        </label>
        <div className="ml-auto flex items-center gap-3">
          {snap && <span className="font-mono text-xs text-muted">{fmtHora(snap.hora)} · {fmtDur(snap.t)}</span>}
          <button type="button" className="btn" onClick={ecraInteiro}>{fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />} {fs ? 'Sair' : 'Ecrã inteiro'}</button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-4">
          <div className={clsx('relative isolate overflow-hidden rounded-lg border border-line bg-[#0e1a26]', alturaCena)}>
            <div className={clsx('grid h-full w-full gap-px', vista === 'duplo' ? 'md:grid-cols-2' : 'grid-cols-1')}>
              {vista !== '3d' && <div className="relative h-full min-h-0">{mapaEl}</div>}
              {vista !== 'mapa' && <div className="relative h-full min-h-0">{cenaEl}</div>}
            </div>

            <div className="pointer-events-none absolute left-3 top-3 z-[1100] rounded bg-black/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
              Ambiente demonstrativo · dados simulados
            </div>
            <BarraOcorrencias simRef={simRef} snap={snap} ativa={ativa} />
            <AutorizacaoPosto snap={snap} onAutorizar={() => simRef.current?.autorizar()} />
            {snap && (
              <div className="pointer-events-none absolute right-3 top-3 z-[1100] rounded bg-black/65 px-3 py-2 text-right text-white">
                <div className="text-[11px] text-white/70">{FASES[snap.fase]}</div>
                <div className="text-[22px] font-semibold leading-tight tnum">{f0(snap.v * 3.6)} <span className="text-xs font-normal">km/h</span></div>
                <div className="text-[11px] tnum text-white/70">{snap.alertas.length} alerta(s)</div>
              </div>
            )}
            {modo !== 'nenhum' && !iniciada && (
              <div className="absolute left-1/2 top-3 z-[1100] -translate-x-1/2 rounded bg-brand px-3 py-1 text-xs font-semibold text-white">
                {modo === 'posto' ? 'Clique na rota para pôr um posto' : `Clique no mapa para marcar ${modo === 'origem' ? 'a origem' : 'o destino'}`}
              </div>
            )}
            {snap && (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[1100] rounded bg-black/65 px-3 py-2 text-white">
                <div className="relative h-1.5 rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${pr}%` }} />
                  {postosF.map((f, i) => <span key={i} className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${f * 100}%` }} />)}
                </div>
                <div className="mt-1 flex justify-between text-[11px] tnum text-white/80">
                  <span>{f1(snap.d / 1000)} km de {f1(snap.total / 1000)} km</span>
                  <span>{snap.ocorrencias.length ? snap.ocorrencias.join(' · ') : 'Sem ocorrências ativas'}</span>
                </div>
              </div>
            )}

            {relatorio && snap?.resumo && (
              <div className="absolute inset-0 z-[1200] grid place-items-center bg-black/60 p-4">
                <div className="card max-h-full w-full max-w-lg overflow-auto p-5">
                  <h2 className="text-[16px] font-semibold">Relatório da operação simulada</h2>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    <div><div className="text-lg font-semibold tnum">{fmtDur(snap.resumo.durS)}</div><div className="text-[11px] text-muted">Duração</div></div>
                    <div><div className="text-lg font-semibold tnum">{f1(snap.resumo.km)} km</div><div className="text-[11px] text-muted">Percurso</div></div>
                    <div><div className="text-lg font-semibold tnum">{snap.resumo.alertas}</div><div className="text-[11px] text-muted">Alertas ({snap.resumo.criticos} crít.)</div></div>
                  </div>
                  <div className="mt-4 rounded-lg border border-line p-3 text-[13px]">
                    <div className="flex justify-between"><span className="text-muted">Declarado</span><b className="tnum">{f0(snap.resumo.declTot)} L</b></div>
                    <div className="flex justify-between"><span className="text-muted">Entregue (a 15 °C)</span><b className="tnum">{f0(snap.resumo.entregue)} L</b></div>
                    <div className="flex justify-between"><span className="text-muted">Diferença</span><b className={clsx('tnum', Math.abs(snap.resumo.difPct) > cfg.tolVolPct && 'text-danger')}>{snap.resumo.difPct >= 0 ? '+' : ''}{f1(snap.resumo.difPct)} %</b></div>
                    <div className="flex justify-between"><span className="text-muted">Peso saída / chegada</span><b className="tnum">{f0(snap.resumo.pesoSaida)} / {f0(snap.resumo.pesoChegada)} kg</b></div>
                  </div>
                  {snap.resumo.postos.length > 0 && (
                    <ul className="mt-3 text-[12.5px]">{snap.resumo.postos.map((p, i) => <li key={i} className="border-t border-line/70 py-1">{p}</li>)}</ul>
                  )}
                  <p className="mt-3 text-xs text-muted">As anomalias são indícios para verificação fiscal, nunca uma classificação automática de desvio de combustível.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-primary" onClick={exportarCsv}>Exportar CSV</button>
                    <button type="button" className="btn" onClick={reiniciar}>Nova simulação</button>
                    <button type="button" className="btn" onClick={() => setRelatorio(false)}>Fechar</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {iniciada && (
            <Section title="Gráficos" subtitle="O que o equipamento mediu ao longo da viagem">
              <GraficosSim hist={graf} ncomp={cfg.ncomp} cfg={cfg} />
            </Section>
          )}
        </div>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {([['operacao', 'Operação'], ['hardware', 'Hardware'], ['ocorrencias', 'Ocorrências'], ['registo', 'Registo']] as [Aba, string][]).map(([k, l]) => (
              <button key={k} type="button" className={aba === k ? 'btn btn-primary !py-1.5 text-xs' : 'btn !py-1.5 text-xs'} onClick={() => setAba(k)}>{l}</button>
            ))}
          </div>

          {aba === 'operacao' && (
            <div className="space-y-4">
              <Section title="Itinerário" subtitle={cfgBloq ? 'Bloqueado durante a simulação' : 'Origem e destino'}>
                <div className="space-y-3">
                  <EscolhaPonto titulo="Origem" ponto={origem} onChange={setOrigem} marcando={modo === 'origem'} onMarcar={() => setModo(modo === 'origem' ? 'nenhum' : 'origem')} locais={locais} desativado={cfgBloq} />
                  <EscolhaPonto titulo="Destino" ponto={destino} onChange={setDestino} marcando={modo === 'destino'} onMarcar={() => setModo(modo === 'destino' ? 'nenhum' : 'destino')} locais={locais} desativado={cfgBloq} />
                  {!cfgBloq && (
                    <div className="flex flex-wrap gap-2">
                      {EXEMPLOS.map((x) => <button key={x.nome} type="button" className="btn !py-1.5 text-xs" onClick={() => { setOrigem(x.o); setDestino(x.d) }}>Exemplo: {x.nome}</button>)}
                    </div>
                  )}
                  <div className="text-xs text-muted">
                    {calc ? 'A calcular a rota…' : rotaPrep
                      ? `${f1(rotaPrep.total / 1000)} km · ${fonteRota === 'estrada' ? 'por estrada (OSRM)' : 'linha reta (serviço de rotas indisponível)'} · cerca de ${fmtDur((rotaPrep.total / (cfg.velMedia / 3.6)))}`
                      : 'Defina a origem e o destino.'}
                    {rotaPrep && rotaPrep.total < 500 && <span className="text-danger"> Distância demasiado curta para simular.</span>}
                  </div>
                </div>
              </Section>

              <Section title="Postos de controlo" subtitle="Onde o fiscal verifica a viatura">
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Número de postos">
                    <select className={campo} disabled={cfgBloq} value={nPostos} onChange={(e) => { const n = Number(e.target.value); setNPostos(n); setPostosF(uniformes(n)) }}>
                      {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </Campo>
                  <div className="flex items-end gap-2">
                    <button type="button" className={modo === 'posto' ? 'btn btn-primary w-full text-xs' : 'btn w-full text-xs'} disabled={cfgBloq || !rotaPrep} onClick={() => setModo(modo === 'posto' ? 'nenhum' : 'posto')}>Pôr no mapa</button>
                  </div>
                </div>
                <div className="mt-2 text-xs text-muted">
                  {postosF.length === 0 ? 'Sem postos.' : postosF.map((f, i) => `P${i + 1}: km ${f1((rotaPrep ? f * rotaPrep.total : 0) / 1000)}`).join(' · ')}
                </div>
                {!cfgBloq && postosF.length > 0 && <button type="button" className="btn mt-2 !py-1.5 text-xs" onClick={() => { setPostosF([]); setNPostos(0) }}>Limpar postos</button>}
              </Section>

              <Section title="Operação" subtitle="Dados da viatura e da carga">
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Matrícula"><input className={campo} list="sim-mat" disabled={cfgBloq} value={cfg.matricula} onChange={(e) => setCfg((c) => ({ ...c, matricula: e.target.value.toUpperCase() }))} /></Campo>
                  <Campo label="Motorista"><input className={campo} list="sim-mot" disabled={cfgBloq} value={cfg.motorista} onChange={(e) => setCfg((c) => ({ ...c, motorista: e.target.value }))} /></Campo>
                  <datalist id="sim-mat">{viaturas.map((v) => <option key={v.matricula} value={v.matricula} />)}</datalist>
                  <datalist id="sim-mot">{motoristas.map((m) => <option key={m.id} value={m.nome} />)}</datalist>
                  <Campo label="Produto">
                    <select className={campo} disabled={cfgBloq} value={cfg.produto} onChange={(e) => setCfg((c) => ({ ...c, produto: e.target.value }))}>
                      {PRODUTOS.map((p) => <option key={p.nome} value={p.nome}>{p.nome} (ONU {p.onu})</option>)}
                    </select>
                  </Campo>
                  <Campo label="Quantidade (L)"><input className={campo} inputMode="numeric" disabled={cfgBloq} value={cfg.totalL} onChange={(e) => setN('totalL', Math.max(1000, num(e.target.value, 1000)))} /></Campo>
                  <Campo label="Compartimentos">
                    <select className={campo} disabled={cfgBloq} value={cfg.ncomp} onChange={(e) => setN('ncomp', Number(e.target.value))}>
                      {[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </Campo>
                  <Campo label="Velocidade média (km/h)"><input className={campo} inputMode="numeric" disabled={cfgBloq} value={cfg.velMedia} onChange={(e) => setN('velMedia', Math.max(20, Math.min(100, num(e.target.value, 65))))} /></Campo>
                  <Campo label="Hora de partida">
                    <input type="time" className={campo} disabled={cfgBloq} value={hhmm} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); setN('horaPartida', (h ?? 0) + (m ?? 0) / 60) }} />
                  </Campo>
                  <Campo label="Cenário">
                    <select className={campo} disabled={cfgBloq} value={cfg.cenario} onChange={(e) => setCfg((c) => ({ ...c, cenario: e.target.value }))}>
                      {Object.entries(CENARIOS).map(([k, v]) => <option key={k} value={k}>{v.nome}</option>)}
                    </select>
                  </Campo>
                </div>
              </Section>

              <Section title="Limites de alerta" subtitle="Os mesmos que a plataforma aplica">
                <div className="grid grid-cols-2 gap-3">
                  <Campo label="Desvio da rota (km)"><input className={campo} disabled={cfgBloq} value={cfg.desvioKm} onChange={(e) => setN('desvioKm', num(e.target.value, 3))} /></Campo>
                  <Campo label="Tolerância do volume (%)"><input className={campo} disabled={cfgBloq} value={cfg.tolVolPct} onChange={(e) => setN('tolVolPct', num(e.target.value, 3))} /></Campo>
                  <Campo label="Travagem brusca (g)"><input className={campo} disabled={cfgBloq} value={cfg.travagemG} onChange={(e) => setN('travagemG', num(e.target.value, 0.45))} /></Campo>
                  <Campo label="Inclinação (°)"><input className={campo} disabled={cfgBloq} value={cfg.inclinacaoGraus} onChange={(e) => setN('inclinacaoGraus', num(e.target.value, 35))} /></Campo>
                  <Campo label="Paragem não prevista (min)"><input className={campo} disabled={cfgBloq} value={cfg.paragemMin} onChange={(e) => setN('paragemMin', num(e.target.value, 15))} /></Campo>
                  <Campo label="Vapores (% LEL)"><input className={campo} disabled={cfgBloq} value={cfg.gasLel} onChange={(e) => setN('gasLel', num(e.target.value, 10))} /></Campo>
                </div>
                {!cfgBloq && <button type="button" className="btn mt-3 !py-1.5 text-xs" onClick={() => void carregarLimites()}>Usar limites da plataforma</button>}
              </Section>
            </div>
          )}

          {aba === 'hardware' && <HardwareSim snap={snap} cfg={cfg} />}

          {aba === 'ocorrencias' && <PainelOcorrencias simRef={simRef} snap={snap} cfg={cfg} ativa={ativa} />}

          {aba === 'registo' && (
            <div className="space-y-4">
              <Section title={`Alertas (${snap?.alertas.length ?? 0})`} bodyClassName="p-0">
                {(!snap || snap.alertas.length === 0) && <div className="px-5 py-6 text-center text-[13px] text-muted">Sem alertas.</div>}
                <ul>
                  {snap && [...snap.alertas].reverse().map((a) => (
                    <li key={a.id} className="border-t border-line/70 px-4 py-2.5 first:border-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-semibold">{a.titulo}</span>
                        <span className={clsx('badge', a.nivel === 'critico' ? 'badge-danger' : a.nivel === 'elevado' ? 'badge-warn' : 'badge-neutral')}>{a.nivel}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-muted">{a.detalhe}</div>
                      <div className="mt-1 font-mono text-[11px] text-muted">{fmtHora(cfg.horaPartida + a.t / 3600)}</div>
                    </li>
                  ))}
                </ul>
              </Section>
              <Section title="Cronologia" bodyClassName="p-0">
                {(!snap || snap.eventos.length === 0) && <div className="px-5 py-6 text-center text-[13px] text-muted">Sem eventos.</div>}
                <ul className="max-h-[480px] overflow-auto">
                  {snap && [...snap.eventos].reverse().slice(0, 120).map((e) => (
                    <li key={e.id} className="border-t border-line/70 px-4 py-2 text-[12.5px] first:border-0">
                      <span className="font-mono text-muted">{fmtHora(cfg.horaPartida + e.t / 3600)}</span>{' '}
                      <span className={clsx('font-medium', e.tipo === 'alerta' ? 'text-danger' : e.tipo === 'ok' ? 'text-ok' : e.tipo === 'registo' ? 'text-warn' : '')}>{e.titulo}</span>
                      {e.detalhe && <div className="text-xs text-muted">{e.detalhe}</div>}
                    </li>
                  ))}
                </ul>
              </Section>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}