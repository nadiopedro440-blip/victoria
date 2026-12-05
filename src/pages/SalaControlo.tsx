import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Crosshair, Lock, LogOut, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import '@/sala.css'

type Par = [number, number]
interface Op {
  id: string; matricula: string; transportadora: string | null; motorista: string | null; origem: string; destino: string
  estado: string; risco: string; progresso: number; hw_segundos: number | null; alertas_abertos: number
  peso_ref_g: number | null; peso_atual_g: number | null; litros: number | null; trajeto: Par[] | null; rasto: Par[] | null
  o: { nome: string; lat: number; lng: number } | null; d: { nome: string; lat: number; lng: number } | null
  pos: { lat: number; lng: number; vel: number | null; simulado: boolean; em: string } | null
}
interface Al { id: number | string; tipo: string; titulo: string; detalhe: string | null; matricula: string | null; operacao_id: string | null; risco: string; estado: string; criado_em: string }
interface Ev { operacao_id: string | null; tipo: string; detalhe: string | null; simulado: boolean; criado_em: string }
interface Posto { codigo: string; nome: string; lat: number; lng: number; estado: string }
interface Dados { gerado_em: string; concluidas_hoje: number; operacoes: Op[]; postos: Posto[]; alertas: Al[]; eventos: Ev[] }

const RANK: Record<string, number> = { baixo: 0, moderado: 1, elevado: 2, critico: 3 }
const ESTADOS: Record<string, string> = { autorizada: 'Aguarda partida', em_transito: 'Em trânsito', em_fiscalizacao: 'Em fiscalização', retida: 'Retida', com_anomalia: 'Com anomalia', em_descarga: 'Em descarga' }
const COR: Record<string, string> = { baixo: '#22c55e', moderado: '#e3a008', elevado: '#f47230', critico: '#ef4444' }
const semSinal = (o: Op) => o.hw_segundos === null || o.hw_segundos >= 900
const hora = (s: string) => new Date(s).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Luanda' })
const ha = (s: string) => { const x = Math.max(0, Math.round((Date.now() - Date.parse(s)) / 1000)); return x < 60 ? `${x} s` : x < 3600 ? `${Math.round(x / 60)} min` : `${Math.round(x / 3600)} h` }
const hw = (s: number | null) => (s === null ? 'nunca comunicou' : s >= 900 ? `sem sinal há ${Math.round(s / 60)} min` : s < 60 ? 'online' : `visto há ${Math.round(s / 60)} min`)

function bip() {
  try {
    const c = new AudioContext(); const o = c.createOscillator(); const g = c.createGain()
    o.connect(g); g.connect(c.destination); o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.08
    o.start(); o.stop(c.currentTime + 0.25); window.setTimeout(() => void c.close(), 500)
  } catch { /* sem som */ }
}

export default function SalaControlo() {
  const [fase, setFase] = useState<'a_ver' | 'codigo' | 'aberta'>('a_ver')
  const [dados, setDados] = useState<Dados | null>(null)
  const [ligado, setLigado] = useState(true)
  const [vista, setVista] = useState<'mapa' | 'grelha' | 'alertas'>('mapa')
  const [sel, setSel] = useState<string | null>(null)
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState('')
  const [a, setA] = useState(false)
  const [agora, setAgora] = useState(() => new Date())
  const [q, setQ] = useState(''); const [fEstado, setFEstado] = useState(''); const [fRisco, setFRisco] = useState('')
  const [soAlerta, setSoAlerta] = useState(false); const [soSinal, setSoSinal] = useState(false)
  const [cam, setCam] = useState({ trajetos: true, rastos: true, postos: true, rotulos: true })
  const [escuro, setEscuro] = useState(true); const [seguir, setSeguir] = useState(false)
  const [som, setSom] = useState(false); const [cheio, setCheio] = useState(false)
  const [pronto, setPronto] = useState(0)
  const raiz = useRef<HTMLDivElement>(null); const ref = useRef<HTMLDivElement>(null)
  const mapa = useRef<L.Map | null>(null); const camada = useRef<L.LayerGroup | null>(null)
  const ajustado = useRef(false); const vistos = useRef<Set<string> | null>(null)

  useEffect(() => { const t = window.setInterval(() => setAgora(new Date()), 1000); return () => window.clearInterval(t) }, [])
  useEffect(() => {
    let vivo = true
    void supabase.rpc('sala_estado').then(({ data }) => { if (vivo) setFase((data as { ativa?: boolean } | null)?.ativa ? 'aberta' : 'codigo') })
    return () => { vivo = false }
  }, [])
  useEffect(() => { const f = () => setCheio(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.rpc('sala_visao')
    if (error) {
      if (/Sessao/i.test(error.message)) { setFase('codigo'); setDados(null); setErro('A sessão da sala terminou. Introduza o código outra vez.') }
      else setLigado(false)
      return
    }
    setLigado(true); setDados(data as Dados)
  }, [])
  useEffect(() => {
    if (fase !== 'aberta') return
    void carregar()
    const t = window.setInterval(() => void carregar(), 5000)
    return () => window.clearInterval(t)
  }, [fase, carregar])

  const entrar = async () => {
    if (!codigo.trim()) { setErro('Introduza o código de acesso.'); return }
    setA(true); setErro('')
    const r = await supabase.rpc('sala_entrar', { p_codigo: codigo })
    setA(false)
    const d = r.data as { ok?: boolean; erro?: string } | null
    if (r.error || !d?.ok) { setErro(r.error?.message ?? d?.erro ?? 'Código incorreto.'); return }
    setCodigo(''); vistos.current = null; setFase('aberta')
  }
  const sair = async () => { await supabase.rpc('sala_sair'); setFase('codigo'); setDados(null) }
  const ecra = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void raiz.current?.requestFullscreen() }

  const ops = dados?.operacoes ?? []
  const alertas = dados?.alertas ?? []
  const filtradas = useMemo(() => {
    const s = q.trim().toLowerCase()
    return ops.filter((o) =>
      (!s || `${o.matricula} ${o.id} ${o.transportadora ?? ''} ${o.motorista ?? ''}`.toLowerCase().includes(s)) &&
      (!fEstado || o.estado === fEstado) && (!fRisco || o.risco === fRisco) &&
      (!soAlerta || o.alertas_abertos > 0) && (!soSinal || semSinal(o)))
      .sort((x, y) => (RANK[y.risco] ?? 0) - (RANK[x.risco] ?? 0) || y.alertas_abertos - x.alertas_abertos)
  }, [ops, q, fEstado, fRisco, soAlerta, soSinal])
  const atual = ops.find((o) => o.id === sel) ?? null
  const criticos = alertas.filter((x) => x.risco === 'critico')

  useEffect(() => {
    if (!dados) return
    const ids = new Set(criticos.map((x) => String(x.id)))
    if (vistos.current && som && [...ids].some((i) => !vistos.current!.has(i))) bip()
    vistos.current = ids
  }, [dados]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (fase !== 'aberta' || vista !== 'mapa' || !ref.current) return
    const m = L.map(ref.current, { zoomControl: false }).setView([-12.5, 17.5], 6)
    L.control.zoom({ position: 'bottomright' }).addTo(m)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m)
    camada.current = L.layerGroup().addTo(m); mapa.current = m; ajustado.current = false
    setPronto((x) => x + 1)
    return () => { m.remove(); mapa.current = null; camada.current = null }
  }, [fase, vista])

  const ajustar = useCallback(() => {
    const m = mapa.current; if (!m) return
    const pts: Par[] = []
    for (const o of filtradas) if (o.pos) pts.push([o.pos.lat, o.pos.lng])
    for (const p of dados?.postos ?? []) pts.push([p.lat, p.lng])
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [50, 50], maxZoom: 13 })
  }, [filtradas, dados])

  useEffect(() => {
    const m = mapa.current; const c = camada.current
    if (!m || !c || !dados) return
    c.clearLayers()
    for (const o of filtradas) {
      const escolhida = o.id === sel
      if (cam.trajetos && o.trajeto && o.trajeto.length > 1 && (escolhida || filtradas.length <= 12))
        L.polyline(o.trajeto, { color: escolhida ? '#94a3b8' : '#475569', weight: escolhida ? 4 : 2, dashArray: '8 8', opacity: escolhida ? 0.95 : 0.6 }).addTo(c)
      if (cam.rastos && o.rasto && o.rasto.length > 1) L.polyline(o.rasto, { color: '#ff6a1f', weight: escolhida ? 5 : 3, opacity: 0.9 }).addTo(c)
      if (o.pos) {
        const el = document.createElement('div'); el.className = 'sala-pin'
        const p = document.createElement('span'); p.className = `p ${o.risco}${escolhida ? ' sel' : ''}${semSinal(o) ? ' mudo' : ''}`
        const b = document.createElement('b'); b.textContent = o.matricula
        el.append(p, b)
        L.marker([o.pos.lat, o.pos.lng], { icon: L.divIcon({ className: '', html: el, iconSize: [0, 0] }), zIndexOffset: escolhida ? 1000 : (RANK[o.risco] ?? 0) * 10 })
          .on('click', () => setSel(o.id)).addTo(c)
      }
    }
    if (cam.postos) for (const p of dados.postos) {
      const el = document.createElement('div'); el.className = 'sala-posto'
      L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: el, iconSize: [0, 0] }) }).bindTooltip(`${p.codigo} · ${p.nome}`).addTo(c)
    }
    if (atual) for (const [x, cor, t] of [[atual.o, '#22c55e', 'Origem'], [atual.d, '#f8fafc', 'Destino']] as const)
      if (x) L.circleMarker([x.lat, x.lng], { radius: 8, color: '#0b1018', weight: 2, fillColor: cor, fillOpacity: 1 }).bindTooltip(`${t} · ${x.nome}`).addTo(c)
    if (!ajustado.current && filtradas.some((o) => o.pos)) { ajustar(); ajustado.current = true }
    if (seguir && atual?.pos) m.panTo([atual.pos.lat, atual.pos.lng])
  }, [dados, filtradas, cam, sel, pronto, seguir]) // eslint-disable-line react-hooks/exhaustive-deps

  if (fase === 'a_ver') return <div className="card" style={{ padding: '2rem' }}>A abrir…</div>

  if (fase === 'codigo') {
    return (
      <div className="sala theme-dark" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '70vh', borderRadius: 14, background: 'linear-gradient(135deg,#0b1018,#16243a)' }}>
        <div style={{ width: '100%', maxWidth: 420, padding: '2rem', borderRadius: 14, background: '#0f1626', border: '1px solid #22324b' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '.7rem' }}><Lock className="size-5" style={{ color: '#ff6a1f' }} /><b style={{ fontSize: 17, color: '#fff' }}>Sala de controlo</b></div>
          <p style={{ marginTop: '.6rem', fontSize: 13, color: '#8b9bb3' }}>Área restrita: posições e movimentos em tempo real. Só de leitura. Cada entrada fica registada.</p>
          <input type="password" autoComplete="off" value={codigo} onChange={(e) => setCodigo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void entrar() }}
            style={{ marginTop: '1.2rem', width: '100%', padding: '.8rem', borderRadius: 10, textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 18, letterSpacing: '.25em', textTransform: 'uppercase', background: '#0b1018', border: '1px solid #2a3b57', color: '#fff' }} />
          {erro && <div style={{ marginTop: '.9rem', padding: '.6rem .8rem', borderRadius: 9, fontSize: 13, background: 'rgba(239,68,68,.15)', color: '#fca5a5', border: '1px solid rgba(239,68,68,.4)' }}>{erro}</div>}
          <button className="btn btn-primary" style={{ width: '100%', marginTop: '1.1rem', padding: '.75rem' }} disabled={a} onClick={() => void entrar()}>Entrar na sala</button>
        </div>
      </div>
    )
  }

  const emTransito = ops.filter((o) => o.estado === 'em_transito').length
  const comAlerta = ops.filter((o) => o.alertas_abertos > 0).length
  const elevados = ops.filter((o) => RANK[o.risco]! >= 2).length
  const semSin = ops.filter(semSinal).length
  const retidas = ops.filter((o) => o.estado === 'retida').length
  const evSel = (dados?.eventos ?? []).filter((e) => e.operacao_id === sel).slice(0, 14)
  const alSel = alertas.filter((x) => x.operacao_id === sel)
  const alt = (k: keyof typeof cam, rotulo: string) => <label><input type="checkbox" checked={cam[k]} onChange={(e) => setCam({ ...cam, [k]: e.target.checked })} /> {rotulo}</label>

  return (
    <div ref={raiz} className="sala theme-dark">
      <div className="sala-barra">
        <h2>Sala de controlo <span className={`sala-vivo ${ligado ? '' : 'off'}`}><i />{ligado ? 'AO VIVO' : 'SEM LIGAÇÃO'}</span></h2>
        <div className="sala-vistas">{(['mapa', 'grelha', 'alertas'] as const).map((v) => <button key={v} className={vista === v ? 'on' : ''} onClick={() => setVista(v)}>{v === 'mapa' ? 'Mapa' : v === 'grelha' ? 'Grelha' : `Alertas (${alertas.length})`}</button>)}</div>
        <div className="sala-ferr">
          <button className={`btn ${som ? 'on' : ''}`} onClick={() => { setSom(!som); if (!som) bip() }} title="Som em alertas críticos">{som ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />} Som</button>
          <button className="btn" onClick={ecra}>{cheio ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />} {cheio ? 'Sair' : 'Ecrã inteiro'}</button>
          <button className="btn" onClick={() => void sair()}><LogOut className="size-4" /> Terminar</button>
          <div className="sala-relogio">{agora.toLocaleTimeString('pt-PT', { hour12: false, timeZone: 'Africa/Luanda' })}<small>{agora.toLocaleDateString('pt-PT', { weekday: 'long', day: '2-digit', month: 'long', timeZone: 'Africa/Luanda' })}</small></div>
        </div>
      </div>

      {!ligado && <div className="sala-banner">Sem ligação à plataforma. A mostrar os últimos dados recebidos às {dados ? hora(dados.gerado_em) : '—'}.</div>}
      {criticos.length > 0 && <div className="sala-banner">{criticos.length} alerta(s) crítico(s) aberto(s): {criticos.slice(0, 3).map((x) => `${x.matricula ?? ''} ${x.titulo}`).join(' · ')}</div>}

      <div className="sala-kpis">
        <div className="sala-kpi info"><b>{ops.length}</b><span>Operações ativas</span></div>
        <div className="sala-kpi ok"><b>{emTransito}</b><span>Em trânsito</span></div>
        <div className="sala-kpi warn"><b>{comAlerta}</b><span>Com alerta</span></div>
        <div className={`sala-kpi ${elevados ? 'mau' : ''}`}><b>{elevados}</b><span>Risco elevado/crítico</span></div>
        <div className={`sala-kpi ${semSin ? 'warn' : ''}`}><b>{semSin}</b><span>Hardware sem sinal</span></div>
        <div className={`sala-kpi ${retidas ? 'mau' : ''}`}><b>{retidas}</b><span>Retidas</span></div>
        <div className="sala-kpi mau"><b>{alertas.length}</b><span>Alertas abertos</span></div>
        <div className="sala-kpi"><b>{dados?.concluidas_hoje ?? 0}</b><span>Concluídas hoje</span></div>
      </div>

      <div className="sala-corpo">
        <aside className="sala-col">
          <header>Viaturas <span style={{ color: '#8b9bb3', fontWeight: 400 }}>{filtradas.length} de {ops.length}</span></header>
          <div className="sala-filtros">
            <input placeholder="Pesquisar matrícula, empresa, motorista…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div style={{ display: 'flex', gap: '.4rem' }}>
              <select value={fEstado} onChange={(e) => setFEstado(e.target.value)}><option value="">Todos os estados</option>{Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              <select value={fRisco} onChange={(e) => setFRisco(e.target.value)}><option value="">Todo o risco</option><option value="critico">Crítico</option><option value="elevado">Elevado</option><option value="moderado">Moderado</option><option value="baixo">Baixo</option></select>
            </div>
            <label><input type="checkbox" checked={soAlerta} onChange={(e) => setSoAlerta(e.target.checked)} /> Só com alerta aberto</label>
            <label><input type="checkbox" checked={soSinal} onChange={(e) => setSoSinal(e.target.checked)} /> Só sem sinal do hardware</label>
          </div>
          <div className="sala-lista">
            {filtradas.length === 0 && <div className="sala-vazio">{ops.length === 0 ? 'Sem operações ativas.' : 'Nenhuma viatura corresponde aos filtros.'}</div>}
            {filtradas.map((o) => (
              <button key={o.id} className={`sala-item ${o.id === sel ? 'sel' : ''}`} onClick={() => { setSel(o.id); setVista('mapa') }}>
                <div className="l1"><span>{o.matricula}</span><span className={`sala-tag ${o.risco}`}>{o.risco}</span></div>
                <div className="l2">{o.transportadora ?? '—'} · {o.motorista ?? '—'}</div>
                <div className="l2">{ESTADOS[o.estado] ?? o.estado}{o.alertas_abertos ? ` · ${o.alertas_abertos} alerta(s)` : ''}{semSinal(o) ? ' · sem sinal' : ''}</div>
                <div className="sala-barra-prog"><div style={{ width: `${Math.min(100, Math.max(0, o.progresso))}%` }} /></div>
              </button>
            ))}
          </div>
        </aside>

        {vista === 'mapa' && (
          <div className={`sala-mapa ${escuro ? 'sala-escuro' : ''} ${cam.rotulos ? '' : 'sala-sem-rotulos'}`}>
            <div ref={ref} />
            <div className="sala-camadas">
              <b>Camadas</b>{alt('trajetos', 'Rotas autorizadas')}{alt('rastos', 'Rastos GPS')}{alt('postos', 'Postos')}{alt('rotulos', 'Matrículas')}
              <b style={{ marginTop: '.3rem' }}>Mapa</b>
              <label><input type="checkbox" checked={escuro} onChange={(e) => setEscuro(e.target.checked)} /> Estilo escuro</label>
              <label><input type="checkbox" checked={seguir} onChange={(e) => setSeguir(e.target.checked)} /> Seguir selecionada</label>
              <button className="btn" style={{ padding: '.3rem .5rem', fontSize: 12, color: '#fff', background: 'rgba(255,255,255,.08)', borderColor: 'rgba(255,255,255,.15)' }} onClick={ajustar}><Crosshair className="size-3.5" /> Ajustar a todas</button>
            </div>
            <div className="sala-leg">{(['baixo', 'moderado', 'elevado', 'critico'] as const).map((r) => <span key={r}><i style={{ background: COR[r] }} />{r}</span>)}<span><i style={{ background: '#3b82f6', borderRadius: 2 }} />posto</span></div>
          </div>
        )}
        {vista === 'grelha' && (
          <div className="sala-col"><header>Todas as viaturas ativas</header>
            <div className="sala-grelha">
              {filtradas.map((o) => (
                <button key={o.id} className="sala-cartao" onClick={() => { setSel(o.id); setVista('mapa') }}>
                  <div className="l1" style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>{o.matricula}</span><span className={`sala-tag ${o.risco}`}>{o.risco}</span></div>
                  <div style={{ fontSize: 12, color: '#8b9bb3', marginTop: '.3rem' }}>{o.transportadora ?? '—'}<br />{o.origem} → {o.destino}</div>
                  <div style={{ fontSize: 12, marginTop: '.5rem' }}>{ESTADOS[o.estado] ?? o.estado} · {hw(o.hw_segundos)}</div>
                  <div className="sala-barra-prog"><div style={{ width: `${Math.min(100, Math.max(0, o.progresso))}%` }} /></div>
                  {o.pos?.vel != null && <div style={{ fontSize: 12, marginTop: '.4rem' }}>{Math.round(o.pos.vel)} km/h</div>}
                </button>
              ))}
              {filtradas.length === 0 && <div className="sala-vazio">Sem viaturas para mostrar.</div>}
            </div>
          </div>
        )}
        {vista === 'alertas' && (
          <div className="sala-col"><header>Alertas abertos <span style={{ color: '#8b9bb3', fontWeight: 400 }}>indícios para verificação, não acusações</span></header>
            <div className="sala-feed">
              {alertas.length === 0 && <div className="sala-vazio">Sem alertas abertos.</div>}
              {alertas.map((x) => (
                <div key={x.id} className="sala-alerta">
                  <i style={{ background: COR[x.risco] ?? '#64748b' }} />
                  <div style={{ flex: 1, minWidth: 0 }}><b>{x.titulo}</b><span>{x.detalhe}</span><span>{x.matricula ?? ''} · {hora(x.criado_em)} · há {ha(x.criado_em)}</span></div>
                  {x.operacao_id && <button className="btn" style={{ alignSelf: 'center', fontSize: 12, padding: '.3rem .6rem', color: '#fff', background: 'rgba(255,255,255,.08)' }} onClick={() => { setSel(x.operacao_id); setVista('mapa') }}>Localizar</button>}
                </div>
              ))}
            </div>
          </div>
        )}

        <aside className="sala-col">
          <header>{atual ? atual.matricula : 'Detalhe'}{atual && <span className={`sala-tag ${atual.risco}`}>{atual.risco}</span>}</header>
          {!atual ? <div className="sala-vazio">Selecione uma viatura na lista ou no mapa para ver o detalhe.</div> : (
            <div className="sala-det">
              <dl>
                <dt>Operação</dt><dd style={{ fontFamily: 'var(--font-mono)' }}>{atual.id}</dd>
                <dt>Estado</dt><dd>{ESTADOS[atual.estado] ?? atual.estado}</dd>
                <dt>Transportadora</dt><dd>{atual.transportadora ?? '—'}</dd>
                <dt>Motorista</dt><dd>{atual.motorista ?? '—'}</dd>
                <dt>Percurso</dt><dd>{atual.origem} → {atual.destino}</dd>
                <dt>Progresso</dt><dd>{Math.round(atual.progresso)} %</dd>
                <dt>Hardware</dt><dd style={{ color: semSinal(atual) ? '#fbbf24' : undefined }}>{hw(atual.hw_segundos)}</dd>
                <dt>Posição</dt><dd>{atual.pos ? `há ${ha(atual.pos.em)}${atual.pos.vel != null ? ` · ${Math.round(atual.pos.vel)} km/h` : ''}` : 'sem posição'}</dd>
                <dt>Carga ref. / medida</dt><dd>{atual.peso_ref_g != null ? `${atual.peso_ref_g} / ${atual.peso_atual_g ?? '—'} g` : '—'}</dd>
              </dl>
              {atual.pos && <p style={{ marginTop: '.5rem', fontSize: 11.5, color: '#8b9bb3' }}>Posição <span className={`sala-sim ${atual.pos.simulado ? '' : 'med'}`}>{atual.pos.simulado ? 'simulado' : 'medido'}</span></p>}
              <h4>Alertas abertos ({alSel.length})</h4>
              {alSel.length === 0 && <div style={{ color: '#8b9bb3', fontSize: 12.5 }}>Sem alertas.</div>}
              {alSel.map((x) => <div key={x.id} className="sala-ev"><b style={{ color: COR[x.risco] }}>{x.titulo}</b><span>{x.detalhe}</span></div>)}
              <h4>Últimos eventos</h4>
              {evSel.length === 0 && <div style={{ color: '#8b9bb3', fontSize: 12.5 }}>Sem eventos.</div>}
              {evSel.map((e, i) => <div key={i} className="sala-ev">{e.tipo}<span className={`sala-sim ${e.simulado ? '' : 'med'}`}>{e.simulado ? 'simulado' : 'medido'}</span><span>{e.detalhe ?? ''} · {hora(e.criado_em)}</span></div>)}
              <Link to={`/operacoes/${atual.id}`} className="btn btn-primary" style={{ marginTop: '1rem', width: '100%', justifyContent: 'center' }}>Abrir relatório da viagem</Link>
            </div>
          )}
        </aside>
      </div>

      <div className="sala-fita">
        <b>ALERTAS</b>
        {alertas.length === 0 ? <span style={{ color: '#8b9bb3' }}>Sem alertas abertos.</span> : (
          <div className="corre">{[...alertas.slice(0, 12), ...alertas.slice(0, 12)].map((x, i) => <span key={i}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: COR[x.risco], marginRight: 6 }} />{x.matricula ?? ''} · {x.titulo}</span>)}</div>
        )}
      </div>
      <p style={{ fontSize: 11.5, color: '#8b9bb3' }}>Só leitura. Os alertas são indícios para verificação e não classificam desvio de combustível. Posições, eventos e pesagens são registos imutáveis.</p>
    </div>
  )
}