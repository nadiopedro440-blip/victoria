// VICTORIA360 · motor da simulação operacional (independente da interface)
export type LatLng = [number, number]
export type Nivel = 'moderado' | 'elevado' | 'critico'
export type Fase = 'pronto' | 'carregamento' | 'transito' | 'posto' | 'retida' | 'descarga' | 'concluida'
export type TipoOcorrencia =
  | 'desvio' | 'paragem' | 'frenagem' | 'tombamento' | 'tampa' | 'valvula' | 'queda'
  | 'aumento' | 'gas' | 'comunicacao' | 'gps' | 'energia' | 'vibracao' | 'selo'

export interface Produto { nome: string; beta: number; dens: number; onu: string; perigo: string }
export const PRODUTOS: Produto[] = [
  { nome: 'Gasóleo', beta: 0.00083, dens: 0.84, onu: '1202', perigo: '30' },
  { nome: 'Gasolina', beta: 0.0011, dens: 0.74, onu: '1203', perigo: '33' },
  { nome: 'Jet A1', beta: 0.00099, dens: 0.8, onu: '1863', perigo: '30' },
  { nome: 'Petróleo iluminante', beta: 0.00099, dens: 0.8, onu: '1223', perigo: '30' },
]

export interface Config {
  matricula: string; motorista: string; produto: string
  totalL: number; ncomp: number; velMedia: number; horaPartida: number
  postos: number[]
  desvioKm: number; tolVolPct: number; travagemG: number; inclinacaoGraus: number
  paragemMin: number; gasLel: number; semComMin: number
  cenario: string
}
export const CONFIG_BASE: Config = {
  matricula: 'LD-12-34-AB', motorista: 'Motorista de demonstração', produto: 'Gasóleo',
  totalL: 30000, ncomp: 5, velMedia: 65, horaPartida: 7.5, postos: [0.33, 0.66],
  desvioKm: 3, tolVolPct: 3, travagemG: 0.45, inclinacaoGraus: 35, paragemMin: 15, gasLel: 10, semComMin: 5,
  cenario: 'manual',
}

export interface ParamOc { comp: number; litros: number; minutos: number; km: number }
export interface PassoCenario { f?: number; apos?: number; tipo: TipoOcorrencia; p?: Partial<ParamOc> }
export const CENARIOS: Record<string, { nome: string; passos: PassoCenario[] }> = {
  manual: { nome: 'Manual: injeto as ocorrências eu mesmo', passos: [] },
  transferencia: {
    nome: 'Transferência suspeita de combustível',
    passos: [
      { f: 0.45, tipo: 'paragem', p: { minutos: 40 } },
      { apos: 240, tipo: 'tampa', p: { comp: 2, minutos: 20 } },
      { apos: 90, tipo: 'queda', p: { comp: 2, litros: 450 } },
    ],
  },
  adulteracao: {
    nome: 'Acréscimo de produto no tanque',
    passos: [
      { f: 0.4, tipo: 'paragem', p: { minutos: 30 } },
      { apos: 200, tipo: 'tampa', p: { comp: 1, minutos: 15 } },
      { apos: 80, tipo: 'aumento', p: { comp: 1, litros: 400 } },
    ],
  },
  desvio: {
    nome: 'Desvio de rota e perda de GPS',
    passos: [
      { f: 0.3, tipo: 'desvio', p: { minutos: 30 } },
      { apos: 900, tipo: 'gps', p: { minutos: 10 } },
    ],
  },
  selo: { nome: 'Selo QR violado (detetado no posto)', passos: [{ f: 0.2, tipo: 'selo', p: { comp: 3 } }] },
  incidente: {
    nome: 'Incidente na estrada',
    passos: [
      { f: 0.3, tipo: 'frenagem' },
      { apos: 400, tipo: 'vibracao', p: { minutos: 10 } },
      { apos: 700, tipo: 'tombamento', p: { minutos: 25 } },
    ],
  },
  comunicacao: {
    nome: 'Falha de comunicação e de energia',
    passos: [
      { f: 0.25, tipo: 'comunicacao', p: { minutos: 18 } },
      { apos: 240, tipo: 'energia', p: { minutos: 10 } },
    ],
  },
}

export interface Evento { id: number; t: number; tipo: 'info' | 'ok' | 'alerta' | 'registo'; nivel?: Nivel | undefined; titulo: string; detalhe: string }
export interface Alerta { id: number; t: number; nivel: Nivel; titulo: string; detalhe: string; lat: number; lng: number }
export interface Amost { t: number; v: number; ax: number; ay: number; tilt: number; gas: number; sinal: number; temp: number; dev: number[] }
export interface Resumo {
  durS: number; km: number; vMed: number; declTot: number; entregue: number; difPct: number
  alertas: number; criticos: number; postos: string[]; pesoSaida: number; pesoChegada: number
}
export interface Snap {
  fase: Fase; t: number; hora: number; d: number; total: number; v: number; off: number
  ax: number; ay: number; tilt: number; vib: number; gas: number; temp: number; tempLida: number
  decl: number[]; lido: number[]; est: number[]; tampa: boolean[]; valv: boolean; selos: string[]
  bat: number; ext: boolean; sinal: number; fila: number; comOk: boolean; gpsOk: boolean; sats: number
  pos: LatLng; rep: LatLng; trilhoRep: LatLng[]
  eventos: Evento[]; alertas: Alerta[]; hist: Amost[]
  postoIdx: number; aguarda: boolean; resumo: Resumo | null; ocorrencias: string[]; pesoSaida: number
}
export interface Vis {
  d: number; off: number; v: number; ax: number; ay: number; tilt: number
  tampa: boolean[]; valv: boolean; hora: number; fase: Fase; postoIdx: number; gas: number
}
export const visInicial = (ncomp: number, hora: number): Vis => ({
  d: 0, off: 0, v: 0, ax: 0, ay: 0, tilt: 0, tampa: Array.from({ length: ncomp }, () => false),
  valv: false, hora, fase: 'pronto', postoIdx: 0, gas: 0,
})

// ---------------------------------------------------------------- geometria
const KY = 110574
const kx = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180)
const lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const f0 = (x: number) => Math.round(x).toLocaleString('pt-PT')
const f1 = (x: number) => x.toFixed(1).replace('.', ',')

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Rota { pts: LatLng[]; xy: [number, number][]; cum: number[]; total: number; lat0: number; lng0: number }
export interface Amostra { x: number; y: number; lat: number; lng: number; rumo: number }

export function prepararRota(pts: LatLng[]): Rota {
  const p0 = pts[0]!
  const k = kx(p0[0])
  const xy = pts.map((p): [number, number] => [(p[1] - p0[1]) * k, (p[0] - p0[0]) * KY])
  const cum = [0]
  for (let i = 1; i < xy.length; i++) {
    const a = xy[i - 1]!, b = xy[i]!
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  return { pts, xy, cum, total: cum[cum.length - 1]!, lat0: p0[0], lng0: p0[1] }
}

export function rarefazer(pts: LatLng[], minM: number): LatLng[] {
  if (pts.length < 3) return pts
  const out: LatLng[] = [pts[0]!]
  const k = kx(pts[0]![0])
  let u = pts[0]!
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!
    if (Math.hypot((p[1] - u[1]) * k, (p[0] - u[0]) * KY) >= minM) { out.push(p); u = p }
  }
  out.push(pts[pts.length - 1]!)
  return out
}

export function linhaReta(a: LatLng, b: LatLng, n = 160): LatLng[] {
  return Array.from({ length: n + 1 }, (_, i): LatLng => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
}

function seg(r: Rota, d: number): number {
  let lo = 0, hi = r.cum.length - 2
  const dd = lim(d, 0, r.total)
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (r.cum[mid]! <= dd) lo = mid
    else hi = mid - 1
  }
  return lo
}

export function em(r: Rota, d: number): Amostra {
  const i = seg(r, d)
  const a = r.xy[i]!, b = r.xy[i + 1]!
  const l = r.cum[i + 1]! - r.cum[i]! || 1
  const t = lim((d - r.cum[i]!) / l, 0, 1)
  const pa = r.pts[i]!, pb = r.pts[i + 1]!
  return {
    x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t,
    lat: pa[0] + (pb[0] - pa[0]) * t, lng: pa[1] + (pb[1] - pa[1]) * t,
    rumo: Math.atan2(b[0] - a[0], b[1] - a[1]),
  }
}

export function rumoSuave(r: Rota, d: number): number {
  const a = em(r, d - 7), b = em(r, d + 7)
  return Math.atan2(b.x - a.x, b.y - a.y)
}

const dif = (a: number, b: number) => {
  let d = b - a
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}
export function curvatura(r: Rota, d: number): number {
  return Math.abs(dif(em(r, d - 30).rumo, em(r, d + 30).rumo)) / 60
}

export function projetar(r: Rota, lat: number, lng: number): { d: number; dist: number } {
  const k = kx(r.lat0)
  const px = (lng - r.lng0) * k, py = (lat - r.lat0) * KY
  let best = Infinity, bd = 0
  for (let i = 0; i < r.xy.length - 1; i++) {
    const a = r.xy[i]!, b = r.xy[i + 1]!
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const l2 = dx * dx + dy * dy
    const t = l2 > 0 ? lim(((px - a[0]) * dx + (py - a[1]) * dy) / l2, 0, 1) : 0
    const dd = Math.hypot(px - (a[0] + dx * t), py - (a[1] + dy * t))
    if (dd < best) { best = dd; bd = r.cum[i]! + Math.sqrt(l2) * t }
  }
  return { d: bd, dist: best }
}

// ---------------------------------------------------------------- simulador
const NOMES: Record<TipoOcorrencia, string> = {
  desvio: 'Desvio de rota', paragem: 'Paragem fora de ponto', frenagem: 'Travagem brusca', tombamento: 'Tombamento',
  tampa: 'Abertura de tampa', valvula: 'Abertura da válvula', queda: 'Retirada de combustível', aumento: 'Acréscimo de combustível',
  gas: 'Vapores', comunicacao: 'Perda de comunicação', gps: 'Interferência GPS', energia: 'Corte de alimentação',
  vibracao: 'Vibração anormal', selo: 'Selo QR rasgado',
}

export class Simulador {
  cfg: Config
  rota: Rota
  prod: Produto
  fase: Fase = 'pronto'
  t = 0
  tFase = 0
  seq = 0
  d = 0
  v = 0
  off = 0
  offAlvo = 0
  ax = 0
  ay = 0
  tilt = 0
  vib = 0.05
  gas = 0.3
  temp = 28
  tempLida = 28
  decl: number[]
  v15: number[]
  est: number[]
  lido: number[]
  tampa: boolean[]
  tampaAnt: boolean[]
  valv = false
  valvAnt = false
  valvDesc = false
  selos: ('nenhum' | 'aplicado' | 'intacto' | 'violado')[]
  seloFis: boolean[]
  carregado = false
  bat = 100
  ext = true
  sinal = -80
  fila = 0
  comOk = true
  gpsOk = true
  sats = 10
  eventos: Evento[] = []
  alertas: Alerta[] = []
  hist: Amost[] = []
  trilhoRep: LatLng[] = []
  pos: LatLng
  rep: LatLng
  postoIdx = 0
  aguarda = false
  resumo: Resumo | null = null
  pesoSaida = 0
  postosRes: string[] = []
  ids = 0
  bloq = new Map<string, number>()
  logCd = new Map<string, number>()
  prev: Record<string, boolean> = {}
  filaA: Alerta[] = []
  bufRep: LatLng[] = []
  T = { desvio: 0, parada: 0, frenagem: 0, tomba: 0, valv: 0, gas: 0, com: 0, gps: 0, energia: 0, vib: 0 }
  Ttampa: number[]
  fluxos: { comp: number; taxa: number; ate: number }[] = []
  vFren = 0
  parado = 0
  semGps = 0
  semCom = 0
  contDesv = 0
  ultAbertura = -1e9
  repT = -1e9
  histT = -1e9
  intervalo = 15
  scriptI = 0
  scriptT = 0
  postD: number[]
  iniDesc: number[] = []
  kCur = 0
  partiu = false
  tPartida = 0
  tChegada = 0
  nAlertasPosto = 0

  constructor(cfg: Config, rota: Rota) {
    this.cfg = { ...cfg, postos: [...cfg.postos].sort((a, b) => a - b) }
    this.rota = rota
    this.prod = PRODUTOS.find((p) => p.nome === cfg.produto) ?? PRODUTOS[0]!
    const n = cfg.ncomp
    this.decl = Array.from({ length: n }, () => cfg.totalL / n)
    this.v15 = this.decl.map(() => 0)
    this.est = this.decl.map(() => 0)
    this.lido = this.decl.map(() => 0)
    this.tampa = Array.from({ length: n }, () => false)
    this.tampaAnt = Array.from({ length: n }, () => false)
    this.Ttampa = Array.from({ length: n }, () => 0)
    this.selos = Array.from({ length: n + 1 }, () => 'nenhum')
    this.seloFis = Array.from({ length: n + 1 }, () => false)
    this.postD = this.cfg.postos.map((f) => f * rota.total)
    const a = em(rota, 0)
    this.pos = [a.lat, a.lng]
    this.rep = [a.lat, a.lng]
    this.intervalo = Math.max(10, (rota.total / (cfg.velMedia / 3.6) + 2000) / 220)
  }

  g() { return (Math.random() + Math.random() + Math.random() - 1.5) / 0.5 }
  mudar(f: Fase) { this.fase = f; this.tFase = 0; this.seq = 0 }
  log(tipo: Evento['tipo'], titulo: string, detalhe = '', nivel?: Nivel) {
    this.eventos.push({ id: ++this.ids, t: this.t, tipo, nivel, titulo, detalhe })
  }
  ativo(k: string) { return (this.bloq.get(k) ?? -1) > this.t }
  limpar(k: string) { this.bloq.delete(k) }
  logCool(k: string, s: number) {
    if ((this.logCd.get(k) ?? -1) > this.t) return false
    this.logCd.set(k, this.t + s)
    return true
  }
  publicar(a: Alerta) {
    this.alertas.push(a)
    this.eventos.push({ id: ++this.ids, t: a.t, tipo: 'alerta', nivel: a.nivel, titulo: a.titulo, detalhe: a.detalhe })
  }
  alerta(k: string, nivel: Nivel, titulo: string, detalhe: string, cd = Infinity, propria = false) {
    if (this.ativo(k)) return
    this.bloq.set(k, this.t + cd)
    const a: Alerta = { id: ++this.ids, t: this.t, nivel, titulo, detalhe, lat: this.pos[0], lng: this.pos[1] }
    if (!this.comOk && !propria) {
      this.filaA.push(a)
      this.fila++
      this.log('registo', `Evento guardado no equipamento: ${titulo}`, 'Sem rede. Aguarda sincronização com a plataforma.')
      return
    }
    this.publicar(a)
  }
  trans(k: string, ativo: boolean, onI?: () => void, onF?: () => void) {
    const a = this.prev[k] ?? false
    if (ativo === a) return
    this.prev[k] = ativo
    if (ativo) onI?.()
    else onF?.()
  }
  corre(passos: { t: number; f: () => void }[]) {
    while (this.seq < passos.length && this.tFase >= passos[this.seq]!.t) {
      const fase = this.fase
      const p = passos[this.seq]!
      this.seq++
      p.f()
      if (this.fase !== fase) return
    }
  }
  zona(): boolean {
    if (this.fase === 'carregamento' || this.fase === 'descarga' || this.fase === 'posto' || this.fase === 'retida') return true
    return this.d < 250 || this.rota.total - this.d < 250
  }
  pesoBruto(ruido = false) {
    const m = 14500 + this.prod.dens * this.v15.reduce((s, x) => s + x, 0)
    return ruido ? m * (1 + this.g() * 0.002) : m
  }

  iniciar() {
    this.log('info', 'Operação criada', `${this.cfg.matricula} · ${this.cfg.produto} · ${f0(this.cfg.totalL)} L em ${this.cfg.ncomp} compartimentos.`)
    this.mudar('carregamento')
  }

  avancar(dt: number) {
    if (this.fase === 'pronto' || this.fase === 'concluida') return
    let r = dt
    while (r > 1e-6) {
      const h = Math.min(1, r)
      this.passo(h)
      r -= h
    }
  }

  passo(h: number) {
    this.t += h
    this.tFase += h
    this.cenario()
    this.ambiente(h)
    if (this.fase === 'carregamento') { this.v = 0; this.ax = 0; this.pCarga() }
    else if (this.fase === 'transito') this.pTransito(h)
    else if (this.fase === 'posto') { this.v = 0; this.ax = 0; this.pPosto() }
    else if (this.fase === 'retida') { this.v = 0; this.ax = 0 }
    else if (this.fase === 'descarga') { this.v = 0; this.ax = 0; this.pDescarga() }
    this.posicionar()
    this.sensores(h)
    this.regras(h)
    this.registar()
  }

  posicionar() {
    const a = em(this.rota, this.d)
    const x = a.x + Math.cos(a.rumo) * this.off
    const y = a.y - Math.sin(a.rumo) * this.off
    this.pos = [this.rota.lat0 + y / KY, this.rota.lng0 + x / kx(this.rota.lat0)]
  }

  cenario() {
    if (!this.partiu) return
    const sc = CENARIOS[this.cfg.cenario]
    const p = sc?.passos[this.scriptI]
    if (!p) return
    const ok = p.f !== undefined ? this.d / this.rota.total >= p.f : this.t - this.scriptT >= (p.apos ?? 0)
    if (ok) {
      this.injetar(p.tipo, p.p ?? {})
      this.scriptI++
      this.scriptT = this.t
    }
  }

  injetar(tipo: TipoOcorrencia, p: Partial<ParamOc> = {}) {
    if (this.fase === 'pronto' || this.fase === 'concluida') return
    const comp = lim(Math.round(p.comp ?? 1), 1, this.cfg.ncomp) - 1
    const dur = (p.minutos ?? 10) * 60
    const lit = p.litros ?? 300
    const t = this.t
    let txt = ''
    switch (tipo) {
      case 'desvio': { const km = p.km ?? this.cfg.desvioKm * 1.5; this.T.desvio = t + dur; this.offAlvo = km * 1000; txt = `${f1(km)} km da rota, durante ${Math.round(dur / 60)} min`; break }
      case 'paragem': this.T.parada = t + dur; txt = `parado ${Math.round(dur / 60)} min`; break
      case 'frenagem': this.T.frenagem = t + 8; this.vFren = this.v * 0.25; txt = 'desaceleração forte'; break
      case 'tombamento': this.T.tomba = t + dur; txt = `viatura inclinada durante ${Math.round(dur / 60)} min`; break
      case 'tampa': this.Ttampa[comp] = t + dur; txt = `compartimento ${comp + 1}, ${Math.round(dur / 60)} min`; break
      case 'valvula': this.T.valv = t + dur; txt = `${Math.round(dur / 60)} min`; break
      case 'queda': this.fluxos.push({ comp, taxa: -3, ate: t + lit / 3 }); txt = `${f0(lit)} L do compartimento ${comp + 1}`; break
      case 'aumento': this.fluxos.push({ comp, taxa: 3, ate: t + lit / 3 }); txt = `${f0(lit)} L no compartimento ${comp + 1}`; break
      case 'gas': this.T.gas = t + dur; txt = `${Math.round(dur / 60)} min`; break
      case 'comunicacao': this.T.com = t + dur; txt = `${Math.round(dur / 60)} min sem rede`; break
      case 'gps': this.T.gps = t + dur; txt = `${Math.round(dur / 60)} min sem GNSS`; break
      case 'energia': this.T.energia = t + dur; txt = `${Math.round(dur / 60)} min a bateria interna`; break
      case 'vibracao': this.T.vib = t + dur; txt = `${Math.round(dur / 60)} min`; break
      case 'selo': this.seloFis[comp] = true; txt = `compartimento ${comp + 1} (só se deteta na leitura do QR)`; break
    }
    this.log('registo', `Ocorrência simulada: ${NOMES[tipo]}`, `${txt}. O equipamento e a plataforma reagem como numa operação real.`)
  }

  detalheAtivas(): { chave: string; nome: string; info: string; resta: number }[] {
    const r: { chave: string; nome: string; info: string; resta: number }[] = []
    const T = this.T, t = this.t
    const add = (chave: string, tipo: TipoOcorrencia, fim: number, info = '') => {
      if (t < fim) r.push({ chave, nome: NOMES[tipo], info, resta: fim - t })
    }
    add('desvio', 'desvio', T.desvio, `${f1(this.offAlvo / 1000)} km da rota`)
    add('paragem', 'paragem', T.parada)
    add('tombamento', 'tombamento', T.tomba)
    this.Ttampa.forEach((x, i) => add(`tampa${i}`, 'tampa', x, `Compartimento ${i + 1}`))
    add('valvula', 'valvula', T.valv)
    this.fluxos.forEach((f) => {
      const tp: TipoOcorrencia = f.taxa < 0 ? 'queda' : 'aumento'
      if (t < f.ate) r.push({ chave: `${tp}${f.comp}`, nome: NOMES[tp], info: `Compartimento ${f.comp + 1} · ${f0((f.ate - t) * 3)} L por completar`, resta: f.ate - t })
    })
    add('gas', 'gas', T.gas)
    add('comunicacao', 'comunicacao', T.com)
    add('gps', 'gps', T.gps)
    add('energia', 'energia', T.energia)
    add('vibracao', 'vibracao', T.vib)
    return r
  }

  terminarUma(chave: string) {
    const T = this.T
    if (chave === 'desvio') { T.desvio = 0; this.offAlvo = 0 }
    else if (chave === 'paragem') T.parada = 0
    else if (chave === 'tombamento') T.tomba = 0
    else if (chave === 'valvula') T.valv = 0
    else if (chave === 'gas') T.gas = 0
    else if (chave === 'comunicacao') T.com = 0
    else if (chave === 'gps') T.gps = 0
    else if (chave === 'energia') T.energia = 0
    else if (chave === 'vibracao') T.vib = 0
    else if (chave.startsWith('tampa')) this.Ttampa[Number(chave.slice(5))] = 0
    else if (chave.startsWith('queda') || chave.startsWith('aumento')) {
      const c = Number(chave.replace(/\D/g, ''))
      const sinal = chave.startsWith('queda') ? -1 : 1
      this.fluxos = this.fluxos.filter((f) => !(f.comp === c && Math.sign(f.taxa) === sinal))
    }
  }

  partirJa() {
    if (this.fase !== 'carregamento') return
    this.v15 = [...this.decl]
    this.est = [...this.decl]
    this.carregado = true
    this.pesoSaida = this.pesoBruto()
    this.selos = this.selos.map(() => 'aplicado')
    this.log('info', 'Carregamento, pesagem e selos concluídos', 'Fase do terminal saltada na simulação.')
    this.log('ok', 'Partida autorizada', 'O operador da central autoriza a partida.')
    this.mudar('transito')
  }

  terminarOcorrencias() {
    this.T = { desvio: 0, parada: 0, frenagem: 0, tomba: 0, valv: 0, gas: 0, com: 0, gps: 0, energia: 0, vib: 0 }
    this.Ttampa = this.Ttampa.map(() => 0)
    this.fluxos = []
    this.offAlvo = 0
  }

  ocorrenciasAtivas(): string[] {
    const r: string[] = [], T = this.T, t = this.t
    if (t < T.desvio) r.push('Desvio de rota')
    if (t < T.parada) r.push('Paragem fora de ponto')
    if (t < T.tomba) r.push('Tombamento')
    this.Ttampa.forEach((x, i) => { if (t < x) r.push(`Tampa ${i + 1} aberta`) })
    if (t < T.valv) r.push('Válvula aberta')
    if (this.fluxos.some((f) => f.taxa < 0)) r.push('Retirada de combustível')
    if (this.fluxos.some((f) => f.taxa > 0)) r.push('Acréscimo de combustível')
    if (t < T.gas) r.push('Vapores')
    if (t < T.com) r.push('Sem comunicação')
    if (t < T.gps) r.push('Interferência GPS')
    if (t < T.energia) r.push('Sem alimentação externa')
    if (t < T.vib) r.push('Vibração anormal')
    return r
  }

  ambiente(h: number) {
    const hora = (this.cfg.horaPartida + this.t / 3600) % 24
    const amb = 28 + 6 * Math.sin(((hora - 9) / 24) * 2 * Math.PI)
    this.temp += ((amb - this.temp) * h) / 21600
    for (const f of this.fluxos) {
      if (this.t < f.ate) this.v15[f.comp] = Math.max(0, (this.v15[f.comp] ?? 0) + f.taxa * h)
    }
    this.fluxos = this.fluxos.filter((f) => this.t < f.ate)
    const gAlvo = this.t < this.T.gas ? 18 : 0.3
    this.gas = Math.max(0, this.gas + (gAlvo - this.gas) * Math.min(1, h / 15) + this.g() * 0.02)
    this.ext = !(this.t < this.T.energia)
    this.bat = this.ext ? Math.min(100, this.bat + h * 0.02) : Math.max(0, this.bat - h * 0.012)
    this.gpsOk = !(this.t < this.T.gps)
    const com = !(this.t < this.T.com)
    if (com !== this.comOk) {
      this.comOk = com
      if (com) this.restaurarCom()
      else this.log('registo', 'Perda de comunicação', 'O equipamento continua a medir e guarda os registos na memória.')
    }
    this.trans('gps', !this.gpsOk,
      () => this.log('registo', 'GNSS sem sinal', 'O equipamento deixou de obter posição.'),
      () => { this.limpar('gps'); this.log('registo', 'GNSS recuperado', 'Posição de novo disponível.') })
    this.trans('energia', !this.ext,
      () => this.log('registo', 'Alimentação externa cortada', 'O equipamento passou à bateria interna.'),
      () => { this.limpar('energia'); this.log('registo', 'Alimentação externa reposta') })
    this.trans('desvio', this.t < this.T.desvio, undefined,
      () => { this.offAlvo = 0; this.log('registo', 'A viatura regressa à rota autorizada') })
    this.trans('parada', this.t < this.T.parada, undefined, () => this.log('registo', 'Retoma da marcha'))
    this.trans('tomba', this.t < this.T.tomba, undefined, () => this.log('registo', 'Viatura reposta na vertical'))
  }

  restaurarCom() {
    const n = this.filaA.length + this.bufRep.length
    for (const a of this.filaA) this.publicar(a)
    this.filaA = []
    this.fila = 0
    for (const p of this.bufRep) this.trilhoRep.push(p)
    if (this.bufRep.length) this.rep = this.bufRep[this.bufRep.length - 1]!
    this.bufRep = []
    this.semCom = 0
    this.limpar('com')
    this.log('ok', 'Comunicação reposta', n ? `${n} registos guardados no equipamento foram sincronizados.` : 'Sem dados em atraso.')
  }

  pCarga() {
    if (this.tFase >= 30 && !this.carregado) {
      const fr = lim((this.tFase - 30) / 120, 0, 1)
      this.v15 = this.decl.map((x) => x * fr)
    }
    this.corre([
      { t: 0, f: () => this.log('info', 'Viatura identificada no terminal', `${this.cfg.matricula} · ${this.cfg.motorista}. Operação autorizada na plataforma.`) },
      { t: 30, f: () => this.log('info', 'Início do carregamento', `${f0(this.cfg.totalL)} L de ${this.cfg.produto} declarados.`) },
      { t: 150, f: () => { this.v15 = [...this.decl]; this.est = [...this.decl]; this.carregado = true; this.log('ok', 'Carregamento concluído', 'Carga de referência registada por compartimento.') } },
      { t: 190, f: () => { this.pesoSaida = this.pesoBruto(); this.log('info', 'Pesagem de saída', `${f0(this.pesoSaida)} kg de peso bruto (referência da operação).`) } },
      { t: 230, f: () => { this.selos = this.selos.map(() => 'aplicado'); this.log('info', 'Selos QR aplicados', `${this.cfg.ncomp + 1} selos adesivos (tampas e válvula de descarga).`) } },
      { t: 270, f: () => { this.log('ok', 'Partida autorizada', 'O operador da central autoriza a partida.'); this.mudar('transito') } },
    ])
  }

  pTransito(h: number) {
    const r = this.rota
    if (!this.partiu) { this.partiu = true; this.tPartida = this.t; this.scriptT = this.t }
    this.kCur = curvatura(r, this.d)
    let alvo = (this.cfg.velMedia / 3.6) * (1 + 0.03 * Math.sin(this.t / 17))
    if (this.kCur > 0.0006) alvo = Math.min(alvo, Math.max(7, Math.sqrt(1.7 / this.kCur)))
    const stop = (this.postoIdx < this.postD.length ? this.postD[this.postoIdx]! : r.total) - 10
    alvo = Math.min(alvo, Math.sqrt(2 * 0.9 * Math.max(stop - this.d - 4, 0)))
    let cap = 1.3
    if (this.t < this.T.parada) alvo = 0
    if (this.t < this.T.tomba) { alvo = 0; cap = 4.5 }
    if (this.t < this.T.frenagem) { alvo = Math.min(alvo, this.vFren); cap = 5.8 }
    const a = this.v < alvo ? Math.min(0.7, (alvo - this.v) / h) : -Math.min(cap, (this.v - alvo) / h)
    const vn = Math.max(0, this.v + a * h)
    this.ax = (vn - this.v) / h / 9.81
    this.v = vn
    this.d = Math.min(r.total, this.d + this.v * h)
    const lat = this.v * 0.35
    if (this.off < this.offAlvo) this.off = Math.min(this.offAlvo, this.off + lat * h)
    else if (this.off > this.offAlvo) this.off = Math.max(this.offAlvo, this.off - lat * h)
    if (stop - this.d < 7 && this.v < 1.2) {
      this.d = Math.max(this.d, stop)
      this.v = 0
      this.ax = 0
      this.tChegada = this.t
      this.mudar(this.postoIdx < this.postD.length ? 'posto' : 'descarga')
    }
  }

  lerSelos(local: string) {
    const nc = this.cfg.ncomp
    let viol = 0
    for (let i = 0; i <= nc; i++) {
      const nome = i < nc ? `tampa ${i + 1}` : 'válvula de descarga'
      if (this.seloFis[i]) {
        this.selos[i] = 'violado'
        viol++
        this.alerta(`selo-${i}`, 'critico', 'Selo QR violado', `Selo da ${nome} violado ou ilegível em ${local}. Sinalizado para verificação fiscal.`)
      } else this.selos[i] = 'intacto'
    }
    this.log(viol ? 'info' : 'ok', 'Leitura dos selos QR', viol ? `${viol} selo(s) com violação.` : `${nc + 1} selos intactos e associados a esta operação.`)
  }

  pesar(local: string) {
    const real = this.pesoBruto(true)
    const d = ((real - this.pesoSaida) / this.pesoSaida) * 100
    this.log('info', 'Pesagem no posto', `${f0(real)} kg (saída: ${f0(this.pesoSaida)} kg; diferença ${f1(d)} %, tolerância 2 %).`)
    if (Math.abs(d) > 2) {
      this.alerta(`massa-${local}`, 'elevado', d > 0 ? 'Massa acima do esperado' : 'Massa abaixo do esperado',
        `Em ${local}: ${f1(d)} % face à pesagem de saída. Sinalizado para verificação fiscal.`)
    }
  }

  decidir(local: string) {
    const crit = Array.from(this.bloq.keys()).some((k) => (k.startsWith('selo-') || k === 'tomba') && this.ativo(k))
    const obs = this.alertas.length > this.nAlertasPosto
    if (crit) {
      this.postosRes.push(`${local} · Retida`)
      this.alerta(`ret-${local}`, 'critico', 'Operação retida no posto', `${local}: selo violado ou ocorrência crítica ativa. Aguarda decisão do fiscal.`)
      this.nAlertasPosto = this.alertas.length
      this.aguarda = true
      this.mudar('retida')
      return
    }
    this.nAlertasPosto = this.alertas.length
    this.postosRes.push(`${local} · ${obs ? 'Autorizada com observações' : 'Autorizada'}`)
    this.log('ok', obs ? 'Continuação autorizada com observações' : 'Continuação autorizada', `Decisão do fiscal em ${local}, registada com utilizador, posto e hora.`)
    this.postoIdx++
    this.mudar('transito')
  }

  autorizar() {
    if (this.fase !== 'retida') return
    this.aguarda = false
    for (let i = 0; i < this.seloFis.length; i++) {
      if (this.seloFis[i]) { this.seloFis[i] = false; this.selos[i] = 'aplicado'; this.limpar(`selo-${i}`) }
    }
    this.log('ok', 'Fiscal autoriza a continuação', 'Selos substituídos e ocorrência anexada ao relatório. Decisão registada com utilizador e hora.')
    this.postoIdx++
    this.nAlertasPosto = this.alertas.length
    this.mudar('transito')
  }

  pPosto() {
    const n = this.postoIdx + 1
    const L = `P${n}`
    this.corre([
      { t: 0, f: () => this.log('info', `Chegada ao posto ${L}`, `Km ${f1((this.postD[this.postoIdx] ?? 0) / 1000)} do percurso. O fiscal inicia a verificação.`) },
      { t: 50, f: () => this.log('info', 'Verificação documental', 'Matrícula, motorista e manifesto conferem com a operação autorizada.') },
      { t: 110, f: () => this.lerSelos(L) },
      { t: 170, f: () => this.pesar(L) },
      { t: 215, f: () => this.log('info', 'Inspeção física guiada', 'Checklist: tampas, válvula, caixa de ferramentas, chassis, cabine e atrelado.') },
      { t: 260, f: () => this.decidir(L) },
    ])
  }

  pDescarga() {
    if (this.tFase >= 90) {
      const fr = lim((this.tFase - 90) / 200, 0, 1)
      this.v15 = this.iniDesc.map((x) => x * (1 - fr))
    }
    this.corre([
      { t: 0, f: () => { this.iniDesc = [...this.v15]; this.log('info', 'Chegada ao destino', 'Viatura imobilizada na instalação de receção.') } },
      { t: 40, f: () => this.lerSelos('destino') },
      { t: 90, f: () => { this.valvDesc = true; this.log('info', 'Início da descarga', 'Válvula de descarga aberta no ponto autorizado.') } },
      { t: 290, f: () => { this.valvDesc = false; this.log('ok', 'Descarga concluída', 'Compartimentos vazios.') } },
      { t: 320, f: () => this.concluir() },
    ])
  }

  concluir() {
    const declTot = this.decl.reduce((s, x) => s + x, 0)
    const entregue = this.iniDesc.reduce((s, x) => s + x, 0)
    const difPct = ((entregue - declTot) / declTot) * 100
    const km = this.rota.total / 1000
    const hTr = Math.max((this.tChegada - this.tPartida) / 3600, 0.01)
    this.log(Math.abs(difPct) > this.cfg.tolVolPct ? 'alerta' : 'ok', 'Conciliação entre o declarado e o observado',
      `Declarado ${f0(declTot)} L · entregue ${f0(entregue)} L a 15 °C (${f1(difPct)} %).`,
      Math.abs(difPct) > this.cfg.tolVolPct ? 'elevado' : undefined)
    this.resumo = {
      durS: this.t, km, vMed: km / hTr, declTot, entregue, difPct,
      alertas: this.alertas.length, criticos: this.alertas.filter((a) => a.nivel === 'critico').length,
      postos: [...this.postosRes], pesoSaida: this.pesoSaida, pesoChegada: this.pesoBruto(true),
    }
    this.mudar('concluida')
  }

  sensores(h: number) {
    const nc = this.cfg.ncomp
    const km = this.fase === 'transito' ? this.kCur : 0
    this.ay = (this.v * this.v * km) / 9.81 + this.g() * 0.01
    const base = 1.4 * Math.sin(this.d / 650)
    const tAlvo = this.t < this.T.tomba ? 58 : base
    this.tilt += (tAlvo - this.tilt) * Math.min(1, h / 3)
    this.vib = 0.04 + this.v * 0.0016 + Math.abs(this.g()) * 0.01
    if (this.t < this.T.vib) this.vib *= 4.2
    this.sats = this.gpsOk ? Math.max(6, Math.round(10 + this.g() * 1.2)) : 0
    this.sinal = this.comOk ? -80 + 11 * Math.sin(this.d / 4200) + this.g() * 1.2 : -125
    for (let i = 0; i < nc; i++) {
      const ab = this.t < (this.Ttampa[i] ?? 0)
      this.tampa[i] = ab
      if (ab !== this.tampaAnt[i]) {
        this.tampaAnt[i] = ab
        const fora = !this.zona()
        this.log('registo', `Sensor: tampa do compartimento ${i + 1} ${ab ? 'aberta' : 'fechada'}`, ab && fora ? 'Fora de um ponto autorizado.' : '')
        if (ab) { this.ultAbertura = this.t; if (fora) this.seloFis[i] = true }
      }
    }
    const vab = this.valvDesc || this.t < this.T.valv
    this.valv = vab
    if (vab !== this.valvAnt) {
      this.valvAnt = vab
      const fora = !this.zona()
      this.log('registo', `Sensor: válvula de descarga ${vab ? 'aberta' : 'fechada'}`, vab && fora ? 'Fora de um ponto autorizado.' : '')
      if (vab && fora) { this.ultAbertura = this.t; this.seloFis[nc] = true }
    }
    this.tempLida = this.temp + this.g() * 0.08
    const slosh = (Math.abs(this.ax) + Math.abs(this.ay)) * 4
    for (let i = 0; i < nc; i++) {
      const raw = (this.v15[i] ?? 0) * (1 + this.prod.beta * (this.temp - 15))
      this.lido[i] = raw * (1 + this.g() * 0.0035 + (this.g() * slosh) / 100)
      if (this.carregado) {
        const hat = (this.lido[i] ?? 0) / (1 + this.prod.beta * (this.tempLida - 15))
        const al = this.v < 0.5 ? 0.25 : 0.02
        const a = 1 - Math.pow(1 - al, h)
        this.est[i] = (this.est[i] ?? 0) + a * (hat - (this.est[i] ?? 0))
      }
    }
  }

  regras(h: number) {
    const c = this.cfg
    const nc = c.ncomp
    const km = this.d / 1000
    const desvM = Math.abs(this.off)
    if (this.gpsOk && desvM / 1000 > c.desvioKm) this.contDesv += h
    else if (desvM / 1000 < c.desvioKm * 0.6) this.contDesv = 0
    if (this.contDesv >= 30) this.alerta('desvio', 'elevado', 'Desvio de percurso', `Viatura a ${f1(desvM / 1000)} km da rota autorizada (limite ${f1(c.desvioKm)} km). Sinalizado para verificação fiscal.`)
    if (desvM / 1000 < c.desvioKm * 0.6) this.limpar('desvio')

    const parouFora = this.fase === 'transito' && this.v < 0.5 && !this.zona()
    this.parado = parouFora ? this.parado + h : 0
    if (this.parado >= c.paragemMin * 60) this.alerta('paragem', 'elevado', 'Paragem não prevista', `Parado há ${Math.round(this.parado / 60)} min fora de um ponto previsto (limite ${c.paragemMin} min), a ${f1(km)} km da origem.`)
    if (this.v > 2) this.limpar('paragem')

    if (this.tilt >= c.inclinacaoGraus) this.alerta('tomba', 'critico', 'Possível tombamento', `Inclinação de ${Math.round(this.tilt)}° (limite ${c.inclinacaoGraus}°).`)
    else if (this.tilt < c.inclinacaoGraus * 0.6) this.limpar('tomba')

    if (this.ax <= -c.travagemG) this.alerta('trav', 'moderado', 'Travagem brusca', `Desaceleração de ${(-this.ax).toFixed(2).replace('.', ',')} g (limite ${String(c.travagemG).replace('.', ',')} g).`, 120)

    if (this.gas >= c.gasLel) this.alerta('gas', 'elevado', 'Vapores detetados', `Concentração de ${f1(this.gas)} % LEL (limite ${c.gasLel} %).`)
    else if (this.gas < c.gasLel * 0.5) this.limpar('gas')

    const fora = !this.zona()
    for (let i = 0; i < nc; i++) {
      if (this.tampa[i] && fora) {
        this.alerta(`tampa-${i}`, 'critico', 'Abertura indevida do tanque', `Tampa do compartimento ${i + 1} aberta fora de um ponto autorizado, a ${f1(km)} km da origem. Sinalizado para verificação fiscal.`)
      } else if (!this.tampa[i]) this.limpar(`tampa-${i}`)
    }
    if (this.tampa.some(Boolean) && this.v > 3) this.alerta('tampa-mov', 'critico', 'Tampa aberta em movimento', 'Abertura do tanque com a viatura em marcha. Sinalizado para verificação fiscal.')
    else if (!this.tampa.some(Boolean)) this.limpar('tampa-mov')
    if (this.valv && fora) this.alerta('valv', 'critico', 'Válvula de descarga aberta', `Válvula aberta fora de um ponto autorizado, a ${f1(km)} km da origem. Sinalizado para verificação fiscal.`)
    else if (!this.valv) this.limpar('valv')

    if (this.carregado && (this.fase === 'transito' || this.fase === 'posto' || this.fase === 'retida')) {
      const tol = c.tolVolPct
      for (let i = 0; i < nc; i++) {
        const dc = this.decl[i]!, e = this.est[i]!
        const dv = ((e - dc) / dc) * 100
        const kb = `nb-${i}`, ka = `na-${i}`
        if (dv < -tol) this.alerta(kb, dv < -3 * tol ? 'critico' : 'elevado', 'Diminuição de carga', `Compartimento ${i + 1}: ${f0(e)} L a 15 °C contra ${f0(dc)} L declarados (${f1(dv)} %, tolerância ${f1(tol)} %). Sinalizado para verificação fiscal.`)
        else if (dv > -tol * 0.5) this.limpar(kb)
        if (dv > tol) this.alerta(ka, dv > 3 * tol ? 'critico' : 'elevado', 'Aumento de carga', `Compartimento ${i + 1}: ${f0(e)} L a 15 °C contra ${f0(dc)} L declarados (+${f1(dv)} %, tolerância ${f1(tol)} %). Sinalizado para verificação fiscal.`)
        else if (dv < tol * 0.5) this.limpar(ka)
      }
    }

    const abriu = this.t - this.ultAbertura < 1800
    const dimin = this.decl.some((_, i) => this.ativo(`nb-${i}`))
    if (this.ativo('paragem') && (abriu || dimin)) {
      this.alerta('transf', 'elevado', 'Possível transferência de combustível',
        `Paragem fora de ponto previsto${abriu ? ' com abertura do tanque' : ''}${dimin ? ' e diminuição da carga' : ''}. Sinalizado para verificação fiscal; não é classificado como desvio.`)
    }

    this.semGps = this.gpsOk ? 0 : this.semGps + h
    if (this.semGps >= 30) this.alerta('gps', 'elevado', 'Perda de sinal GNSS', `Sem posição há ${Math.round(this.semGps)} s. Possível interferência (jammer) ou remoção da antena. Sinalizado para verificação fiscal.`)
    this.semCom = this.comOk ? 0 : this.semCom + h
    if (this.semCom >= c.semComMin * 60) this.alerta('com', 'elevado', 'Perda de comunicação', `Sem dados do equipamento há ${Math.round(this.semCom / 60)} min. Os registos ficam guardados na memória do equipamento.`, Infinity, true)
    if (!this.ext) this.alerta('energia', 'elevado', 'Corte de alimentação externa', `O equipamento passou à bateria interna (${Math.round(this.bat)} %). Possível remoção ou corte intencional. Sinalizado para verificação fiscal.`)
    const vb = 0.04 + this.v * 0.0016
    if (this.vib > vb * 3 && this.logCool('vib', 300)) this.log('registo', 'Vibração anormal registada', 'Sem alarme: o valor normal de cada camião será calibrado no piloto.')
  }

  registar() {
    if (this.t - this.repT >= 10) {
      this.repT = this.t
      if (this.gpsOk) {
        if (this.comOk) { this.rep = this.pos; this.trilhoRep.push(this.pos) }
        else this.bufRep.push(this.pos)
      }
    }
    if (this.t - this.histT >= this.intervalo) {
      this.histT = this.t
      const dev = this.decl.map((x, i) => (this.carregado ? (((this.est[i] ?? 0) - x) / x) * 100 : 0))
      this.hist.push({ t: this.t, v: this.v * 3.6, ax: this.ax, ay: this.ay, tilt: this.tilt, gas: this.gas, sinal: this.sinal, temp: this.temp, dev })
      if (this.hist.length > 260) this.hist.shift()
    }
  }

  snap(): Snap {
    return {
      fase: this.fase, t: this.t, hora: (this.cfg.horaPartida + this.t / 3600) % 24, d: this.d, total: this.rota.total,
      v: this.v, off: this.off, ax: this.ax, ay: this.ay, tilt: this.tilt, vib: this.vib, gas: this.gas, temp: this.temp, tempLida: this.tempLida,
      decl: this.decl.slice(), lido: this.lido.slice(), est: this.est.slice(), tampa: this.tampa.slice(), valv: this.valv, selos: this.selos.slice(),
      bat: this.bat, ext: this.ext, sinal: this.sinal, fila: this.fila, comOk: this.comOk, gpsOk: this.gpsOk, sats: this.sats,
      pos: this.pos, rep: this.rep, trilhoRep: this.trilhoRep,
      eventos: this.eventos.slice(), alertas: this.alertas.slice(), hist: this.hist.slice(),
      postoIdx: this.postoIdx, aguarda: this.aguarda, resumo: this.resumo, ocorrencias: this.ocorrenciasAtivas(), pesoSaida: this.pesoSaida,
    }
  }
}

export function visDe(s: Simulador): Vis {
  return {
    d: s.d, off: s.off, v: s.v, ax: s.ax, ay: s.ay, tilt: s.tilt, tampa: s.tampa, valv: s.valv,
    hora: (s.cfg.horaPartida + s.t / 3600) % 24, fase: s.fase, postoIdx: s.postoIdx, gas: s.gas,
  }
}