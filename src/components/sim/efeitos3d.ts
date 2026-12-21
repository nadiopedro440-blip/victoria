import * as THREE from 'three'
import { em, type Rota, type Vis } from '@/lib/simulacao/motor'

const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
const luz = (c: number) => new THREE.MeshBasicMaterial({ color: c })

function peca(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) {
  const o = new THREE.Mesh(geo, m)
  o.position.set(x, y, z)
  g.add(o)
  return o
}
const caixa = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)

function pessoa(colete: number) {
  const g = new THREE.Group()
  for (const x of [-0.14, 0.14]) peca(g, caixa(0.2, 0.85, 0.22), mat(0x1f2937), x, 0.43, 0)
  peca(g, caixa(0.55, 0.7, 0.3), mat(colete), 0, 1.2, 0)
  peca(g, new THREE.SphereGeometry(0.19, 10, 10), mat(0x6b4630), 0, 1.75, 0)
  const braco = new THREE.Group()
  braco.position.set(0.36, 1.45, 0)
  peca(braco, caixa(0.14, 0.65, 0.14), mat(colete), 0, -0.3, 0)
  g.add(braco)
  return { g, braco }
}

function aviso(texto: string) {
  const c = document.createElement('canvas')
  c.width = 512; c.height = 96
  const x = c.getContext('2d')!
  x.fillStyle = '#b91c1c'; x.fillRect(0, 0, 512, 96)
  x.fillStyle = '#fff'; x.font = '700 40px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText(texto, 256, 50)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }))
  s.scale.set(8, 1.5, 1)
  s.visible = false
  return s
}

function particulas(scene: THREE.Scene, n: number, cor: number, opac: number, tam: number) {
  const geo = new THREE.SphereGeometry(tam, 6, 6)
  const ps = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false }))
    m.visible = false
    scene.add(m)
    return { m, vida: 0, vx: 0, vz: 0 }
  })
  let ac = 0
  return (ativo: boolean, origem: THREE.Vector3, dt: number, sobe: number, ritmo: number) => {
    ac = ativo ? ac + dt * ritmo : 0
    for (const p of ps) {
      if (p.vida <= 0 && ac >= 1) {
        ac -= 1
        p.vida = 1
        p.m.position.copy(origem)
        p.m.position.x += Math.random() - 0.5
        p.m.position.z += Math.random() - 0.5
        p.vx = Math.random() - 0.5
        p.vz = Math.random() - 0.5
      }
      p.vida -= dt * 0.7
      p.m.visible = p.vida > 0
      p.m.position.x += p.vx * dt
      p.m.position.z += p.vz * dt
      p.m.position.y = Math.max(0.1, p.m.position.y + sobe * dt)
      p.m.scale.setScalar(1 + (1 - p.vida) * 1.8)
      p.m.material.opacity = Math.max(0, p.vida * opac)
    }
  }
}

export function criarEfeitos(scene: THREE.Scene, truck: THREE.Object3D, rota: Rota, postos: number[], ncomp: number) {
  // cancelas e semaforos
  const cancelas = postos.map((d) => {
    const a = em(rota, d)
    const g = new THREE.Group()
    g.position.set(a.x, 0, -a.y)
    g.rotation.y = Math.PI - a.rumo
    const braco = new THREE.Group()
    braco.position.set(-4.5, 1.2, 8)
    for (let i = 0; i < 9; i++) peca(braco, caixa(1, 0.22, 0.16), mat(i % 2 ? 0xffffff : 0xdc2626), i + 0.5, 0, 0)
    const lamp = luz(0xff2222)
    peca(g, caixa(0.4, 2.2, 0.4), mat(0x374151), -4.7, 1.1, 8)
    peca(g, new THREE.SphereGeometry(0.3, 10, 10), lamp, -4.7, 2.5, 8)
    g.add(braco)
    scene.add(g)
    return { braco, lamp }
  })

  // no camiao: piscas, travoes
  const piscas = [[-1.3, 5.3], [1.3, 5.3], [-1.2, -6], [1.2, -6]].map(([x, z]) =>
    peca(truck, new THREE.SphereGeometry(0.2, 8, 8), luz(0xffa500), x!, 1.55, z!))
  const travoes = [-0.8, 0.8].map((x) => peca(truck, caixa(0.45, 0.3, 0.08), luz(0xff1111), x, 0.95, -6.1))
  const selo = peca(truck, caixa(0.6, 0.05, 0.35), luz(0xff1111), 0.5, 3.8, 0)

  // no chao, ao lado do camiao
  const lado = new THREE.Group()
  scene.add(lado)
  const roubo = new THREE.Group()
  for (const [x, z] of [[3.4, 0], [3.4, 0.9], [4.2, 0.4]]) peca(roubo, new THREE.CylinderGeometry(0.38, 0.38, 1, 14), mat(0x1d4ed8), x!, 0.5, z!)
  const ladrao = pessoa(0x111827)
  ladrao.g.position.set(2.5, 0, -0.8)
  roubo.add(ladrao.g)
  const mangueira = (y: number) => {
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(1.1, y, 0), new THREE.Vector3(2.6, y === 3.5 ? 4.2 : 0.1, 0), new THREE.Vector3(3.4, 1.05, 0))
    return peca(roubo, new THREE.TubeGeometry(curva, 24, 0.08, 8), mat(0x0b0b0b), 0, 0, 0)
  }
  const mSai = mangueira(1.3)
  const mEntra = mangueira(3.5)
  lado.add(roubo)
  const intruso = pessoa(0x111827)
  const fiscal = pessoa(0xfacc15)
  lado.add(intruso.g, fiscal.g)

  const poca = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: 0x3b2405, roughness: 0.15, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -4 }))
  poca.rotation.x = -Math.PI / 2
  poca.visible = false
  scene.add(poca)
  const marcas = new THREE.Group()
  for (const x of [-1.1, 1.1]) peca(marcas, caixa(0.35, 0.02, 14), luz(0x050505), x, 0.07, -6)
  marcas.visible = false
  scene.add(marcas)

  const textos: [string, string][] = [
    ['tombamento', 'TOMBAMENTO'], ['queda', 'RETIRADA DE COMBUSTÍVEL'], ['valvula', 'VÁLVULA ABERTA'], ['tampa', 'TAMPA ABERTA'],
    ['aumento', 'ACRÉSCIMO DE PRODUTO'], ['gas', 'VAPORES'], ['desvio', 'FORA DA ROTA'], ['paragem', 'PARAGEM NÃO PREVISTA'],
    ['comunicacao', 'SEM COMUNICAÇÃO'], ['gps', 'SEM SINAL GPS'], ['energia', 'CORTE DE ENERGIA'], ['vibracao', 'VIBRAÇÃO ANORMAL'],
  ]
  const avisos = textos.map(([k, t]) => { const s = aviso(t); scene.add(s); return { k, s } })

  const po = particulas(scene, 50, 0xb59a72, 0.55, 0.5)
  const fumo = particulas(scene, 40, 0x333333, 0.6, 0.6)
  const vapor = particulas(scene, 40, 0xd9e36a, 0.4, 0.6)
  const gotas = particulas(scene, 40, 0x8a5a0a, 0.95, 0.12)

  const ate = new Map<string, number>()
  let antes = performance.now() / 1000
  const local = (x: number, y: number, z: number) => truck.localToWorld(new THREE.Vector3(x, y, z))

  return (v: Vis) => {
    const agora = performance.now() / 1000
    const dt = Math.min(agora - antes, 0.1)
    antes = agora
    if (v.fase === 'pronto' || v.fase === 'carregamento') { ate.clear(); poca.visible = false; marcas.visible = false }
    for (const k of v.oc ?? []) ate.set(k, agora + 6)
    if (v.ax < -0.09) ate.set('travagem', agora + 3)
    const vivas = [...ate.entries()].filter(([, f]) => f > agora).map(([k]) => k)
    const tem = (p: string) => vivas.some((k) => k.startsWith(p))
    const zComp = (p: string) => {
      const k = vivas.find((x) => x.startsWith(p))
      return -5.5 + ((Number(k?.slice(p.length) ?? 0) + 0.5) * 7.8) / ncomp
    }
    const parado = v.v < 1
    const pisca = Math.floor(agora * 3) % 2 === 0

    if (tem('vibracao')) truck.position.y += Math.sin(agora * 55) * 0.09
    truck.updateMatrixWorld()
    lado.position.set(truck.position.x, 0, truck.position.z)
    lado.rotation.y = truck.rotation.y

    const alarme = tem('paragem') || tem('tombamento') || tem('desvio') || tem('energia')
    piscas.forEach((p) => { p.visible = alarme && pisca })
    travoes.forEach((t) => { t.visible = tem('travagem') || v.fase === 'retida' || v.fase === 'posto' })
    if (tem('travagem') && !marcas.visible) { marcas.position.copy(truck.position); marcas.rotation.y = truck.rotation.y; marcas.visible = true }

    const sai = tem('queda')
    const entra = tem('aumento')
    roubo.visible = parado && (sai || entra)
    roubo.position.z = zComp(sai ? 'queda' : 'aumento')
    mSai.visible = sai
    mEntra.visible = entra
    ladrao.braco.rotation.x = -1.2 + Math.sin(agora * 5) * 0.4

    intruso.g.visible = parado && tem('tampa')
    intruso.g.position.set(0.1, 3.45, zComp('tampa') - 0.7)
    intruso.braco.rotation.x = -1.4 + Math.sin(agora * 6) * 0.3

    selo.visible = (v.selo ?? -1) >= 0
    selo.position.z = -5.5 + ((Math.min(v.selo ?? 0, ncomp - 1) + 0.5) * 7.8) / ncomp
    selo.rotation.z = Math.sin(agora * 9) * 0.5

    const noPosto = v.fase === 'posto' || v.fase === 'retida'
    fiscal.g.visible = noPosto
    if (v.fase === 'posto') { fiscal.g.position.set(-2.8, 0, 5 - ((agora * 2) % 11)); fiscal.braco.rotation.x = -0.6 }
    else { fiscal.g.position.set(-2.8, 0, 7); fiscal.braco.rotation.x = Math.PI }

    const derrama = sai || tem('valvula') || tem('tombamento')
    if (derrama) {
      if (!poca.visible) { const p = local(sai ? 1.8 : 0, 0, sai ? zComp('queda') : -6); poca.position.set(p.x, 0.08, p.z); poca.scale.setScalar(0.2); poca.visible = true }
      if (parado) poca.scale.setScalar(Math.min(3, poca.scale.x + dt * 0.3))
    }
    gotas(tem('valvula') || (sai && !parado), local(0, 1, -6.2), dt, -2.5, 30)
    po(tem('travagem') || (tem('desvio') && !parado), local(0, 0.4, -6), dt, 0.6, 22)
    fumo(tem('tombamento'), local(0, 2, 3), dt, 2.2, 14)
    vapor(tem('gas'), local(0, 3.7, -2), dt, 1.1, 16)

    let mostrado = false
    for (const a of avisos) {
      a.s.visible = !mostrado && tem(a.k)
      if (a.s.visible) { mostrado = true; a.s.position.set(truck.position.x, 7.5, truck.position.z) }
    }

    cancelas.forEach((c, i) => {
      const aberta = i < v.postoIdx
      c.braco.rotation.z += ((aberta ? 1.45 : 0) - c.braco.rotation.z) * Math.min(1, dt * 3)
      c.lamp.color.setHex(aberta ? 0x22c55e : 0xff2222)
    })
  }
}