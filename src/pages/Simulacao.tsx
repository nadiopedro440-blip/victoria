import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Pause, Play, RotateCcw, Video } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'

type Tipo = 'info' | 'ok' | 'alerta'
type Estado = 'Parado' | 'Em trânsito' | 'No posto' | 'Parado fora de ponto' | 'Sem sinal' | 'Concluída'
type Ocorrencia = 'desvio' | 'paragem' | 'sinal'
interface Ev { id: number; hora: string; tipo: Tipo; texto: string }
interface Api {
  iniciar: () => void
  pausar: () => void
  velocidade: (v: number) => void
  camara: (seguir: boolean) => void
  ocorrencia: (k: Ocorrencia) => void
}

const POSTOS = [0.25, 0.5, 0.75]
const VEL = 16
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const COR: Record<Tipo, string> = { info: 'text-muted', ok: 'text-ok', alerta: 'text-danger' }

function etiqueta(texto: string, cor = '#e8edf3') {
  const c = document.createElement('canvas')
  c.width = 320; c.height = 80
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(11,18,26,.88)'; g.fillRect(0, 0, 320, 80)
  g.strokeStyle = cor; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 317, 77)
  g.fillStyle = cor; g.font = '600 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(texto, 160, 42)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }))
  s.scale.set(16, 4, 1)
  return s
}

export default function Simulacao() {
  const caixa = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const evs = useRef<Ev[]>([])
  const [eventos, setEventos] = useState<Ev[]>([])
  const [estado, setEstado] = useState<Estado>('Parado')
  const [prog, setProg] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [iniciada, setIniciada] = useState(false)
  const [vel, setVel] = useState(1)
  const [seguir, setSeguir] = useState(false)
  const [relatorio, setRelatorio] = useState(false)
  const [duracao, setDuracao] = useState('00:00')

  useEffect(() => {
    const el = caixa.current
    if (!el) return
    const largura = () => Math.max(el.clientWidth, 300)
    const altura = () => Math.max(el.clientHeight, 300)

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0e1a26)
    scene.fog = new THREE.Fog(0x0e1a26, 140, 420)
    const camera = new THREE.PerspectiveCamera(50, largura() / altura(), 0.1, 900)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(largura(), altura())
    el.appendChild(renderer.domElement)

    scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2430, 0.9))
    const sol = new THREE.DirectionalLight(0xffffff, 0.8)
    sol.position.set(60, 120, 40)
    scene.add(sol)

    const chao = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x14232f }))
    chao.rotation.x = -Math.PI / 2
    scene.add(chao)

    // ---- estrada ----
    const curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-130, 0, 70), new THREE.Vector3(-85, 0, 25), new THREE.Vector3(-40, 0, 55),
      new THREE.Vector3(0, 0, 10), new THREE.Vector3(45, 0, -35), new THREE.Vector3(90, 0, -5),
      new THREE.Vector3(120, 0, -55), new THREE.Vector3(150, 0, -80),
    ], false, 'centripetal')
    const L = curva.getLength()
    const N = 260
    const pos: number[] = []
    const idx: number[] = []
    const centro: THREE.Vector3[] = []
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const p = curva.getPointAt(u)
      const tg = curva.getTangentAt(u)
      const nx = tg.z, nz = -tg.x
      pos.push(p.x + nx * 3.4, 0.05, p.z + nz * 3.4, p.x - nx * 3.4, 0.05, p.z - nz * 3.4)
      centro.push(new THREE.Vector3(p.x, 0.09, p.z))
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    scene.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2b3642, side: THREE.DoubleSide })))
    const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(centro), new THREE.LineDashedMaterial({ color: 0xd8dee6, dashSize: 2, gapSize: 2 }))
    linha.computeLineDistances()
    scene.add(linha)

    // ---- cenario ----
    const arvore = new THREE.ConeGeometry(2.2, 6, 6)
    const matArv = new THREE.MeshStandardMaterial({ color: 0x1f3b33 })
    for (let i = 0; i < 80; i++) {
      const u = ((i * 13) % N) / N
      const p = curva.getPointAt(u), tg = curva.getTangentAt(u)
      const lado = i % 2 ? 1 : -1, d = 12 + ((i * 7) % 30)
      const a = new THREE.Mesh(arvore, matArv)
      a.position.set(p.x + tg.z * lado * d, 3, p.z - tg.x * lado * d)
      scene.add(a)
    }
    const edificio = (u: number, lado: number, cor: number, texto: string, corTexto: string) => {
      const p = curva.getPointAt(u), tg = curva.getTangentAt(u)
      const b = new THREE.Mesh(new THREE.BoxGeometry(16, 5, 11), new THREE.MeshStandardMaterial({ color: cor }))
      b.position.set(p.x + tg.z * lado * 14, 2.5, p.z - tg.x * lado * 14)
      b.rotation.y = Math.atan2(tg.x, tg.z)
      scene.add(b)
      const e = etiqueta(texto, corTexto)
      e.position.set(b.position.x, 11, b.position.z)
      scene.add(e)
    }
    edificio(0.005, 1, 0x35566f, 'Terminal de carregamento', '#7fb2dd')
    edificio(0.995, 1, 0x2f6b55, 'Depósito de destino', '#7fd3a8')
    POSTOS.forEach((u, i) => {
      const p = curva.getPointAt(u), tg = curva.getTangentAt(u)
      const g = new THREE.Group()
      const mat = new THREE.MeshStandardMaterial({ color: 0xe8590c })
      for (const s of [-1, 1]) {
        const poste = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), mat)
        poste.position.set(s * 5, 3, 0)
        g.add(poste)
      }
      const barra = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.7, 0.7), mat)
      barra.position.set(0, 6, 0)
      g.add(barra)
      g.position.set(p.x, 0, p.z)
      g.rotation.y = Math.atan2(tg.x, tg.z)
      scene.add(g)
      const e = etiqueta(`Posto ${i + 1}`, '#f08a5d')
      e.position.set(p.x, 10, p.z)
      scene.add(e)
    })

    // ---- camiao (frente em +z) ----
    const camiao = new THREE.Group()
    const matTanque = new THREE.MeshStandardMaterial({ color: 0xcfd6de, metalness: 0.4, roughness: 0.45 })
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 8.4), new THREE.MeshStandardMaterial({ color: 0x20262e }))
    chassis.position.set(0, 1, 0)
    const cabina = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.3, 2.2), new THREE.MeshStandardMaterial({ color: 0xd9531e }))
    cabina.position.set(0, 2.4, 3.4)
    const tanque = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 5.8, 24), matTanque)
    tanque.rotation.x = Math.PI / 2
    tanque.position.set(0, 2.5, -0.9)
    camiao.add(chassis, cabina, tanque)
    const matRoda = new THREE.MeshStandardMaterial({ color: 0x0c0f13 })
    for (const z of [3.2, -1.2, -3]) for (const x of [-1.3, 1.3]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.45, 16), matRoda)
      r.rotation.z = Math.PI / 2
      r.position.set(x, 0.6, z)
      camiao.add(r)
    }
    camiao.scale.setScalar(1.15)
    scene.add(camiao)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI / 2.05
    const geral = () => { camera.position.set(10, 150, 170); controls.target.set(10, 0, 5) }
    geral()

    // ---- estado da simulacao ----
    const S = {
      t: 0, elapsed: 0, running: false, paused: false, done: false, speed: 1, seguir: false,
      wait: 0, next: 0, noPosto: false, pending: '', pendTipo: 'info' as Tipo,
      offset: 0, offTarget: 0, desvioT: 0, sinalT: 0, ultEstado: 'Parado' as Estado, ultProg: 0,
    }
    let idEv = 0
    const log = (tipo: Tipo, texto: string) => {
      evs.current = [...evs.current, { id: ++idEv, hora: fmt(S.elapsed), tipo, texto }]
      setEventos(evs.current)
    }
    const mudaEstado = (e: Estado) => { if (e !== S.ultEstado) { S.ultEstado = e; setEstado(e) } }

    api.current = {
      iniciar: () => {
        Object.assign(S, { t: 0, elapsed: 0, running: true, paused: false, done: false, wait: 0, next: 0, noPosto: false, pending: '',
          offset: 0, offTarget: 0, desvioT: 0, sinalT: 0, ultProg: 0 })
        evs.current = []
        setEventos([])
        setRelatorio(false); setPausado(false); setIniciada(true); setProg(0)
        log('info', 'Operação autorizada. A viatura sai do terminal de carregamento.')
        mudaEstado('Em trânsito')
      },
      pausar: () => { if (S.running && !S.done) { S.paused = !S.paused; setPausado(S.paused) } },
      velocidade: (v) => { S.speed = v },
      camara: (s) => { S.seguir = s; controls.enabled = !s; if (!s) geral() },
      ocorrencia: (k) => {
        if (!S.running || S.done) return
        if (k === 'desvio' && S.desvioT <= 0) {
          S.desvioT = 5
          log('alerta', 'Alerta: desvio de rota. A viatura saiu do corredor autorizado.')
        } else if (k === 'paragem' && S.wait <= 0) {
          S.wait = 5; S.noPosto = false
          S.pending = 'A viatura retomou a marcha. Ocorrência registada para verificação.'; S.pendTipo = 'info'
          log('alerta', 'Alerta: paragem fora de ponto previsto.')
        } else if (k === 'sinal' && S.sinalT <= 0) {
          S.sinalT = 6
          log('alerta', 'Alerta: perda de comunicação do equipamento. Sinalizado para verificação fiscal.')
        }
      },
    }

    const relogio = new THREE.Clock()
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const dtReal = Math.min(relogio.getDelta(), 0.1)
      if (S.running && !S.paused && !S.done) {
        const dt = dtReal * S.speed
        S.elapsed += dt
        if (S.sinalT > 0) { S.sinalT -= dt; if (S.sinalT <= 0) log('ok', 'Comunicação reposta. Dados em atraso recebidos.') }
        if (S.desvioT > 0) {
          S.desvioT -= dt
          S.offTarget = S.desvioT > 1.5 ? 8 : 0
          if (S.desvioT <= 0) { S.offTarget = 0; log('ok', 'A viatura regressou ao corredor autorizado.') }
        }
        S.offset += (S.offTarget - S.offset) * Math.min(1, dt * 2.5)
        if (S.wait > 0) {
          S.wait -= dt
          if (S.wait <= 0) { S.noPosto = false; if (S.pending) { log(S.pendTipo, S.pending); S.pending = '' } }
        } else {
          S.t += (VEL * dt) / L
          const alvo = POSTOS[S.next]
          if (alvo !== undefined && S.t >= alvo) {
            S.t = alvo; S.wait = 3.5; S.noPosto = true
            log('info', `Chegou ao posto ${S.next + 1}. O fiscal verifica a viatura.`)
            S.pending = `Passagem registada no posto ${S.next + 1}. O fiscal autoriza a continuação.`; S.pendTipo = 'ok'
            S.next += 1
          } else if (S.t >= 1) {
            S.t = 1; S.done = true
            log('ok', 'Chegada ao destino. Conciliação entre o declarado e o observado concluída.')
            log('info', 'Operação concluída.')
            setDuracao(fmt(S.elapsed)); setRelatorio(true)
          }
        }
        mudaEstado(S.done ? 'Concluída' : S.sinalT > 0 ? 'Sem sinal' : S.wait > 0 ? (S.noPosto ? 'No posto' : 'Parado fora de ponto') : 'Em trânsito')
        const pr = Math.round(S.t * 100)
        if (pr !== S.ultProg) { S.ultProg = pr; setProg(pr) }
      }

      const p = curva.getPointAt(S.t), tg = curva.getTangentAt(S.t)
      camiao.position.set(p.x + tg.z * S.offset, 0, p.z - tg.x * S.offset)
      camiao.rotation.y = Math.atan2(tg.x, tg.z)
      matTanque.color.setHex(S.sinalT > 0 ? 0x6b7480 : 0xcfd6de)

      if (S.seguir) {
        const desejada = new THREE.Vector3(camiao.position.x - tg.x * 22, 12, camiao.position.z - tg.z * 22)
        camera.position.lerp(desejada, 0.06)
        controls.target.lerp(camiao.position, 0.1)
        camera.lookAt(controls.target)
      } else controls.update()
      renderer.render(scene, camera)
    }
    tick()

    const ro = new ResizeObserver(() => {
      renderer.setSize(largura(), altura())
      camera.aspect = largura() / altura()
      camera.updateProjectionMatrix()
    })
    ro.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
      api.current = null
    }
  }, [])

  const alertas = eventos.filter((e) => e.tipo === 'alerta').length
  const ativo = iniciada && !relatorio
  const btn = 'btn !py-1.5 !px-3 text-xs'

  return (
    <>
      <PageHeader
        title="Simulação 3D"
        subtitle="Acompanhe uma operação simulada do terminal ao destino e injete ocorrências para ver os alertas. Os dados são simulados: não são gravados e não afetam as operações reais."
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-lg border border-line" style={{ height: 'calc(100vh - 230px)', minHeight: 520, background: '#0e1a26' }}>
          <div ref={caixa} className="absolute inset-0" />
          <div className="absolute left-3 top-3 rounded bg-black/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">Ambiente demonstrativo · dados simulados</div>
          <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
            {!iniciada || relatorio
              ? <button className={btn + ' btn-primary'} onClick={() => api.current?.iniciar()}><Play className="size-3.5" /> Iniciar operação</button>
              : <>
                  <button className={btn} onClick={() => api.current?.pausar()}>{pausado ? <Play className="size-3.5" /> : <Pause className="size-3.5" />} {pausado ? 'Retomar' : 'Pausar'}</button>
                  <button className={btn} onClick={() => api.current?.iniciar()}><RotateCcw className="size-3.5" /> Reiniciar</button>
                </>}
            <select className={btn} value={vel} onChange={(e) => { const v = Number(e.target.value); setVel(v); api.current?.velocidade(v) }} aria-label="Velocidade">
              <option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option>
            </select>
            <button className={btn} onClick={() => { setSeguir((s) => { api.current?.camara(!s); return !s }) }}><Video className="size-3.5" /> {seguir ? 'Vista geral' : 'Seguir camião'}</button>
          </div>
          {relatorio && (
            <div className="absolute inset-0 grid place-items-center bg-black/55 p-4">
              <div className="card w-full max-w-md p-5">
                <h2 className="text-[16px] font-semibold">Relatório da operação simulada</h2>
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  <div><div className="text-lg font-semibold tnum">{duracao}</div><div className="text-[11px] text-muted">Duração</div></div>
                  <div><div className="text-lg font-semibold tnum">3</div><div className="text-[11px] text-muted">Postos verificados</div></div>
                  <div><div className="text-lg font-semibold tnum">{alertas}</div><div className="text-[11px] text-muted">Alertas</div></div>
                </div>
                <ul className="mt-4 max-h-48 divide-y divide-line/70 overflow-auto text-[12.5px]">
                  {eventos.map((e) => <li key={e.id} className="py-1.5"><span className="font-mono text-muted">{e.hora}</span> <span className={COR[e.tipo]}>{e.texto}</span></li>)}
                </ul>
                <div className="mt-4 flex gap-2">
                  <button className="btn btn-primary" onClick={() => api.current?.iniciar()}>Simular de novo</button>
                  <button className="btn" onClick={() => setRelatorio(false)}>Fechar</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <aside className="card flex flex-col p-4" style={{ maxHeight: 'calc(100vh - 230px)', minHeight: 520 }}>
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold">Estado</span>
            <span className="text-[12.5px] font-semibold">{estado}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-brand" style={{ width: `${prog}%` }} /></div>
          <div className="mt-1 text-right text-[11.5px] text-muted tnum">{prog}% do percurso</div>

          <div className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Injetar ocorrência</div>
          <div className="mt-2 grid gap-2">
            <button className="btn text-xs" disabled={!ativo} onClick={() => api.current?.ocorrencia('desvio')}>Desvio de rota</button>
            <button className="btn text-xs" disabled={!ativo} onClick={() => api.current?.ocorrencia('paragem')}>Paragem fora de ponto previsto</button>
            <button className="btn text-xs" disabled={!ativo} onClick={() => api.current?.ocorrencia('sinal')}>Perda de sinal</button>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted">
            <span>Cronologia</span><span className="normal-case tnum">{alertas} alerta(s)</span>
          </div>
          <ul className="mt-2 flex-1 divide-y divide-line/70 overflow-auto text-[12.5px]">
            {eventos.length === 0 && <li className="py-3 text-muted">Carregue em “Iniciar operação”.</li>}
            {[...eventos].reverse().map((e) => (
              <li key={e.id} className="py-2"><span className="font-mono text-muted">{e.hora}</span> <span className={COR[e.tipo]}>{e.texto}</span></li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  )
}