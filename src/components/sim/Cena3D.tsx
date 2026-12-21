import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { em, rng, rumoSuave, type Rota, type Vis } from '@/lib/simulacao/motor'
import { criarEfeitos } from '@/components/sim/efeitos3d'

export type Camara = 'seguir' | 'lateral' | 'aerea' | 'livre'

interface Props {
  rota: Rota
  visRef: { current: Vis }
  ncomp: number
  onu: string
  perigo: string
  postosD: number[]
  camara: Camara
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
const angDif = (a: number, b: number) => {
  let d = b - a
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}

function tex(w: number, h: number, desenhar: (g: CanvasRenderingContext2D) => void, repetir = false) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  desenhar(g)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (repetir) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping }
  return t
}

const Mat = (c: number, r = 0.7, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })

function fita(rota: Rota, larg: number, y: number, mat: THREE.Material, vEsc: number) {
  const n = rota.xy.length
  const pos = new Float32Array(n * 6)
  const uv = new Float32Array(n * 4)
  const idx: number[] = []
  for (let i = 0; i < n; i++) {
    const p = rota.xy[i]!
    const a = rota.xy[Math.max(0, i - 1)]!, b = rota.xy[Math.min(n - 1, i + 1)]!
    let dx = b[0] - a[0], dy = b[1] - a[1]
    const l = Math.hypot(dx, dy) || 1
    dx /= l
    dy /= l
    const nx = dy, ny = -dx
    pos.set([p[0] - nx * larg, y, -(p[1] - ny * larg), p[0] + nx * larg, y, -(p[1] + ny * larg)], i * 6)
    const v = rota.cum[i]! / vEsc
    uv.set([0, v, 1, v], i * 4)
    if (i < n - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, mat)
  m.receiveShadow = true
  return m
}

function construirCamiao(nc: number, onu: string, perigo: string, env: THREE.Texture) {
  const root = new THREE.Group()
  const tampas: { lid: THREE.Mesh; alarme: THREE.Mesh; z: number }[] = []
  const rodas: THREE.Group[] = []
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = true
    root.add(m)
    return m
  }
  const R = 1.12
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.3, metalness: 0.85, envMap: env, envMapIntensity: 1 })
  const vidro = new THREE.MeshStandardMaterial({ color: 0x0b1722, roughness: 0.1, metalness: 0.9, envMap: env, envMapIntensity: 1 })

  add(new THREE.BoxGeometry(2.1, 0.38, 11.6), Mat(0x16191d), 0, 0.95, -0.2)
  add(new THREE.BoxGeometry(2.45, 2.2, 2.2), Mat(0xf1f3f5, 0.45, 0.1), 0, 2.35, 4.2)
  add(new THREE.BoxGeometry(2.47, 0.5, 2.22), Mat(0xe8590c, 0.5), 0, 1.55, 4.2)
  add(new THREE.BoxGeometry(2.1, 0.9, 0.05), vidro, 0, 2.85, 5.32)
  add(new THREE.BoxGeometry(0.05, 0.8, 1.4), vidro, 1.24, 2.85, 4.35)
  add(new THREE.BoxGeometry(0.05, 0.8, 1.4), vidro, -1.24, 2.85, 4.35)
  add(new THREE.BoxGeometry(2.4, 0.5, 1.6), Mat(0xf1f3f5, 0.5), 0, 3.7, 3.9)
  add(new THREE.BoxGeometry(2.5, 0.4, 0.35), Mat(0x20242a), 0, 0.85, 5.45)
  add(new THREE.BoxGeometry(1.5, 0.6, 0.05), Mat(0x20242a), 0, 1.2, 5.33)
  add(new THREE.BoxGeometry(0.1, 0.5, 0.25), Mat(0x111316), 1.45, 2.6, 5.0)
  add(new THREE.BoxGeometry(0.1, 0.5, 0.25), Mat(0x111316), -1.45, 2.6, 5.0)

  const faroMat = new THREE.MeshStandardMaterial({ color: 0xfff4cc, emissive: 0xfff0b0, emissiveIntensity: 0.2 })
  add(new THREE.BoxGeometry(0.35, 0.22, 0.06), faroMat, 0.85, 1.4, 5.34)
  add(new THREE.BoxGeometry(0.35, 0.22, 0.06), faroMat, -0.85, 1.4, 5.34)
  const ambar = new THREE.MeshStandardMaterial({ color: 0xffa500, emissive: 0xff8c00, emissiveIntensity: 0.8 })
  for (const x of [-0.6, 0, 0.6]) add(new THREE.BoxGeometry(0.2, 0.1, 0.1), ambar, x, 3.99, 4.6)
  const vermelho = new THREE.MeshStandardMaterial({ color: 0xaa0000, emissive: 0xff0000, emissiveIntensity: 0.6 })
  add(new THREE.BoxGeometry(0.3, 0.2, 0.05), vermelho, 0.8, 0.95, -6.03)
  add(new THREE.BoxGeometry(0.3, 0.2, 0.05), vermelho, -0.8, 0.95, -6.03)

  const tanque = add(new THREE.CylinderGeometry(R, R, 7.8, 40), metal, 0, 2.35, -1.6)
  tanque.rotation.x = Math.PI / 2
  for (let i = 1; i < nc; i++) {
    add(new THREE.TorusGeometry(R + 0.015, 0.04, 8, 40), Mat(0x8c949c, 0.4, 0.8), 0, 2.35, -5.5 + (i * 7.8) / nc)
  }
  for (let i = 0; i < nc; i++) {
    const z = -5.5 + ((i + 0.5) * 7.8) / nc
    add(new THREE.CylinderGeometry(0.36, 0.4, 0.16, 20), Mat(0x59616a, 0.5, 0.6), 0, 3.5, z)
    const lid = add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 20), Mat(0x9aa3ad, 0.4, 0.7), 0, 3.62, z)
    const alarme = add(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff2d2d }), 0, 4.0, z)
    alarme.visible = false
    tampas.push({ lid, alarme, z })
  }
  const valvMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.5, metalness: 0.4 })
  add(new THREE.SphereGeometry(0.22, 14, 14), valvMat, 0, 1.15, -5.7)
  const tubo = add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 12), Mat(0xb7bec6, 0.3, 0.8), 0, 1.15, -6.0)
  tubo.rotation.x = Math.PI / 2

  const placaAdr = tex(256, 128, (g) => {
    g.fillStyle = '#f28c0f'; g.fillRect(0, 0, 256, 128)
    g.strokeStyle = '#000'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120)
    g.beginPath(); g.moveTo(4, 64); g.lineTo(252, 64); g.stroke()
    g.fillStyle = '#000'; g.font = '700 50px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(perigo, 128, 34); g.fillText(onu, 128, 96)
  })
  const mPlaca = new THREE.MeshBasicMaterial({ map: placaAdr })
  const pf = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), mPlaca)
  pf.position.set(0, 1.78, 5.36)
  root.add(pf)
  const pt = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), mPlaca)
  pt.position.set(0, 1.5, -6.07)
  pt.rotation.y = Math.PI
  root.add(pt)

  const losango = tex(128, 128, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128)
    g.translate(64, 64); g.rotate(Math.PI / 4)
    g.fillStyle = '#d6001c'; g.fillRect(-42, -42, 84, 84)
    g.rotate(-Math.PI / 4)
    g.fillStyle = '#fff'; g.font = '700 48px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('3', 0, 8)
  })
  const mLos = new THREE.MeshBasicMaterial({ map: losango })
  for (const s of [1, -1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), mLos)
    p.position.set(s * (R + 0.01), 2.35, -1.6)
    p.rotation.y = (s * Math.PI) / 2
    root.add(p)
  }

  for (const z of [4.5, 1.5, -3.3, -4.5, -5.5]) {
    for (const x of [-1.1, 1.1]) {
      const gw = new THREE.Group()
      gw.position.set(x, 0.52, z)
      const pneu = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.34, 24), Mat(0x101214, 0.95, 0))
      pneu.rotation.z = Math.PI / 2
      pneu.castShadow = true
      const cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.36, 16), Mat(0xb9bec5, 0.4, 0.8))
      cubo.rotation.z = Math.PI / 2
      const barra = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.46), Mat(0x555a61, 0.5, 0.6))
      gw.add(pneu, cubo, barra)
      root.add(gw)
      rodas.push(gw)
    }
  }
  const spots: THREE.SpotLight[] = []
  for (const x of [-0.85, 0.85]) {
    const s = new THREE.SpotLight(0xfff1d0, 0, 100, 0.5, 0.6, 1.2)
    s.position.set(x, 1.4, 5.4)
    s.target.position.set(x, 0.3, 45)
    root.add(s, s.target)
    spots.push(s)
  }
  return { root, tampas, rodas, valvMat, spots, faroMat }
}

function portico(n: number): THREE.Group {
  const g = new THREE.Group()
  const mat = Mat(0xe8590c, 0.6)
  for (const x of [-6, 6]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 0.5), mat)
    m.position.set(x, 3.1, 0)
    m.castShadow = true
    g.add(m)
  }
  const viga = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.6, 0.6), mat)
  viga.position.set(0, 6.3, 0)
  viga.castShadow = true
  g.add(viga)
  const t = tex(512, 128, (c) => {
    c.fillStyle = '#0f1720'; c.fillRect(0, 0, 512, 128)
    c.strokeStyle = '#e8590c'; c.lineWidth = 8; c.strokeRect(4, 4, 504, 120)
    c.fillStyle = '#fff'; c.font = '700 46px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(`POSTO DE CONTROLO P${n}`, 256, 66)
  })
  for (const r of [0, Math.PI]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.75), new THREE.MeshBasicMaterial({ map: t }))
    p.position.set(0, 5.3, r === 0 ? 0.35 : -0.35)
    p.rotation.y = r
    g.add(p)
  }
  const cabine = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 3), Mat(0xe6e9ed, 0.6))
  cabine.position.set(-9.5, 1.3, 0)
  cabine.castShadow = true
  g.add(cabine)
  const telhado = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.25, 3.4), Mat(0x1d4ed8, 0.6))
  telhado.position.set(-9.5, 2.7, 0)
  g.add(telhado)
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffb020 }))
  luz.position.set(0, 6.9, 0)
  g.add(luz)
  const cone = new THREE.ConeGeometry(0.28, 0.7, 10)
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(cone, Mat(i % 2 ? 0xffffff : 0xff5a1f, 0.7))
    c.position.set(-4.4, 0.35, -14 + i * 4)
    g.add(c)
  }
  return g
}

function instalacao(titulo: string, cor: number): THREE.Group {
  const g = new THREE.Group()
  const caixa = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), Mat(c, 0.8))
    m.position.set(x, y, z)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
  }
  caixa(46, 0.12, 36, 0x7b7f86, 0, 0.06, 0)
  caixa(18, 6.5, 10, 0xd9dde2, -8, 3.25, -10)
  caixa(18.6, 0.5, 10.6, cor, -8, 6.7, -10)
  for (let i = 0; i < 3; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 9, 28), Mat(0xeef1f4, 0.45, 0.3))
    t.position.set(8 + i * 8.5, 4.6, -8)
    t.castShadow = true
    g.add(t)
  }
  const s = tex(512, 128, (c) => {
    c.fillStyle = '#0f1720'; c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#' + cor.toString(16).padStart(6, '0'); c.fillRect(0, 108, 512, 20)
    c.fillStyle = '#fff'; c.font = '700 44px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'
    c.fillText(titulo, 256, 54)
  })
  for (const r of [0, Math.PI]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: s }))
    p.position.set(0, 9, r === 0 ? 14.1 : 13.9)
    p.rotation.y = r
    g.add(p)
  }
  for (const x of [-4, 4]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9, 0.4), Mat(0x4a4f57, 0.6))
    m.position.set(x, 4.5, 14)
    g.add(m)
  }
  const lamp = new THREE.MeshBasicMaterial({ color: 0xffe8a0 })
  for (const [x, z] of [[-18, 10], [18, 10], [-18, -14], [18, -14]] as [number, number][]) {
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 8, 8), Mat(0x555a61))
    poste.position.set(x, 4, z)
    g.add(poste)
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), lamp)
    l.position.set(x, 8.2, z)
    g.add(l)
  }
  return g
}

function braco(): THREE.Group {
  const g = new THREE.Group()
  const m = Mat(0x4a4f57, 0.5, 0.6)
  const poste = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.6, 0.4), m)
  poste.position.set(-3.6, 2.8, -1.6)
  g.add(poste)
  const arm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.3, 0.3), m)
  arm.position.set(-1.8, 5.5, -1.6)
  g.add(arm)
  const mang = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 10), Mat(0x1a1d21, 0.9, 0))
  mang.position.set(0, 4.55, -1.6)
  g.add(mang)
  return g
}

export default function Cena3D({ rota, visRef, ncomp, onu, perigo, postosD, camara }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const camRef = useRef<Camara>(camara)
  camRef.current = camara
  const chavePostos = postosD.map((d) => Math.round(d)).join(',')

  useEffect(() => {
    const el = host.current
    if (!el) return
    const W = () => Math.max(el.clientWidth, 200)
    const H = () => Math.max(el.clientHeight, 200)

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setSize(W(), H())
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.domElement.style.display = 'block'
    el.appendChild(renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

    const scene = new THREE.Scene()
    const fundo = new THREE.Color(0xa9d2ee)
    scene.background = fundo
    scene.fog = new THREE.Fog(0xa9d2ee, 140, 1100)
    const camera = new THREE.PerspectiveCamera(52, W() / H(), 0.3, 3000)

    const hemi = new THREE.HemisphereLight(0xdfeaff, 0x4a4332, 0.9)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xffffff, 3)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    sun.shadow.camera.left = -45
    sun.shadow.camera.right = 45
    sun.shadow.camera.top = 45
    sun.shadow.camera.bottom = -45
    sun.shadow.camera.near = 10
    sun.shadow.camera.far = 600
    sun.shadow.bias = -0.0004
    scene.add(sun, sun.target)

    // ---- terreno e estrada
    const solo = tex(128, 128, (g) => {
      g.fillStyle = '#7c8a55'; g.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 900; i++) {
        const v = Math.random()
        g.fillStyle = v < 0.5 ? 'rgba(96,110,60,.5)' : 'rgba(150,130,80,.35)'
        g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 2 + Math.random() * 3)
      }
    }, true)
    solo.repeat.set(100, 100)
    const chao = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: solo, roughness: 1 }))
    chao.rotation.x = -Math.PI / 2
    chao.receiveShadow = true
    scene.add(chao)

    const asf = tex(128, 128, (g) => {
      g.fillStyle = '#2b2e33'; g.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 1400; i++) {
        const v = 35 + Math.floor(Math.random() * 30)
        g.fillStyle = `rgb(${v},${v},${v + 3})`
        g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5)
      }
      g.fillStyle = '#e9e9e4'; g.fillRect(7, 0, 3, 128); g.fillRect(118, 0, 3, 128)
      g.fillStyle = '#e8d15a'; g.fillRect(62, 0, 4, 32)
    })
    asf.wrapT = THREE.RepeatWrapping
    const ombro = new THREE.MeshStandardMaterial({ color: 0x8b7d62, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    const estrada = new THREE.MeshStandardMaterial({ map: asf, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    scene.add(fita(rota, 6.4, 0.02, ombro, 20), fita(rota, 3.7, 0.04, estrada, 12))

    // ---- arvores (em blocos de 700 m; so os blocos proximos do camiao sao desenhados)
    const rnd = rng(20260)
    const nT = Math.min(2600, Math.floor(rota.total / 22))
    const BLOCO = 700
    const geoCone = new THREE.ConeGeometry(1, 1, 7)
    const geoTronco = new THREE.CylinderGeometry(0.12, 0.18, 1, 6)
    const matCone = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 })
    const matTronco = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 })
    const o = new THREE.Object3D()
    const col = new THREE.Color()
    const dados: { x: number; z: number; h: number; hue: number; lum: number }[][] = []
    for (let i = 0; i < nT; i++) {
      const d = (i / nT) * rota.total + (rnd() - 0.5) * 20
      if (d < 90 || d > rota.total - 90) continue
      const a = em(rota, clamp(d, 0, rota.total))
      const lat = (rnd() < 0.5 ? -1 : 1) * (12 + rnd() * 55)
      const h = 3 + rnd() * 5
      const b = Math.floor(d / BLOCO)
      if (!dados[b]) dados[b] = []
      dados[b]!.push({ x: a.x + Math.cos(a.rumo) * lat, z: -(a.y - Math.sin(a.rumo) * lat), h, hue: 0.26 + rnd() * 0.06, lum: 0.18 + rnd() * 0.1 })
    }
    const blocos: { d: number; grupo: THREE.Group }[] = []
    dados.forEach((lista, b) => {
      if (!lista) return
      const ci = new THREE.InstancedMesh(geoCone, matCone, lista.length)
      const ti = new THREE.InstancedMesh(geoTronco, matTronco, lista.length)
      lista.forEach((tr, k) => {
        o.rotation.set(0, 0, 0)
        o.scale.set(tr.h * 0.35, tr.h, tr.h * 0.35)
        o.position.set(tr.x, 1.6 + tr.h / 2, tr.z)
        o.updateMatrix()
        ci.setMatrixAt(k, o.matrix)
        ci.setColorAt(k, col.setHSL(tr.hue, 0.4, tr.lum))
        o.scale.set(1, 1.6, 1)
        o.position.set(tr.x, 0.8, tr.z)
        o.updateMatrix()
        ti.setMatrixAt(k, o.matrix)
      })
      ci.frustumCulled = false
      ti.frustumCulled = false
      const grupo = new THREE.Group()
      grupo.add(ci, ti)
      grupo.visible = false
      scene.add(grupo)
      blocos.push({ d: (b + 0.5) * BLOCO, grupo })
    })

    // ---- terminal, deposito, postos
    const aLat = (d: number, lat: number) => {
      const a = em(rota, clamp(d, 0, rota.total))
      return { x: a.x + Math.cos(a.rumo) * lat, z: -(a.y - Math.sin(a.rumo) * lat), rumo: a.rumo }
    }
    const terminal = instalacao('TERMINAL DE CARREGAMENTO', 0x1d4ed8)
    const pt = aLat(0, 34)
    terminal.position.set(pt.x, 0, pt.z)
    terminal.rotation.y = Math.PI - pt.rumo
    scene.add(terminal)
    const deposito = instalacao('DEPÓSITO DE DESTINO', 0x15803d)
    const pd = aLat(rota.total, 34)
    deposito.position.set(pd.x, 0, pd.z)
    deposito.rotation.y = Math.PI - pd.rumo
    scene.add(deposito)
    const b1 = braco()
    const pb = aLat(0, 0)
    b1.position.set(pb.x, 0, pb.z)
    b1.rotation.y = Math.PI - pb.rumo
    scene.add(b1)
    const b2 = braco()
    const pb2 = aLat(rota.total - 10, 0)
    b2.position.set(pb2.x, 0, pb2.z)
    b2.rotation.y = Math.PI - pb2.rumo
    scene.add(b2)
    const ds = chavePostos ? chavePostos.split(',').map(Number) : []
    ds.forEach((d, i) => {
      const p = aLat(d, 0)
      const g = portico(i + 1)
      g.position.set(p.x, 0, p.z)
      g.rotation.y = Math.PI - p.rumo
      scene.add(g)
    })

    const truck = construirCamiao(ncomp, onu, perigo, env)
    scene.add(truck.root)
    const efeitos = criarEfeitos(scene, truck.root, rota, chavePostos ? chavePostos.split(',').map(Number) : [], ncomp)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.maxPolarAngle = Math.PI / 2.02
    controls.enabled = false

    const noite = new THREE.Color(0x070d17), dia1 = new THREE.Color(0xa9d2ee), ocaso = new THREE.Color(0xf2a65a)
    const f = new THREE.Vector3(), r = new THREE.Vector3(), alvo = new THREE.Vector3()
    const pos = new THREE.Vector3(), olhar = new THREE.Vector3()
    let ultD = visRef.current.d
    let primeiro = true
    let modoAnt: Camara = camRef.current
    let raf = 0
    let tAnt = performance.now(), fpsAc = 0, fpsN = 0, qual = 0
    let axS = 0, tiltS = 0, offS = visRef.current.off, rumoS = 0, iniS = false

    const loop = () => {
      raf = requestAnimationFrame(loop)
      const v = visRef.current
      const tAg = performance.now()
      const fdt = tAg - tAnt
      tAnt = tAg
      const dtS = Math.min(fdt / 1000, 0.1)
      const kS = 1 - Math.exp(-dtS * 7)
      if (fdt < 500) { fpsAc += fdt; fpsN++ }
      if (fpsN >= 90) {
        const medio = fpsAc / fpsN
        fpsAc = 0
        fpsN = 0
        if (medio > 24 && qual < 2) {
          qual++
          if (qual === 1) { renderer.setPixelRatio(1); renderer.setSize(W(), H()) }
          else {
            renderer.shadowMap.enabled = false
            sun.castShadow = false
            scene.traverse((ob) => {
              const mt = (ob as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
              if (Array.isArray(mt)) mt.forEach((x) => { x.needsUpdate = true })
              else if (mt) mt.needsUpdate = true
            })
          }
        }
      }
      for (const bl of blocos) bl.grupo.visible = Math.abs(bl.d - v.d) < 1400
      const a = em(rota, v.d)
      const rumoBruto = rumoSuave(rota, v.d)
      if (!iniS) { rumoS = rumoBruto; iniS = true }
      rumoS += angDif(rumoS, rumoBruto) * Math.min(1, kS * 1.6)
      const rumo = rumoS
      offS += (v.off - offS) * kS
      const px = a.x + Math.cos(a.rumo) * offS
      const py = a.y - Math.sin(a.rumo) * offS
      truck.root.position.set(px, 0, -py)
      axS += (v.ax - axS) * kS
      tiltS += (v.tilt - tiltS) * kS
      truck.root.rotation.set(-axS * 0.07, Math.PI - rumo, (tiltS * Math.PI) / 180, 'YXZ')
      const dd = v.d - ultD
      ultD = v.d
      if (dd > 0 && dd < 300) for (const w of truck.rodas) w.rotation.x += dd / 0.52

      const pisca = Math.floor(performance.now() / 350) % 2 === 0
      truck.tampas.forEach((t, i) => {
        const ab = v.tampa[i] === true
        t.alarme.visible = ab && pisca
        t.lid.position.set(ab ? 0.32 : 0, ab ? 3.8 : 3.62, t.z)
        t.lid.rotation.z = ab ? 0.9 : 0
      })
      truck.valvMat.color.setHex(v.valv ? 0xdc2626 : 0x2f855a)
      truck.valvMat.emissive.setHex(v.valv ? 0x661111 : 0x000000)

      // dia e noite
      const elev = Math.sin(((v.hora - 6) / 12) * Math.PI)
      const dia = clamp(elev * 3.2, 0, 1)
      const crep = clamp(1 - Math.abs(elev - 0.08) / 0.22, 0, 1)
      fundo.copy(noite).lerp(dia1, dia).lerp(ocaso, crep * 0.6)
      ;(scene.fog as THREE.Fog).color.copy(fundo)
      const az = ((v.hora - 6) / 12) * Math.PI
      const sx = Math.round(px / 4) * 4, sz = Math.round(-py / 4) * 4
      sun.position.set(sx + Math.cos(az) * 220, Math.max(elev, 0.08) * 240, sz + 90)
      sun.target.position.set(sx, 0, sz)
      sun.color.setHSL(0.09, 0.3 + crep * 0.5, 0.92 - crep * 0.15)
      sun.intensity = 3 * dia
      hemi.intensity = 0.12 + 0.85 * dia
      for (const s of truck.spots) s.intensity = (1 - dia) * 600
      truck.faroMat.emissiveIntensity = 0.2 + (1 - dia) * 2.2
      for (const m of [truck.root]) m.updateMatrixWorld()
      renderer.toneMappingExposure = 0.9 + (1 - dia) * 0.5

      solo.offset.set(px / 40, py / 40)
      chao.position.set(px, 0, -py)

      f.set(Math.sin(rumo), 0, -Math.cos(rumo))
      r.set(Math.cos(rumo), 0, Math.sin(rumo))
      alvo.set(px, 1.8, -py)
      const modo = camRef.current
      controls.enabled = modo === 'livre'
      if (modo !== 'livre') {
        if (modo === 'seguir') { pos.copy(alvo).addScaledVector(f, -19); pos.y += 3.2; olhar.copy(alvo).addScaledVector(f, 8) }
        else if (modo === 'lateral') { pos.copy(alvo).addScaledVector(r, 16).addScaledVector(f, -2); pos.y += 0.8; olhar.copy(alvo) }
        else { pos.copy(alvo).addScaledVector(f, -40); pos.y += 105; olhar.copy(alvo) }
        if (primeiro || modo !== modoAnt) camera.position.copy(pos)
        else camera.position.lerp(pos, 1 - Math.exp(-dtS * 7))
        camera.lookAt(olhar)
        controls.target.copy(olhar)
      } else controls.update()
      primeiro = false
      modoAnt = modo
      efeitos(visRef.current)
      renderer.render(scene, camera)
    }
    raf = requestAnimationFrame(loop)

    const ro = new ResizeObserver(() => {
      renderer.setSize(W(), H())
      camera.aspect = W() / H()
      camera.updateProjectionMatrix()
    })
    ro.observe(el)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      controls.dispose()
      scene.traverse((ob) => {
        const m = ob as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose())
        else mat?.dispose()
      })
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
    }
  }, [rota, ncomp, onu, perigo, chavePostos, visRef])

  return <div ref={host} className="absolute inset-0" />
}