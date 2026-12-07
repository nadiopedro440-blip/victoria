import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Bell, BellOff, Crosshair, Lock, LogOut, Maximize2, Minimize2, Pause, Play, Radar, Search, ShieldCheck } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import '@/sala.css'

type Par = [number, number]
interface Hw { rede: string | null; rssi: number | null; bateria: number | null; satelites: number | null; gnss_ok: boolean | null; em: string }
interface Op {
  id: string; matricula: string; transportadora: string | null; motorista: string | null; origem: string; destino: string
  estado: string; risco: string; progresso: number; litros: number | null; combustivel: string | null; iniciada_em: string | null
  hw_segundos: number | null; dispositivo: string | null
  pos: { lat: number; lng: number; vel: number | null; simulado: boolean; em: string } | null
  rasto: Par[]; vels: number[]; hw: Hw | null; temp: number | null; nivel: number | null; alertas: number
}
interface Al { id: string; tipo: string; titulo: string; detalhe: string | null; matricula: string | null; operacao_id: string | null; risco: string; estado: string; criado_em: string }
interface Ev { operacao_id: string | null; tipo: string; detalhe: string | null; simulado: boolean; criado_em: string }
interface Posto { codigo: string; nome: string; lat: number; lng: number; estado: string; hoje: number }
interface Painel { gerado_em: string; expira_em: string | null; operacoes: Op[]; alertas: Al[]; eventos: Ev[]; postos: Posto[]; concluidas_hoje: number }
interface Rota { operacao_id: string; trajeto: Par[] | null; origem: { nome: string; lat: number; lng: number } | null; destino: { nome: string; lat: number; lng: number } | null }
interface Pt { lat: number; lng: number; vel: number | null; em: string }

const COR: Record<string, string> = { baixo: '#22c55e', moderado: '#eab308', elevado: '#f97316', critico: '#ef4444' }
const NOME_RISCO: Record<string, string> = { baixo: 'Baixo', moderado: 'Moderado', elevado: 'Elevado', critico: 'Crítico' }
const NOME_ESTADO: Record<string, string> = {
  autorizada: 'Autorizada', em_transito: 'Em trânsito', em_fiscalizacao: 'Em fiscalização', retida: 'Retida',
  com_anomalia: 'Com anomalia', em_descarga: 'No destino', concluida: 'Concluída',
}
const BASES: Record<string, { nome: string; url: string; sub?: string }> = {
  escuro: { nome: 'Escuro', url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', sub: 'abcd' },
  satelite: { nome: 'Satélite', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
  claro: { nome: 'Claro', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' },
}
const fmtHora = (s: string) => new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(new Date(s))
const semSinal = (o: Op) => o.hw_segundos === null || o.hw_segundos >= 900
const hwTexto = (s: number | null) => (s === null ? 'nunca comunicou' : s >= 900 ? `sem sinal há ${Math.round(s / 60)} min` : s < 60 ? 'online' : `há ${Math.round(s / 60)} min`)
const idade = (s: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(s).getTime()) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h` }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c)

function Faisca({ v, cor }: { v: number[]; cor: string }) {
  if (v.length < 2) return <div className="sl-vazio-peq">Sem histórico de velocidade</div>
  const max = Math.max(...v, 60)
  const pts = v.map((x, i) => `${(i / (v.length - 1)) * 100},${38 - (x / max) * 34}`).join(' ')
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="sl-faisca" aria-label="Velocidade recente">
      <polygon points={`0,40 ${pts} 100,40`} fill={cor} opacity="0.14" />
      <polyline points={pts} fill="none" stroke={cor} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  )
}

function Barra({ rotulo, valor, texto, cor }: { rotulo: string; valor: number | null; texto: string; cor: string }) {
  return (
    <div className="sl-barra">
      <div><span>{rotulo}</span><b>{texto}</b></div>
      <div className="sl-trilho"><div style={{ width: `${Math.max(0, Math.min(100, valor ?? 0))}%`, background: cor }} /></div>
    </div>
  )
}

export default function SalaControlo() {
  const [fase, setFase] = useState<'a_ver' | 'codigo' | 'aberta'>('a_ver')
  const [d, setD] = useState<Painel | null>(null)
  const [rotas, setRotas] = useState<Record<string, Rota>>({})
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [aEntrar, setAEntrar] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [aba, setAba] = useState<'frota' | 'alertas' | 'veiculo'>('frota')
  const [filtro, setFiltro] = useState('todos')
  const [busca, setBusca] = useState('')
  const [base, setBase] = useState<'escuro' | 'satelite' | 'claro'>('escuro')
  const [camadas, setCamadas] = useState({ postos: true, rotas: true, rastos: true, etiquetas: true })
  const [seguir, setSeguir] = useState(false)
  const [som, setSom] = useState(false)
  const [ecra, setEcra] = useState(false)
  const [relogio, setRelogio] = useState(new Date())
  const [aviso, setAviso] = useState<Al | null>(null)
  const [rep, setRep] = useState<{ pts: Pt[]; i: number; a: boolean } | null>(null)

  const raiz = useRef<HTMLDivElement>(null)
  const elMapa = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null)
  const grupos = useRef<{ base?: L.TileLayer; postos: L.LayerGroup; rotas: L.LayerGroup; rastos: L.LayerGroup; replay: L.LayerGroup } | null>(null)
  const marcas = useRef<Map<string, L.Marker>>(new Map())
  const ajustado = useRef(false)
  const vistos = useRef<Set<string> | null>(null)
  const idsRotas = useRef('')

  useEffect(() => {
    let vivo = true
    void supabase.rpc('sala_estado').then(({ data }) => { if (vivo) setFase((data as { ativa?: boolean } | null)?.ativa ? 'aberta' : 'codigo') })
    return () => { vivo = false }
  }, [])
  useEffect(() => { const t = window.setInterval(() => setRelogio(new Date()), 1000); return () => window.clearInterval(t) }, [])
  useEffect(() => {
    const f = () => setEcra(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', f)
    return () => document.removeEventListener('fullscreenchange', f)
  }, [])

  const bip = useCallback(() => {
    try {
      const C = window.AudioContext
      const ctx = new C()
      const o = ctx.createOscillator(); const g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.06
      o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.25)
      window.setTimeout(() => void ctx.close(), 400)
    } catch { /* sem áudio */ }
  }, [])

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('sala_painel')
    if (error) { setFase('codigo'); setD(null); setErro('A sessão da sala terminou. Introduza o código outra vez.'); return }
    const p = data as Painel
    setD(p)
    const ids = p.operacoes.map((o) => o.id).sort().join(',')
    if (ids !== idsRotas.current) {
      idsRotas.current = ids
      const r = await supabase.rpc('sala_rotas')
      if (!r.error) setRotas(Object.fromEntries((r.data as Rota[]).map((x) => [x.operacao_id, x])))
    }
  }, [])

  useEffect(() => {
    if (fase !== 'aberta') return
    void carregar()
    const t = window.setInterval(() => void carregar(), 4000)
    return () => window.clearInterval(t)
  }, [fase, carregar])

  // alertas novos: faixa de aviso e som
  useEffect(() => {
    if (!d) return
    const ids = new Set(d.alertas.map((a) => a.id))
    if (vistos.current) {
      const novo = d.alertas.find((a) => !vistos.current!.has(a.id) && (a.risco === 'critico' || a.risco === 'elevado'))
      if (novo) { setAviso(novo); if (som) bip(); window.setTimeout(() => setAviso((x) => (x?.id === novo.id ? null : x)), 12000) }
    }
    vistos.current = ids
  }, [d, som, bip])

  const entrar = async () => {
    if (!codigo.trim()) { setErro('Introduza o código de acesso.'); return }
    setAEntrar(true); setErro('')
    const r = await supabase.rpc('sala_entrar', { p_codigo: codigo })
    setAEntrar(false)
    const x = r.data as { ok?: boolean; erro?: string } | null
    if (r.error || !x?.ok) { setErro(r.error?.message ?? x?.erro ?? 'Código incorreto.'); return }
    setCodigo(''); vistos.current = null; setFase('aberta')
  }
  const sair = async () => {
    await supabase.rpc('sala_sair')
    if (document.fullscreenElement) void document.exitFullscreen()
    setFase('codigo'); setD(null)
  }
  const alternarEcra = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void raiz.current?.requestFullscreen() }

  const ops = d?.operacoes ?? []
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return ops.filter((o) => (filtro === 'todos' || (filtro === 'semsinal' ? semSinal(o) : o.risco === filtro)) &&
      (!q || `${o.matricula} ${o.transportadora ?? ''} ${o.motorista ?? ''} ${o.destino}`.toLowerCase().includes(q)))
  }, [ops, filtro, busca])
  const atual = ops.find((o) => o.id === sel) ?? null
  const resumo = useMemo(() => {
    const c = (r: string) => ops.filter((o) => o.risco === r).length
    const movendo = ops.filter((o) => (o.pos?.vel ?? 0) > 3)
    return {
      ativas: ops.length, transito: ops.filter((o) => o.estado === 'em_transito').length, retidas: ops.filter((o) => o.estado === 'retida').length,
      criticos: c('critico'), elevados: c('elevado'), sinal: ops.filter(semSinal).length,
      vel: movendo.length ? Math.round(movendo.reduce((s, o) => s + (o.pos?.vel ?? 0), 0) / movendo.length) : 0,
      litros: ops.reduce((s, o) => s + (o.litros ?? 0), 0),
    }
  }, [ops])

  // ---- mapa ----
  useEffect(() => {
    if (fase !== 'aberta' || !elMapa.current) return
    const m = L.map(elMapa.current, { zoomControl: false, attributionControl: true }).setView([-12.0, 15.5], 6)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    grupos.current = { postos: L.layerGroup().addTo(m), rotas: L.layerGroup().addTo(m), rastos: L.layerGroup().addTo(m), replay: L.layerGroup().addTo(m) }
    mapa.current = m
    ajustado.current = false
    const marcasAtuais = marcas.current
    return () => { m.remove(); mapa.current = null; grupos.current = null; marcasAtuais.clear() }
  }, [fase])

  useEffect(() => {
    const m = mapa.current; const g = grupos.current
    if (!m || !g) return
    if (g.base) m.removeLayer(g.base)
    const b = BASES[base]
    g.base = L.tileLayer(b.url, { maxZoom: 18, subdomains: b.sub ?? 'abc', attribution: base === 'satelite' ? 'Esri' : '© OpenStreetMap · © CARTO' }).addTo(m)
    g.base.bringToBack()
  }, [base, fase])

  useEffect(() => { const t = window.setTimeout(() => mapa.current?.invalidateSize(), 120); return () => window.clearTimeout(t) }, [ecra, aba, fase])

  useEffect(() => {
    const m = mapa.current; const g = grupos.current
    if (!m || !g || !d) return
    const visiveis = new Set(lista.map((o) => o.id))
    // veiculos
    for (const [id, mk] of marcas.current) if (!ops.some((o) => o.id === id) || !visiveis.has(id)) { m.removeLayer(mk); marcas.current.delete(id) }
    for (const o of lista) {
      if (!o.pos) continue
      const cor = COR[o.risco] ?? COR.baixo
      const html = `<div class="sl-pino${sel === o.id ? ' sel' : ''}${semSinal(o) ? ' mudo' : ''}" style="--c:${cor}"><i></i>${camadas.etiquetas ? `<b>${esc(o.matricula)}</b>` : ''}</div>`
      const icone = L.divIcon({ html, className: 'sl-pino-caixa', iconSize: [0, 0] })
      let mk = marcas.current.get(o.id)
      if (!mk) {
        mk = L.marker([o.pos.lat, o.pos.lng], { icon: icone, riseOnHover: true }).addTo(m)
        mk.on('click', () => { setSel(o.id); setAba('veiculo') })
        marcas.current.set(o.id, mk)
      } else { mk.setLatLng([o.pos.lat, o.pos.lng]); mk.setIcon(icone) }
      mk.bindTooltip(`${esc(o.matricula)} · ${o.pos.vel != null ? Math.round(o.pos.vel) + ' km/h' : 'sem velocidade'}`, { direction: 'top', offset: [0, -10] })
      mk.setZIndexOffset(sel === o.id ? 1000 : o.risco === 'critico' ? 500 : 0)
    }
    // rastos
    g.rastos.clearLayers()
    if (camadas.rastos) for (const o of lista) if (o.rasto.length > 1) L.polyline(o.rasto, { color: COR[o.risco] ?? COR.baixo, weight: sel === o.id ? 4 : 2, opacity: sel === o.id ? 0.95 : 0.55 }).addTo(g.rastos)
    // rotas autorizadas
    g.rotas.clearLayers()
    if (camadas.rotas) {
      for (const o of lista) {
        const r = rotas[o.id]
        if (!r?.trajeto || r.trajeto.length < 2) continue
        if (sel && sel !== o.id) continue
        L.polyline(r.trajeto, { color: '#60a5fa', weight: sel === o.id ? 3 : 1.5, opacity: sel === o.id ? 0.9 : 0.4, dashArray: '8 8' }).addTo(g.rotas)
      }
      const r = sel ? rotas[sel] : null
      for (const [x, cor, t] of [[r?.origem, '#22c55e', 'Origem'], [r?.destino, '#f8fafc', 'Destino']] as const) {
        if (x) L.circleMarker([x.lat, x.lng], { radius: 8, color: '#0b1220', weight: 2, fillColor: cor, fillOpacity: 1 }).bindTooltip(`${t} · ${esc(x.nome)}`).addTo(g.rotas)
      }
    }
    // postos
    g.postos.clearLayers()
    if (camadas.postos) for (const p of d.postos) {
      L.circleMarker([p.lat, p.lng], { radius: 7, color: '#0b1220', weight: 2, fillColor: p.estado === 'ativo' ? '#38bdf8' : '#64748b', fillOpacity: 1 })
        .bindTooltip(`Posto · ${esc(p.nome)}${p.estado === 'ativo' ? ` · ${p.hoje} hoje` : ' · indisponível'}`).addTo(g.postos)
    }
    // enquadrar uma vez
    if (!ajustado.current) {
      const pts: Par[] = lista.filter((o) => o.pos).map((o) => [o.pos!.lat, o.pos!.lng])
      if (pts.length) { m.fitBounds(L.latLngBounds(pts), { padding: [60, 60], maxZoom: 11 }); ajustado.current = true }
    }
    if (seguir && atual?.pos && !rep) m.panTo([atual.pos.lat, atual.pos.lng], { animate: true })
  }, [d, lista, ops, rotas, sel, camadas, seguir, atual, rep])

  // ao seleccionar, aproximar
  useEffect(() => {
    const o = ops.find((x) => x.id === sel)
    if (o?.pos && mapa.current) mapa.current.flyTo([o.pos.lat, o.pos.lng], Math.max(mapa.current.getZoom(), 10), { duration: 0.8 })
    setRep(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel])

  // ---- repetir percurso ----
  const iniciarReplay = async () => {
    if (!sel) return
    const { data } = await supabase.rpc('sala_historico', { p_operacao: sel })
    const pts = (data ?? []) as Pt[]
    if (pts.length < 2) { setRep(null); return }
    setRep({ pts, i: 0, a: true })
  }
  useEffect(() => {
    if (!rep?.a) return
    const t = window.setInterval(() => setRep((r) => (r && r.a ? (r.i >= r.pts.length - 1 ? { ...r, a: false } : { ...r, i: r.i + 1 }) : r)), 120)
    return () => window.clearInterval(t)
  }, [rep?.a])
  useEffect(() => {
    const g = grupos.current; const m = mapa.current
    if (!g || !m) return
    g.replay.clearLayers()
    if (!rep) return
    const feito = rep.pts.slice(0, rep.i + 1).map((p): Par => [p.lat, p.lng])
    L.polyline(rep.pts.map((p): Par => [p.lat, p.lng]), { color: '#a78bfa', weight: 2, opacity: 0.4, dashArray: '4 6' }).addTo(g.replay)
    L.polyline(feito, { color: '#a78bfa', weight: 4 }).addTo(g.replay)
    const p = rep.pts[rep.i]
    L.circleMarker([p.lat, p.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#a78bfa', fillOpacity: 1 }).addTo(g.replay)
    if (rep.i === 0) m.fitBounds(L.latLngBounds(rep.pts.map((x): Par => [x.lat, x.lng])), { padding: [60, 60] })
  }, [rep])

  // ---------- ecrãs ----------
  if (fase === 'a_ver') return <div className="sl-cofre" />
  if (fase === 'codigo') {
    return (
      <div className="sl-cofre">
        <section className="sl-cofre-cartao">
          <div className="sl-cofre-icone"><Lock className="size-6" /></div>
          <h2>Sala de controlo</h2>
          <p>Monitorização e rastreamento em tempo real. Acesso restrito e só de leitura. Cada entrada fica registada.</p>
          <input type="password" autoComplete="off" autoFocus value={codigo} placeholder="CÓDIGO DE ACESSO" onChange={(e) => setCodigo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void entrar() }} />
          {erro && <div className="sl-erro">{erro}</div>}
          <button disabled={aEntrar} onClick={() => void entrar()}>{aEntrar ? 'A validar…' : 'Entrar na sala'}</button>
          <small><ShieldCheck className="size-4" /> Os registos de posição são imutáveis</small>
        </section>
      </div>
    )
  }

  const restante = d?.expira_em ? Math.max(0, Math.round((new Date(d.expira_em).getTime() - relogio.getTime()) / 60000)) : null
  const alertasSel = (d?.alertas ?? []).filter((a) => a.operacao_id === sel)
  const eventosSel = (d?.eventos ?? []).filter((e) => e.operacao_id === sel).slice(0, 8)
  const chip = (k: string, rotulo: string, n?: number) => (
    <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{k in COR && <i style={{ background: COR[k] }} />}{rotulo}{n !== undefined && <em>{n}</em>}</button>
  )

  return (
    <div className={`sala ${ecra ? 'ecra' : ''}`} ref={raiz}>
      <header className="sl-topo">
        <div className="sl-marca"><Radar className="size-5" /><div><b>SALA DE CONTROLO</b><span>VICTORIA360 · supervisão nacional</span></div></div>
        <div className="sl-estado"><span className="sl-vivo" />AO VIVO<small>actualiza a cada 4 s</small></div>
        <div className="sl-relogio"><b>{new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' }).format(relogio)}</b>
          <span>{new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Africa/Luanda' }).format(relogio)} · Luanda</span></div>
        <div className="sl-acoes">
          {restante !== null && <span className={`sl-sessao ${restante <= 10 ? 'fim' : ''}`}>Sessão: {restante} min</span>}
          <button title={som ? 'Som de alerta ligado' : 'Ligar som de alerta'} onClick={() => { setSom(!som); if (!som) bip() }}>{som ? <Bell className="size-4" /> : <BellOff className="size-4" />}</button>
          <button title="Ecrã inteiro" onClick={alternarEcra}>{ecra ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</button>
          <button className="sair" onClick={() => void sair()}><LogOut className="size-4" /> Terminar</button>
        </div>
      </header>

      {aviso && (
        <button className={`sl-aviso ${aviso.risco}`} onClick={() => { if (aviso.operacao_id) { setSel(aviso.operacao_id); setAba('veiculo') } setAviso(null) }}>
          <b>{NOME_RISCO[aviso.risco]?.toUpperCase()}</b> {aviso.titulo} · {aviso.matricula ?? ''} <span>{aviso.detalhe}</span>
        </button>
      )}

      <section className="sl-kpis">
        {([
          ['Em curso', resumo.ativas, `${resumo.transito} em trânsito`, ''],
          ['Retidas', resumo.retidas, 'paradas em posto', resumo.retidas ? 'aviso' : ''],
          ['Críticos', resumo.criticos, `${resumo.elevados} elevados`, resumo.criticos ? 'perigo' : ''],
          ['Alertas abertos', d?.alertas.length ?? 0, 'por tratar', (d?.alertas.length ?? 0) ? 'aviso' : ''],
          ['Sem sinal', resumo.sinal, 'hardware', resumo.sinal ? 'aviso' : ''],
          ['Velocidade média', `${resumo.vel}`, 'km/h em movimento', ''],
          ['Volume em rota', `${(resumo.litros / 1000).toLocaleString('pt-PT', { maximumFractionDigits: 0 })} mil`, 'litros declarados', ''],
          ['Concluídas hoje', d?.concluidas_hoje ?? 0, 'entregas', ''],
        ] as const).map(([r, v, n, t]) => <div key={r} className={`sl-kpi ${t}`}><span>{r}</span><b>{v}</b><small>{n}</small></div>)}
      </section>

      <div className="sl-corpo">
        <div className="sl-mapa-caixa">
          <div ref={elMapa} className="sl-mapa" />
          <div className="sl-ferr">
            <div className="sl-grupo">
              {(Object.keys(BASES) as (keyof typeof BASES)[]).map((k) => <button key={k} className={base === k ? 'on' : ''} onClick={() => setBase(k as typeof base)}>{BASES[k].nome}</button>)}
            </div>
            <div className="sl-grupo">
              {([['postos', 'Postos'], ['rotas', 'Rotas'], ['rastos', 'Rastos'], ['etiquetas', 'Matrículas']] as const).map(([k, n]) =>
                <button key={k} className={camadas[k] ? 'on' : ''} onClick={() => setCamadas({ ...camadas, [k]: !camadas[k] })}>{n}</button>)}
            </div>
            <button className="sl-grupo-bt" onClick={() => { ajustado.current = false; setSel(null); setSeguir(false) }}><Crosshair className="size-4" /> Ver tudo</button>
          </div>
          <div className="sl-legenda">{Object.entries(COR).map(([k, c]) => <span key={k}><i style={{ background: c }} />{NOME_RISCO[k]}</span>)}<span><i className="posto" />Posto</span></div>
          {rep && (
            <div className="sl-replay">
              <button onClick={() => setRep(rep.a ? { ...rep, a: false } : { ...rep, i: rep.i >= rep.pts.length - 1 ? 0 : rep.i, a: true })}>{rep.a ? <Pause className="size-4" /> : <Play className="size-4" />}</button>
              <input type="range" min={0} max={rep.pts.length - 1} value={rep.i} onChange={(e) => setRep({ ...rep, i: Number(e.target.value), a: false })} />
              <span>{fmtHora(rep.pts[rep.i].em)}{rep.pts[rep.i].vel != null ? ` · ${Math.round(rep.pts[rep.i].vel!)} km/h` : ''}</span>
              <button onClick={() => setRep(null)}>Fechar</button>
            </div>
          )}
        </div>

        <aside className="sl-lado">
          <nav className="sl-abas">
            <button className={aba === 'frota' ? 'on' : ''} onClick={() => setAba('frota')}>Frota <em>{ops.length}</em></button>
            <button className={aba === 'alertas' ? 'on' : ''} onClick={() => setAba('alertas')}>Alertas <em className={d?.alertas.length ? 'r' : ''}>{d?.alertas.length ?? 0}</em></button>
            <button className={aba === 'veiculo' ? 'on' : ''} onClick={() => setAba('veiculo')} disabled={!atual}>Veículo</button>
          </nav>

          {aba === 'frota' && (
            <>
              <div className="sl-busca"><Search className="size-4" /><input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Matrícula, motorista, transportadora…" /></div>
              <div className="sl-chips">
                {chip('todos', 'Todos', ops.length)}{chip('critico', 'Crítico', resumo.criticos)}{chip('elevado', 'Elevado', resumo.elevados)}
                {chip('moderado', 'Moderado')}{chip('baixo', 'Baixo')}{chip('semsinal', 'Sem sinal', resumo.sinal)}
              </div>
              <ul className="sl-lista">
                {lista.map((o) => (
                  <li key={o.id}>
                    <button className={sel === o.id ? 'on' : ''} onClick={() => { setSel(o.id); setAba('veiculo') }}>
                      <div><i style={{ background: COR[o.risco] }} /><b className="sl-placa">{o.matricula}</b><span className="sl-vel">{o.pos?.vel != null ? `${Math.round(o.pos.vel)} km/h` : '—'}</span></div>
                      <p>{o.transportadora ?? '—'} · {o.motorista ?? '—'}</p>
                      <p>{o.origem} → {o.destino}</p>
                      <div className="sl-prog"><div><div style={{ width: `${o.progresso}%` }} /></div><small>{NOME_ESTADO[o.estado] ?? o.estado}</small></div>
                      <p className={semSinal(o) ? 'aviso' : ''}>Hardware: {hwTexto(o.hw_segundos)}{o.alertas ? ` · ${o.alertas} alerta(s)` : ''}</p>
                    </button>
                  </li>
                ))}
                {lista.length === 0 && <li className="sl-vazio">{ops.length === 0 ? 'Sem operações em curso. Aparecem aqui em tempo real.' : 'Nenhum veículo corresponde ao filtro.'}</li>}
              </ul>
            </>
          )}

          {aba === 'alertas' && (
            <ul className="sl-lista">
              {(d?.alertas ?? []).map((a) => (
                <li key={a.id}>
                  <button onClick={() => { if (a.operacao_id) { setSel(a.operacao_id); setAba('veiculo') } }}>
                    <div><i style={{ background: COR[a.risco] }} /><b>{a.titulo}</b><span className="sl-vel">{idade(a.criado_em)}</span></div>
                    <p>{a.detalhe}</p><p>{a.matricula ?? ''} · {fmtHora(a.criado_em)} · {NOME_RISCO[a.risco]}</p>
                  </button>
                </li>
              ))}
              {(d?.alertas.length ?? 0) === 0 && <li className="sl-vazio">Sem alertas abertos.</li>}
            </ul>
          )}

          {aba === 'veiculo' && atual && (
            <div className="sl-det">
              <div className="sl-det-topo">
                <div><b className="sl-placa grande">{atual.matricula}</b><span className="sl-pill" style={{ ['--c' as string]: COR[atual.risco] }}>{NOME_RISCO[atual.risco]}</span></div>
                <p>{atual.transportadora ?? '—'} · {atual.motorista ?? '—'}</p>
                <p>{atual.origem} → {atual.destino}</p>
              </div>
              <div className="sl-grelha-det">
                <div><span>Velocidade</span><b>{atual.pos?.vel != null ? Math.round(atual.pos.vel) : '—'}<small> km/h</small></b></div>
                <div><span>Estado</span><b className="peq">{NOME_ESTADO[atual.estado] ?? atual.estado}</b></div>
                <div><span>Progresso</span><b>{atual.progresso}<small> %</small></b></div>
                <div><span>Carga</span><b className="peq">{atual.litros ? `${atual.litros.toLocaleString('pt-PT')} L` : '—'}{atual.combustivel ? ` · ${atual.combustivel}` : ''}</b></div>
              </div>
              <div className="sl-bloco"><h4>Velocidade recente</h4><Faisca v={atual.vels} cor={COR[atual.risco]} /></div>
              <div className="sl-bloco">
                <h4>Hardware <small className={semSinal(atual) ? 'aviso' : ''}>{hwTexto(atual.hw_segundos)}</small></h4>
                {atual.hw ? (
                  <>
                    <Barra rotulo="Bateria" valor={atual.hw.bateria} texto={atual.hw.bateria != null ? `${atual.hw.bateria} %` : '—'} cor={(atual.hw.bateria ?? 100) < 25 ? '#ef4444' : '#22c55e'} />
                    <Barra rotulo={`Sinal ${atual.hw.rede ?? ''}`} valor={atual.hw.rssi != null ? Math.max(0, Math.min(100, 2 * (atual.hw.rssi + 100))) : null} texto={atual.hw.rssi != null ? `${atual.hw.rssi} dBm` : '—'} cor="#38bdf8" />
                    <Barra rotulo="GPS" valor={atual.hw.satelites != null ? Math.min(100, atual.hw.satelites * 10) : null} texto={`${atual.hw.satelites ?? '—'} satélites${atual.hw.gnss_ok === false ? ' · sem fixação' : ''}`} cor={atual.hw.gnss_ok === false ? '#ef4444' : '#a78bfa'} />
                  </>
                ) : <div className="sl-vazio-peq">Sem estado reportado pelo dispositivo.</div>}
                {(atual.temp !== null || atual.nivel !== null) && <Barra rotulo="Temperatura / nível" valor={atual.nivel} texto={`${atual.temp !== null ? Math.round(atual.temp) + ' °C' : '—'} · ${atual.nivel !== null ? Math.round(atual.nivel) + ' %' : '—'}`} cor="#f59e0b" />}
              </div>
              <div className="sl-botoes">
                <button className={seguir ? 'on' : ''} onClick={() => setSeguir(!seguir)}><Crosshair className="size-4" /> {seguir ? 'A seguir' : 'Seguir'}</button>
                <button onClick={() => void iniciarReplay()}><Play className="size-4" /> Repetir percurso</button>
                <Link to={`/operacoes/${atual.id}`}>Relatório</Link>
              </div>
              <div className="sl-bloco"><h4>Alertas deste veículo ({alertasSel.length})</h4>
                {alertasSel.length === 0 ? <div className="sl-vazio-peq">Sem alertas abertos.</div> : alertasSel.map((a) => (
                  <div key={a.id} className="sl-linha"><i style={{ background: COR[a.risco] }} /><div><b>{a.titulo}</b><span>{a.detalhe}</span></div><small>{fmtHora(a.criado_em)}</small></div>))}
              </div>
              <div className="sl-bloco"><h4>Últimos eventos</h4>
                {eventosSel.length === 0 ? <div className="sl-vazio-peq">Sem eventos registados.</div> : eventosSel.map((e, i) => (
                  <div key={i} className="sl-linha"><i style={{ background: e.simulado ? '#eab308' : '#22c55e' }} /><div><b>{e.tipo}</b><span>{e.detalhe ?? ''} · {e.simulado ? 'simulado' : 'medido'}</span></div><small>{fmtHora(e.criado_em)}</small></div>))}
              </div>
            </div>
          )}
          {aba === 'veiculo' && !atual && <div className="sl-vazio">Seleccione um veículo na lista ou no mapa.</div>}
        </aside>
      </div>

      <footer className="sl-rodape">
        <ShieldCheck className="size-4" /> Só leitura: a sala não autoriza nem altera operações · posições, eventos e pesagens são registos imutáveis
        <span>{(d?.eventos ?? []).slice(0, 1).map((e) => `Último evento: ${e.tipo} ${e.detalhe ?? ''} (${fmtHora(e.criado_em)})`)}</span>
      </footer>
    </div>
  )
}