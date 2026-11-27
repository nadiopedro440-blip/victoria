import { pointAt, type LatLng } from '@/data/geo'

export function haversine(a: LatLng, b: LatLng): number {
  const R = 6371
  const r = (x: number) => (x * Math.PI) / 180
  const dLat = r(b[0] - a[0])
  const dLng = r(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export interface Amostras {
  pts: LatLng[]
  cum: number[]
}

/** 401 pontos ao longo da rota (passo de 0,25%) com a distância acumulada em km. */
export function amostrar(rota: LatLng[]): Amostras {
  const pts: LatLng[] = []
  const cum: number[] = []
  for (let i = 0; i <= 400; i++) {
    pts.push(pointAt(rota, i / 4))
    cum.push(i === 0 ? 0 : cum[i - 1] + haversine(pts[i - 1], pts[i]))
  }
  return { pts, cum }
}

export function analisar(am: Amostras, indiceViatura: number, ponto: LatLng) {
  let j = 0
  let foraKm = Infinity
  for (let i = 0; i < am.pts.length; i++) {
    const d = haversine(am.pts[i], ponto)
    if (d < foraKm) {
      foraKm = d
      j = i
    }
  }
  return {
    foraKm,
    aFrenteKm: am.cum[j] - am.cum[indiceViatura],
    linhaRetaKm: haversine(am.pts[indiceViatura], ponto),
  }
}